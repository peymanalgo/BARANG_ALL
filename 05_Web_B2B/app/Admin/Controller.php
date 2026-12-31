<?php
declare(strict_types=1);

namespace App\Admin;

/** Base class for control-panel controllers. */
abstract class Controller
{
    protected \App\Core\Request $req;
    /** Permission module prefix: "hero" → hero.view / hero.edit */
    protected string $perm = 'dashboard';
    protected string $title = 'کنترل پنل';
    protected string $nav = '';
    /** @var array<string, mixed> */
    protected array $old = [];

    public function __construct()
    {
        $this->req = \App\Core\Request::capture();
    }

    abstract public function routes(\App\Core\Router $router): void;

    /** Every module page needs "<perm>.view"; every POST additionally needs "<perm>.edit" and a valid CSRF token. */
    protected function protect(string $action = 'view'): void
    {
        $this->require($this->perm . '.' . $action);
        if ($this->req->isPost()) {
            $this->req->validateCsrf();
        }
    }

    protected function render(string $view, array $data = []): void
    {
        $this->old = \App\Core\Session::flashInput();
        \App\Core\Session::flashInput([]);
        $data += [
            'req' => $this->req,
            'title' => $this->title,
            'nav' => $this->nav,
            'user' => \App\Core\Auth::user(),
            'old' => $this->old,
            'errors' => (array) \App\Core\Session::flash('errors'),
            'flashOk' => \App\Core\Session::flash('ok'),
            'flashError' => \App\Core\Session::flash('error'),
            'can' => static fn (string $p): bool => \App\Core\Auth::can($p),
        ];
        $GLOBALS['admin_nav_active'] = $this->nav;
        $GLOBALS['admin_old'] = $this->old;
        $GLOBALS['admin_errors'] = $errors = $data['errors'];
        $GLOBALS['admin_flash_ok'] = $data['flashOk'];
        $GLOBALS['admin_flash_error'] = $data['flashError'];
        $content = \App\Core\View::fetch('admin:' . $view, $data + ['errors' => $errors]);
        \App\Core\View::render('admin:layout', $data + ['content' => $content, 'view' => $view]);
    }

    protected function redirect(string $url, ?string $ok = null, ?string $error = null): never
    {
        if ($ok !== null) {
            \App\Core\Session::flash('ok', $ok);
        }
        if ($error !== null) {
            \App\Core\Session::flash('error', $error);
        }
        redirect($url);
    }

    protected function back(string $error, array $errors = [], ?array $input = null): never
    {
        \App\Core\Session::flash('error', $error);
        \App\Core\Session::flash('errors', $errors ?: [$error]);
        if ($input !== null) {
            \App\Core\Session::flashInput($input);
        }
        $ref = $_SERVER['HTTP_REFERER'] ?? '';
        $parts = is_string($ref) && $ref !== '' ? parse_url($ref) : [];
        $path = (string) ($parts['path'] ?? '');
        // the referer's query string is kept, so a failed inline edit lands back on the same filtered page of the list
        $url = $path . (isset($parts['query']) ? '?' . $parts['query'] : '');
        redirect($path !== '' && preg_match('#^/admin#i', $path) ? $url : admin_url());
    }

    protected function can(string $permission): bool
    {
        return \App\Core\Auth::can($permission);
    }

    protected function require(string $permission): void
    {
        \App\Core\Auth::require($permission);
    }

    protected function bump(): void
    {
        \App\Core\Content::bump();
    }

    protected function audit(string $action, string $subject, ?string $id = null, mixed $data = null): void
    {
        \App\Core\Audit::log($action, $subject, $id, $data);
    }

    /** Validate and return [ok, data, errors]. Keys of $rules that were not sent come back as '' (so optional fields are always set). */
    protected function validate(array $data, array $rules, array $labels): array
    {
        $v = new \App\Core\Validator($data, $rules, $labels);
        $valid = $v->valid();
        foreach (array_keys($rules) as $k) {
            if (!array_key_exists($k, $valid)) {
                $valid[$k] = '';
            }
        }
        return [$v->passes(), $valid, $v->errors()];
    }

