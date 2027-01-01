<?php
declare(strict_types=1);

namespace App\Install;

use App\Core\Config;
use App\Core\Database;
use App\Core\Log;

/** Creates tables, default roles and the first administrator. Safe to run repeatedly. */
final class Installer
{
    /** Bump whenever database/schema.sql changes; installed copies are upgraded automatically (new permissions and update files re-trigger it on their own). */
    public const SCHEMA_VERSION = 5;

    /** View permissions the built-in «ناظر» role does not get: customers' messages, staff accounts, site keys and system information. */
    private const VIEWER_WITHOUT = ['settings.view', 'user.view', 'submission.view', 'audit.view', 'system.view', 'update.view'];

    public static function lockFile(): string
    {
        return STORAGE_PATH . '/installed.lock';
    }

    public static function isInstalled(): bool
    {
        if (is_file(self::lockFile())) {
            try {
                return (bool) Database::value("SELECT value FROM settings WHERE `grp` = 'site' AND `name` = 'installed'");
            } catch (\PDOException) {
                return false;
            }
        }
        // No lock file: when the database says the site is installed, the lock only went missing (a partial upload by hand).
        // It is put back instead of reopening the public setup wizard — which would overwrite .env — over a running site.
        try {
            if (!(bool) Database::value("SELECT value FROM settings WHERE `grp` = 'site' AND `name` = 'installed'")) {
                return false;
            }
        } catch (\PDOException) {
            return false;
        }
        if (is_dir(STORAGE_PATH) && !is_file(self::lockFile())) {
            file_put_contents(self::lockFile(), json_encode(['installed_at' => now(), 'version' => APP_VERSION, 'php' => PHP_VERSION, 'lock_restored' => now()], JSON_UNESCAPED_SLASHES));
        }
        return is_file(self::lockFile());
    }

    private static function schemaMarker(): string
    {
        return STORAGE_PATH . '/schema.v' . self::SCHEMA_VERSION;
    }

    /** Content of the marker file: differs as soon as the schema version, the permission list or the set of update files differs from the last run. */
    private static function markerState(): string
    {
        return self::SCHEMA_VERSION . '|' . Migrations::latest() . '|' . md5(implode(',', array_column(self::permissions(), 'key')));
    }

    /**
     * Upgrade an installed copy after new code was uploaded: tables added since the last run are created
     * (CREATE TABLE IF NOT EXISTS), columns added since then are appended, new permissions are granted to the
     * system roles, pending SQL update files (database/updates) are run and the Spanish texts of the shipped
     * content are filled in. A marker file in storage/ keeps this to a few file calls per request.
     */
    public static function ensureSchema(): void
    {
        if (!is_file(self::lockFile())) {
            return;
        }
        $marker = self::schemaMarker();
        if (is_file($marker) && (string) file_get_contents($marker) === self::markerState()) {
            return;
        }
        self::upgrade() && file_put_contents($marker, self::markerState());
    }

    /** The steps of an upgrade; each one is logged and skipped on failure so a half-upgraded copy keeps serving. @return bool all steps ran */
    public static function upgrade(): bool
    {
        $steps = [
            'tables' => static function (): void { self::createSchema(); },
            'columns' => static function (): void { self::syncColumns(); },
            'permissions' => static function (): void { self::syncPermissions(); },
            'updates' => static function (): void { Migrations::run(); },
            // one transaction: the fill is ~2000 single-row writes, each a disk sync on its own
            'translations' => static function (): void { Database::transaction(static fn (): array => Translations::fill('es')); },
        ];
        foreach ($steps as $name => $step) {
            try {
                $step();
            } catch (\Throwable $e) {
                Log::error('schema upgrade step "' . $name . '" failed: ' . $e->getMessage());
                return false; // retried on the next request; later steps depend on the earlier ones
            }
        }
        return true;
    }

