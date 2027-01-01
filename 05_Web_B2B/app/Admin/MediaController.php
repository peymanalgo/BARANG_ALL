<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Auth;
use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Router;
use App\Core\Upload;

/** Media library: grid, upload, meta editing; also serves the picker used by every image/video/file field. */
final class MediaController extends Controller
{
    protected string $perm = 'media';
    protected string $title = 'رسانه‌ها';
    protected string $nav = 'media';

    private const TYPES = ['image' => 'تصویر', 'video' => 'ویدیو', 'file' => 'فایل‌های دیگر'];
    private const PER_PAGE = 36;

    public function routes(Router $router): void
    {
        $router->get('/media', fn () => $this->index());
        $router->get('/media/json', fn () => $this->jsonList());
        $router->post('/media/upload', fn () => $this->receive());
        $router->post('/media/bulk', fn () => $this->bulk());
        $router->get('/media/{id:\d+}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/media/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/media/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    public static function kind(?string $mime): string
    {
        return str_starts_with((string) $mime, 'image/') ? 'image' : (str_starts_with((string) $mime, 'video/') ? 'video' : 'file');
    }

    /** @return array{0:string, 1:list<mixed>, 2:string} [where sql, params, type] */
    private function filter(): array
    {
        $type = (string) ($this->req->query('type', ''));
        $q = trim((string) $this->req->query('q', ''));
        $where = [];
        $params = [];
        if ($type === 'image') {
            $where[] = "mime LIKE 'image/%'";
        } elseif ($type === 'video') {
            $where[] = "mime LIKE 'video/%'";
        } elseif ($type === 'file') {
            $where[] = "(mime IS NULL OR (mime NOT LIKE 'image/%' AND mime NOT LIKE 'video/%'))";
        } else {
            $type = '';
        }
        if ($q !== '') {
            $where[] = '(path LIKE ? OR filename LIKE ? OR title LIKE ?)';
            $like = '%' . $q . '%';
            array_push($params, $like, $like, $like);
        }
        return [$where ? implode(' AND ', $where) : '1=1', $params, $type];
    }

    private function index(): void
    {
        $this->protect();
        [$where, $params, $type] = $this->filter();
        [$page, $offset] = $this->paging(self::PER_PAGE);
        $q = trim((string) $this->req->query('q', ''));
        $total = (int) Database::value('SELECT COUNT(*) FROM media WHERE ' . $where, $params);
        $rows = Database::fetchAll('SELECT * FROM media WHERE ' . $where . ' ORDER BY id DESC LIMIT ' . self::PER_PAGE . ' OFFSET ' . $offset, $params);
        $counts = ['image' => 0, 'video' => 0, 'file' => 0];
        foreach (Database::fetchAll('SELECT mime, COUNT(*) c FROM media GROUP BY mime') as $c) {
            $counts[self::kind((string) $c['mime'])] += (int) $c['c'];
        }
        $this->render('media/index', [
            'rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => self::PER_PAGE, 'type' => $type, 'q' => $q, 'counts' => $counts,
            'types' => self::TYPES, 'kind' => static fn (string $mime): string => self::kind($mime),
        ]);
    }

    /** Picker feed: {ok, items:[{id, path, url, kind}], page, pages}. */
    private function jsonList(): void
    {
        $this->protect();
        [$where, $params] = $this->filter();
        $page = max(1, $this->int('page', 1));
        $per = 24;
        $total = (int) Database::value('SELECT COUNT(*) FROM media WHERE ' . $where, $params);
        $rows = Database::fetchAll('SELECT id, path, mime, title, alt_fa, alt_en, alt_es FROM media WHERE ' . $where . ' ORDER BY id DESC LIMIT ' . $per . ' OFFSET ' . (($page - 1) * $per), $params);
        $items = [];
        foreach ($rows as $r) {
            // alt/title: offered as the default alternative text when the editor inserts this file
            $items[] = ['id' => (int) $r['id'], 'path' => (string) $r['path'], 'url' => media_url((string) $r['path']), 'kind' => self::kind((string) $r['mime']), 'alt' => (string) ($r['alt_fa'] ?? ''), 'title' => (string) ($r['title'] ?? '')];
        }
        Request::json(['ok' => true, 'items' => $items, 'page' => $page, 'pages' => max(1, (int) ceil($total / $per)), 'total' => $total]);
    }

    /** Multi-file upload from the dropzone, the picker and the inline "آپلود" buttons: {ok, items:[{path, url, kind}]}. */
    private function receive(): void
    {
        $this->protect('edit');
        $f = $this->req->files['files'] ?? null;
        if (!$f) {
            Request::json(['ok' => false, 'message' => 'فایلی ارسال نشده است.'], 422);
        }
        $items = $errors = [];
        $n = isset($f['name']) && is_array($f['name']) ? count($f['name']) : 1;
        for ($i = 0; $i < $n; $i++) {
            $file = is_array($f['name'] ?? null)
                ? ['name' => $f['name'][$i], 'tmp_name' => $f['tmp_name'][$i], 'error' => $f['error'][$i], 'size' => $f['size'][$i], 'type' => $f['type'][$i], 'full_path' => $f['full_path'][$i] ?? '']
                : $f;
            try {
                $saved = Upload::save($file, $this->str('kind') ?: 'auto');
                Upload::register($saved['path'], $saved['mime'], (int) $saved['size'], $saved['width'], $saved['height'], $saved['name']);
                $items[] = ['path' => $saved['path'], 'url' => media_url($saved['path']), 'kind' => self::kind($saved['mime'])];
            } catch (\InvalidArgumentException $e) {
                $errors[] = (is_array($f['name'] ?? null) ? (string) $f['name'][$i] . ': ' : '') . $e->getMessage();
            } catch (\RuntimeException $e) {
                $errors[] = $e->getMessage();
                break;
            }
        }
        if ($items) {
            $this->audit('upload', 'media', null, ['count' => count($items), 'paths' => array_column($items, 'path')]);
        }
        if (!$items) {
            Request::json(['ok' => false, 'message' => implode(' | ', $errors) ?: 'آپلود انجام نشد.'], 422);
        }
        Request::json(['ok' => true, 'items' => $items, 'message' => $errors ? implode(' | ', $errors) : null]);
    }

    /**
     * Where a file is used. The fixed columns are compared exactly; the rich-text tables (page bodies, services,
     * encyclopedia, story) are searched for the path, because editors put images into their text.
     * @return array<string, int> label => number of places
     */
    private static function uses(string $path): array
    {
        if ($path === '') {
            return [];
        }
        $out = [];
        $fixed = [
            'تنظیمات (لوگو، هدر، فوتر، هیرو، فیلم…)' => ['SELECT COUNT(*) FROM settings WHERE value LIKE ?', ['%"' . $path . '"%']],
            'صفحات' => ['SELECT COUNT(*) FROM pages WHERE image = ?', [$path]],
            'صحنه‌های داستان' => ['SELECT COUNT(*) FROM story_scenes WHERE plate_image = ?', [$path]],
            'خدمات' => ['SELECT COUNT(*) FROM services WHERE image = ?', [$path]],
            'مراحل تولید' => ['SELECT COUNT(*) FROM process_steps WHERE image = ?', [$path]],
            'کلاژ هیرو' => ['SELECT (SELECT COUNT(*) FROM collage_art WHERE file = ?) + (SELECT COUNT(*) FROM collage_worlds WHERE thumb = ? OR scene_image = ?) + (SELECT COUNT(*) FROM collage_scenes WHERE scene_image = ?)', [$path, $path, $path, $path]],
            'تصویر کاربران کنترل پنل' => ['SELECT COUNT(*) FROM users WHERE avatar = ?', [$path]],
        ];
        if (Auth::can('submission.view')) { // how many visitor messages carry a file is not for accounts without the messages module
            $fixed['پیوست پیام‌های دریافتی'] = ['SELECT COUNT(*) FROM form_submissions WHERE data LIKE ?', ['%' . $path . '%']];
        }
        foreach ($fixed as $label => [$sql, $params]) {
            if (($count = (int) Database::value($sql, $params)) > 0) {
                $out[$label] = $count;
            }
        }
        $texts = 0;
        foreach (['pages', 'services', 'kb_topics', 'kb_terms', 'story_scenes'] as $table) {
            $columns = Database::fetchAll('SELECT COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND DATA_TYPE IN (\'text\', \'mediumtext\', \'longtext\')', [$table]);
            if (!$columns) {
                continue;
            }
            $where = implode(' OR ', array_map(static fn (array $c): string => '`' . $c['c'] . '` LIKE ?', $columns));
            $texts += (int) Database::value('SELECT COUNT(*) FROM `' . $table . '` WHERE ' . $where, array_fill(0, count($columns), '%' . $path . '%'));
        }
        if ($texts > 0) {
            $out['متن‌های محتوایی (صفحات، خدمات، دانشنامه، داستان)'] = $texts;
        }
        return $out;
    }

    /** @return string[] "label (n)" for every place the file is used */
    private static function usesList(array $uses): array
    {
        $out = [];
        foreach ($uses as $label => $count) {
            $out[] = $label . ' (' . fa_num($count) . ')';
        }
        return $out;
    }

    private function form(int $id): void
    {
        $this->protect();
        $row = Database::fetch('SELECT * FROM media WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'فایل پیدا نشد.');
        }
        $this->title = 'ویرایش رسانه: ' . basename((string) $row['path']);
        // Where is this file used? (so an editor knows before replacing or deleting it)
        $this->render('media/form', ['row' => $row, 'kind' => self::kind((string) $row['mime']), 'uses' => self::usesList(self::uses((string) $row['path']))]);
    }

    private function save(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM media WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'فایل پیدا نشد.');
        }
        Database::update('media', [
            'title' => mb_substr($this->str('title'), 0, 200) ?: null,
            'alt_fa' => mb_substr($this->str('alt_fa'), 0, 300) ?: null,
            'alt_en' => mb_substr($this->str('alt_en'), 0, 300) ?: null,
            'alt_es' => mb_substr($this->str('alt_es'), 0, 300) ?: null,
        ], 'id = ?', [$id]);
        $this->audit('update', 'media', (string) $id, ['path' => $row['path']]);
        $this->redirect(admin_url('media'), 'اطلاعات فایل ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM media WHERE id = ?', [$id]);
        if (!$row) {
            if (Request::wantsJson()) {
                Request::json(['ok' => false, 'message' => 'فایل پیدا نشد.'], 404);
            }
            HttpException::abort(404, 'فایل پیدا نشد.');
        }
        $message = self::inUseMessage(self::uses((string) $row['path']));
        if ($message !== null) {
            if (Request::wantsJson()) {
                Request::json(['ok' => false, 'message' => $message], 422);
            }
            $this->back($message);
        }
        Upload::delete((string) $row['path']); // only files under /media/uploads are removed from disk; seed assets keep their file
        $this->audit('delete', 'media', (string) $id, ['path' => $row['path']]);
        if (Request::wantsJson()) {
            Request::json(['ok' => true, 'message' => 'فایل حذف شد.']);
        }
        $this->redirect(admin_url('media'), 'فایل حذف شد.');
    }