    /** Page number / offset for listings: [page, offset]. */
    protected function paging(int $perPage, string $key = 'page'): array
    {
        $page = max(1, (int) $this->req->query($key, 1));
        return [$page, ($page - 1) * $perPage];
    }

    /** Trimmed request body as sent (for re-filling a form after an error). */
    protected function body(): array
    {
        $out = [];
        foreach ($this->req->body as $k => $v) {
            $out[$k] = is_string($v) ? trim($v) : $v;
        }
        unset($out['_token']);
        return $out;
    }

    /** Re-serialise a list of ids: order=4,7,1 → sort = 1..n. */
    protected function sortRows(string $table, ?array $order = null): int
    {
        $order ??= array_values(array_filter(array_map('intval', explode(',', (string) $this->req->input('order', '')))));
        $n = 0;
        foreach (array_values($order) as $i => $id) {
            $n += \App\Core\Database::update($table, ['sort' => $i + 1], 'id = ?', [$id]);
        }
        return $n;
    }

    protected function str(string $key, string $default = ''): string
    {
        return $this->req->string($key, $default);
    }

    protected function int(string $key, int $default = 0): int
    {
        return $this->req->int($key, $default);
    }

    protected function bool(string $key): int
    {
        return $this->req->bool($key) ? 1 : 0;
    }

    /** Allow-list HTML from a rich-text field. */
    protected function html(string $key, string $profile = 'content'): string
    {
        return \App\Core\Sanitize::html($this->req->string($key), $profile);
    }

    /** Trilingual texts of flat fields "<base>_fa|_en|_es" → [column => value|null] (trimmed, cut to length). */
    protected function tri(string $base, int $max = 500): array
    {
        $out = [];
        foreach (\App\Core\Lang::ALL as $l) {
            $out[$base . '_' . $l] = mb_substr(trim((string) ($this->req->body[$base . '_' . $l] ?? '')), 0, $max) ?: null;
        }
        return $out;
    }

    /** Same for rich-text fields (sanitised HTML). */
    protected function triHtml(string $base, string $profile = 'content'): array
    {
        $out = [];
        foreach (\App\Core\Lang::ALL as $l) {
            $out[$base . '_' . $l] = \App\Core\Sanitize::html((string) ($this->req->body[$base . '_' . $l] ?? ''), $profile) ?: null;
        }
        return $out;
    }

    /** Trilingual value of a name[fa|en|es] input (settings, repeater rows): complete array, missing languages fall back en → fa. */
    protected static function langSet(mixed $raw, int $max = 500, bool $html = false): array
    {
        $v = ['fa' => '', 'en' => '', 'es' => ''];
        if (is_string($raw)) {
            $v['fa'] = $raw; // legacy plain value
        } else {
            foreach (\App\Core\Lang::ALL as $l) {
                $s = trim((string) (is_array($raw) ? ($raw[$l] ?? '') : ''));
                $v[$l] = $html ? \App\Core\Sanitize::html($s) : $s;
            }
        }
        foreach (\App\Core\Lang::ALL as $l) {
            $v[$l] = mb_substr($v[$l], 0, $max);
            if ($v[$l] === '' && $l !== 'fa') {
                $v[$l] = $l === 'en' ? $v['fa'] : ($v['en'] !== '' ? $v['en'] : $v['fa']);
            }
        }
        return $v;
    }

    /** Optional uploaded file for a field; returns the stored path or '' when nothing was uploaded. */
    protected function upload(string $field, string $kind = 'auto'): string
    {
        $f = $this->req->files[$field] ?? null;
        if (!$f || (int) ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            return '';
        }
        try {
            $saved = \App\Core\Upload::save($f, $kind);
        } catch (\InvalidArgumentException $e) {
            throw new \App\Core\HttpException(422, $e->getMessage());
        }
        \App\Core\Upload::register($saved['path'], $saved['mime'], (int) $saved['size'], $saved['width'], $saved['height'], $saved['name']);
        return $saved['path'];
    }
}