    /**
     * Columns of database/schema.sql that an older installed database lacks are added with ALTER TABLE.
     * Only additions are made; existing columns and data are never touched.
     * @return list<string> added columns as "table.column"
     */
    public static function syncColumns(): array
    {
        $sql = (string) file_get_contents(dirname(__DIR__, 2) . '/database/schema.sql');
        $sql = (string) preg_replace('/^\s*--.*$/m', '', $sql);
        $c = config('db');
        $existing = [];
        foreach (Database::fetchAll('SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = ?', [$c['name']]) as $r) {
            $existing[$r['t']][$r['c']] = true;
        }
        $added = [];
        foreach (preg_split('/;\s*\n/', $sql) ?: [] as $stmt) {
            if (!preg_match('/^CREATE TABLE IF NOT EXISTS `(\w+)`\s*\((.*)\)\s*ENGINE/s', trim((string) $stmt), $m)) {
                continue;
            }
            $table = $c['prefix'] . $m[1];
            if (empty($existing[$table])) {
                continue; // table was just created with all its columns
            }
            $prev = null;
            foreach (preg_split('/\n\s*/', $m[2]) ?: [] as $line) {
                $line = trim($line);
                if ($line === '' || !preg_match('/^`(\w+)`\s+(.+?),?$/', $line, $col)) {
                    continue; // keys and constraints
                }
                $name = $col[1];
                $def = rtrim($col[2], ',');
                if (!isset($existing[$table][$name])) {
                    Database::pdo()->exec('ALTER TABLE ' . Database::name($m[1]) . ' ADD COLUMN `' . $name . '` ' . $def . ($prev ? ' AFTER `' . $prev . '`' : ''));
                    $added[] = $m[1] . '.' . $name;
                }
                $prev = $name;
            }
        }
        if ($added) {
            Log::info('schema: added columns ' . implode(', ', $added));
        }
        return $added;
    }

    /** Insert permissions that do not exist yet and grant them to the system roles by the rules of seedRbac(). */
    public static function syncPermissions(): void
    {
        $ids = array_column(Database::fetchAll('SELECT id, `key` FROM permissions'), 'id', 'key');
        $sort = (int) Database::value('SELECT COALESCE(MAX(sort), 0) FROM permissions');
        $fresh = [];
        foreach (self::permissions() as $p) {
            if (!isset($ids[$p['key']])) {
                $ids[$p['key']] = Database::insert('permissions', $p + ['sort' => ++$sort]);
                $fresh[] = $p['key'];
            }
        }
        if (!$fresh) {
            return;
        }
        $grant = static function (string $roleSlug, array $keys) use ($ids): void {
            $roleId = Database::value('SELECT id FROM roles WHERE slug = ?', [$roleSlug]);
            if (!$roleId) {
                return;
            }
            foreach ($keys as $key) {
                if (!Database::fetch('SELECT 1 FROM role_permissions WHERE role_id = ? AND permission_id = ?', [$roleId, $ids[$key]])) {
                    Database::insert('role_permissions', ['role_id' => $roleId, 'permission_id' => $ids[$key]]);
                }
            }
        };
        $grant('superadmin', $fresh);
        $grant('admin', array_values(array_filter($fresh, static fn (string $k): bool => !str_starts_with($k, 'role.'))));
        $grant('viewer', array_values(array_filter($fresh, static fn (string $k): bool => self::viewerMay($k))));
    }

    /** @return array<string, array{ok: bool, message: string}> */
    public static function requirements(): array
    {
        $out = [];
        $out['php'] = ['ok' => version_compare(PHP_VERSION, '8.1.0', '>='), 'message' => 'PHP ' . PHP_VERSION . ' (حداقل ۸.۱)'];
        foreach (['pdo_mysql' => 'PDO MySQL', 'mbstring' => 'mbstring', 'dom' => 'DOM', 'json' => 'JSON', 'fileinfo' => 'fileinfo', 'gd' => 'GD (برای تصاویر)'] as $ext => $label) {
            $out['ext_' . $ext] = ['ok' => extension_loaded($ext), 'message' => 'افزونه ' . $label];
        }
        foreach ([STORAGE_PATH => 'پوشه storage', PUBLIC_PATH . '/media/uploads' => 'پوشه public/media/uploads'] as $dir => $label) {
            $ok = is_dir($dir) ? is_writable($dir) : @mkdir($dir, 0775, true);
            $out['dir_' . basename($dir)] = ['ok' => (bool) $ok, 'message' => $label . ' قابل نوشتن'];
        }
        return $out;
    }