    /** A file that is somewhere on the site is not deleted: its place would show a broken image or link. */
    private static function inUseMessage(array $uses): ?string
    {
        if (!$uses) {
            return null;
        }
        return 'این فایل در سایت استفاده شده است و حذف نمی‌شود: ' . implode('، ', self::usesList($uses)) . '. اول در آن بخش‌ها جایگزین را انتخاب کنید.';
    }

    /** Bulk action from the library grid: {action: 'delete', ids: []}. */
    private function bulk(): void
    {
        $this->protect('edit');
        $ids = array_values(array_unique(array_map('intval', (array) $this->req->input('ids', []))));
        if ($this->str('action') !== 'delete' || !$ids) {
            Request::json(['ok' => false, 'message' => 'درخواست نامعتبر است.'], 422);
        }
        $in = implode(',', array_fill(0, count($ids), '?'));
        $n = 0;
        $kept = 0;
        $skipped = [];
        foreach (Database::fetchAll('SELECT id, path FROM media WHERE id IN (' . $in . ')', $ids) as $r) {
            $uses = self::uses((string) $r['path']);
            if ($uses) {
                $kept++;
                if (count($skipped) < 3) {
                    $skipped[] = basename((string) $r['path']) . ' ← ' . implode('، ', self::usesList($uses));
                }
                continue;
            }
            Upload::delete((string) $r['path']);
            $this->audit('delete', 'media', (string) $r['id'], ['path' => $r['path']]);
            $n++;
        }
        $message = fa_num($n) . ' فایل حذف شد.';
        if ($kept) {
            $message .= ' ' . fa_num($kept) . ' فایل در سایت استفاده شده است و حذف نشد' . ($skipped ? ': ' . implode('؛ ', $skipped) : '');
        }
        Request::json(['ok' => true, 'message' => $message]);
    }
}
