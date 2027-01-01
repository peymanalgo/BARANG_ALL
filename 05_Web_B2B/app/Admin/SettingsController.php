<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;
use App\Core\Sanitize;

/** Schema-driven editing of the `settings` table, one page per group. */
final class SettingsController extends Controller
{
    public function routes(Router $router): void
    {
        $router->get('/settings/{group}', fn (array $p) => $this->edit($p['group']));
        $router->post('/settings/{group}', fn (array $p) => $this->save($p['group']));
    }

    private function setup(string $group): array
    {
        if (!SettingsSchema::has($group)) {
            HttpException::abort(404, 'گروه تنظیمات پیدا نشد.');
        }
        $g = SettingsSchema::get($group);
        $this->perm = $g['perm'];
        $this->title = $g['title'];
        $this->nav = $g['nav'];
        return $g;
    }

    /** Where the button in the page header leads: for a module's texts page its data page (collage, scenes, steps…), otherwise the module itself. */
    public static function parentOf(string $group): array
    {
        $g = SettingsSchema::get($group);
        // a texts page that is a menu item of its own names in its schema the page its button leads to
        if (!empty($g['module'])) {
            return ['label' => $g['module'][1], 'url' => admin_url($g['module'][0])];
        }
        $nav = array_values(array_filter(admin_nav(), static fn (array $i): bool => ($i['key'] ?? '') === $g['nav']));
        $item = $nav[0] ?? null;
        if ($item && isset($item['module'])) {
            return ['label' => $item['module'][1], 'url' => admin_url($item['module'][0])];
        }
        return $item ? ['label' => $item['label'], 'url' => $item['url']] : ['label' => 'داشبورد', 'url' => admin_url()];
    }

    private function edit(string $group): void
    {
        $g = $this->setup($group);
        $this->protect('view');
        $this->render('settings/form', [
            'group' => $group, 'g' => $g, 'values' => SettingsSchema::values($group), 'parent' => self::parentOf($group),
        ]);
    }

    private function save(string $group): void
    {
        $g = $this->setup($group);
        $this->protect('edit');
        $old = SettingsSchema::values($group);
        $body = $this->req->body;
        $errors = [];
        $writes = []; // [name, value] — nothing is stored before every field has passed validation
        foreach ($g['fields'] as $name => $spec) {
            $type = $spec['type'] ?? 'text';
            $label = $spec[0];
            $raw = $body[$name] ?? null;
            if ($type === 'checkbox') {
                $new = $raw !== null ? 1 : 0;
            } elseif ($type === 'repeater') {
                $new = [];
                foreach ((array) ($raw ?: []) as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $clean = [];
                    $any = false;
                    foreach (SettingsSchema::repeater($name) as $sub => $ss) {
                        $sv = $row[$sub] ?? null;
                        if (!empty($ss['bi'])) {
                            $v = self::langSet($sv, 500);
                            $any = $any || $v['fa'] !== '';
                        } else {
                            $v = trim((string) ($sv ?? ''));
                            $any = $any || $v !== '';
                        }
                        $clean[$sub] = $v;
                    }
                    if ($any) {
                        $new[] = $clean;
                    }
                }
            } elseif ($type === 'select') {
                $new = trim((string) ($raw ?? ''));
                if (!empty($spec['options']) && !array_key_exists($new, $spec['options'])) {
                    $errors[$name] = 'مقدار انتخاب‌شده برای «' . $label . '» مجاز نیست.';
                    continue;
                }
            } elseif ($type === 'json') {
                $decoded = json_decode((string) ($raw ?? ''), true);
                if ($raw === null || trim((string) $raw) === '') {
                    $new = null;
                } elseif ($decoded === null) {
                    $errors[$name] = '«' . $label . '» باید یک JSON معتبر باشد.';
                    continue;
                } else {
                    $new = $decoded;
                }
            } elseif (!empty($spec['bi'])) {
                $new = self::langSet($raw, 100000, $type === 'html');
                // a light editor (textarea) also writes inline markup: sanitised the same way as the single-language fields
                if ($type === 'textarea' && empty($spec['plain'])) {
                    foreach (\App\Core\Lang::ALL as $l) {
                        $new[$l] = Sanitize::html((string) ($new[$l] ?? ''), 'inline');
                    }
                }
                if (!empty($spec['required']) && $new['fa'] === '') {
                    $errors[$name] = '«' . $label . '» الزامی است.';
                    continue;
                }
            } else {
                $v = trim((string) ($raw ?? ''));
                $new = in_array($type, ['html', 'textarea'], true) && empty($spec['plain']) ? Sanitize::html($v, $type === 'html' ? 'content' : 'inline') : $v;
                if ($type === 'url' && $v !== '' && !Sanitize::safeUrl($v)) {
                    $errors[$name] = '«' . $label . '» یک نشانی معتبر نیست.';
                    continue;
                }
                if ($type === 'email' && $v !== '' && filter_var($v, FILTER_VALIDATE_EMAIL) === false) {
                    $errors[$name] = '«' . $label . '» یک ایمیل معتبر نیست.';
                    continue;
                }
                if (in_array($type, ['image', 'video'], true) && $v !== '' && !preg_match('#^(/media/|media/|https?://)#', $v)) {
                    $errors[$name] = '«' . $label . '» باید نشانی یک فایل در رسانه‌ها باشد.';
                    continue;
                }
                if (!empty($spec['required']) && $v === '') {
                    $errors[$name] = '«' . $label . '» الزامی است.';
                    continue;
                }
            }
            $prev = $old[$name] ?? null;
            if ($this->same($prev, $new)) {
                continue;
            }
            $writes[] = [(string) $name, $new];
        }
        if ($errors) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
        }
        if ($writes) {
            $changed = [];
            Database::transaction(static function () use ($writes, $group, &$changed): void {
                foreach ($writes as [$name, $new]) {
                    Database::exec('INSERT INTO settings (grp, name, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', [$group, $name, (string) json_encode($new, self::JSON)]);
                    $changed[] = $name;
                }
            });
            $this->bump();
            $this->audit('update', 'settings', $group, ['fields' => $changed, 'title' => $g['title']]);
            $this->redirect(admin_url('settings/' . $group), 'تغییرات ذخیره شد و در سایت اعمال گردید.');
        }
        $this->redirect(admin_url('settings/' . $group), 'تغییری برای ذخیره وجود نداشت.');
    }

    private const JSON = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE;

    /** Loose structural comparison of stored vs. new value (key order, int/string and surrounding spaces ignored). */
    private function same(mixed $a, mixed $b): bool
    {
        $norm = static function (mixed $v) use (&$norm): string {
            if (is_array($v)) {
                ksort($v);
                return (string) json_encode(array_map($norm, $v), self::JSON);
            }
            return trim((string) ($v ?? ''));
        };
        if ($norm($a) === $norm($b)) {
            return true;
        }
        return is_numeric($a) && is_numeric($b) && (float) $a === (float) $b;
    }
}