    /** @param array{host?:string,port?:int|string,name?:string,user?:string,pass?:string} $db */
    public static function install(array $db = [], array $admin = []): void
    {
        foreach (['php' => 'php', 'ext_pdo_mysql' => 'pdo_mysql', 'ext_mbstring' => 'mbstring', 'ext_dom' => 'dom', 'ext_json' => 'json', 'ext_fileinfo' => 'fileinfo'] as $key => $label) {
            $r = self::requirements()[$key];
            if (!$r['ok']) {
                throw new \RuntimeException('نیازمندی برآورده نشده: ' . $r['message']);
            }
        }
        if ($db) {
            Config::set('db', array_merge(Config::get('db'), $db));
        }
        self::createSchema();
        self::seedRbac();
        Seeder::run();
        Translations::fill('es'); // Spanish texts of the shipped content (same dictionaries as the automatic upgrade)
        if ((int) Database::value('SELECT COUNT(*) FROM users') === 0) {
            $role = Database::fetch("SELECT id FROM roles WHERE is_super = 1 ORDER BY id LIMIT 1");
            $admin += Config::get('admin');
            Database::insert('users', [
                'name' => $admin['name'], 'username' => $admin['username'], 'email' => $admin['email'],
                'password' => password_hash($admin['password'], PASSWORD_DEFAULT), 'role_id' => $role['id'], 'status' => 'active', 'created_at' => now(),
            ]);
        }
        if (!is_dir(STORAGE_PATH)) {
            @mkdir(STORAGE_PATH, 0775, true);
        }
        file_put_contents(self::lockFile(), json_encode(['installed_at' => now(), 'version' => APP_VERSION, 'php' => PHP_VERSION], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        file_put_contents(self::schemaMarker(), self::markerState());
        Log::info('Installation finished');
    }

    public static function createSchema(): void
    {
        $sql = (string) file_get_contents(dirname(__DIR__, 2) . '/database/schema.sql');
        $sql = preg_replace('/^\s*--.*$/m', '', $sql);
        $pdo = Database::pdo();
        foreach (preg_split('/;\s*\n/', $sql) ?: [] as $stmt) {
            $stmt = trim((string) $stmt);
            if ($stmt === '' || str_starts_with($stmt, 'SET ')) {
                continue;
            }
            $pdo->exec($stmt);
        }
    }

    public static function permissions(): array
    {
        $list = [];
        $add = static function (string $group, string $key, string $label, bool $editable = true) use (&$list): void {
            $list[] = ['key' => $key . '.view', 'grp' => $group, 'label' => 'مشاهده «' . $label . '»'];
            if ($editable) {
                $list[] = ['key' => $key . '.edit', 'grp' => $group, 'label' => 'مدیریت «' . $label . '»'];
            }
        };
        $add('داشبورد', 'dashboard', 'داشبورد', false);
        $add('تنظیمات', 'settings', 'تنظیمات سایت');
        $add('تنظیمات', 'sections', 'ترتیب و نمایش فصل‌ها');
        $add('هدر و منوها', 'header', 'هدر و لوگو');
        $add('هدر و منوها', 'menu', 'منوها');
        foreach (['hero' => 'هیرو و کلاژ', 'story' => 'داستان ما', 'film' => 'فیلم برند', 'process' => 'معماری تولید', 'services' => 'خدمات و قابلیت‌ها', 'knowledge' => 'دانشنامه', 'partnership' => 'همکاری', 'contact' => 'تماس با ما', 'footer' => 'فوتر'] as $k => $label) {
            $add('محتوای صفحه اصلی', $k, $label);
        }
        $add('صفحات', 'page', 'صفحات');
        $add('فرم‌ها و پیام‌ها', 'form', 'فرم‌ها');
        $add('فرم‌ها و پیام‌ها', 'submission', 'پیام‌های دریافتی');
        $add('رسانه‌ها', 'media', 'رسانه‌ها');
        $add('ترجمه‌ها', 'translation', 'ترجمه‌های رابط');
        $add('کاربران و دسترسی‌ها', 'user', 'کاربران');
        $add('کاربران و دسترسی‌ها', 'role', 'نقش‌ها و دسترسی‌ها');
        $add('کاربران و دسترسی‌ها', 'audit', 'گزارش فعالیت', false);
        $add('سامانه', 'stats', 'آمار بازدید');
        $add('سامانه', 'redirect', 'ریدایرکت‌ها');
        $add('سامانه', 'system', 'نگهداشت سامانه');
        $add('سامانه', 'update', 'بروزرسانی سیستم');
        return $list;
    }

    /** May the built-in «ناظر» role have this permission? (Read-only, and nothing from VIEWER_WITHOUT.) */
    private static function viewerMay(string $key): bool
    {
        return str_ends_with($key, '.view') && !in_array($key, self::VIEWER_WITHOUT, true);
    }

    public static function seedRbac(): void
    {
        if ((int) Database::value('SELECT COUNT(*) FROM permissions') > 0) {
            return;
        }
        Database::transaction(static function (): void {
            $ids = [];
            foreach (self::permissions() as $i => $p) {
                $ids[$p['key']] = Database::insert('permissions', $p + ['sort' => $i]);
            }
            $all = array_values($ids);
            $exceptRoles = array_values(array_diff($all, [$ids['role.view'], $ids['role.edit']]));
            $contentKeys = ['dashboard.view', 'header.view', 'header.edit', 'menu.view', 'menu.edit', 'hero.view', 'hero.edit', 'story.view', 'story.edit', 'film.view', 'film.edit',
                'process.view', 'process.edit', 'services.view', 'services.edit', 'knowledge.view', 'knowledge.edit', 'partnership.view', 'partnership.edit', 'contact.view', 'contact.edit',
                'footer.view', 'footer.edit', 'page.view', 'page.edit', 'form.view', 'form.edit', 'submission.view', 'submission.edit', 'media.view', 'media.edit', 'translation.view', 'translation.edit'];
            $content = array_map(static fn ($k) => $ids[$k], $contentKeys);
            $viewer = array_values(array_map(static fn ($p) => $ids[$p['key']], array_filter(self::permissions(), static fn ($p) => self::viewerMay($p['key']))));
            $roles = [
                ['name' => 'مدیر کل سامانه', 'slug' => 'superadmin', 'description' => 'دسترسی کامل و غیرقابل محدودیت', 'is_super' => 1, 'perms' => $all],
                ['name' => 'مدیر', 'slug' => 'admin', 'description' => 'همه بخش‌ها به‌جز مدیریت نقش‌ها', 'is_super' => 0, 'perms' => $exceptRoles],
                ['name' => 'مدیر محتوا', 'slug' => 'content', 'description' => 'محتوای صفحه اصلی، صفحات، فرم‌ها و رسانه‌ها', 'is_super' => 0, 'perms' => $content],
                ['name' => 'ناظر', 'slug' => 'viewer', 'description' => 'فقط مشاهده', 'is_super' => 0, 'perms' => $viewer],
            ];
            foreach ($roles as $r) {
                $rid = Database::insert('roles', ['name' => $r['name'], 'slug' => $r['slug'], 'description' => $r['description'], 'is_super' => $r['is_super'], 'is_system' => 1]);
                foreach (array_unique($r['perms']) as $pid) {
                    Database::insert('role_permissions', ['role_id' => $rid, 'permission_id' => $pid]);
                }
            }
        });
    }
}
