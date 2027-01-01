<?php
declare(strict_types=1);

namespace App\Site;

use App\Core\Cache;
use App\Core\Content;
use App\Core\Database;
use App\Core\HttpException;
use App\Core\Log;
use App\Core\Mail;
use App\Core\Request;
use App\Core\Upload;
use App\Core\Visits;
use App\Core\View;

/** Public website: home page, CMS pages, form endpoints, sitemap, robots.txt, redirects. */
final class Site
{
    /** Per-submission limits for public file fields. */
    private const MAX_FILE_BYTES = 10485760;
    private const MAX_FILES = 3;

    public static function run(Request $req, string $path): void
    {
        if (preg_match('#^/form/([a-z0-9_-]+)$#', $path, $m) && $req->isPost()) {
            self::submitForm($req, $m[1]);
            return;
        }
        // One canonical address: /about/ → /about (301 for search engines).
        $rawPath = (string) (parse_url($req->uri, PHP_URL_PATH) ?: '/');
        if (strlen($rawPath) > 1 && str_ends_with($rawPath, '/') && preg_match('#^/[A-Za-z0-9._/-]+$#', $rawPath)) {
            redirect($path . (($_SERVER['QUERY_STRING'] ?? '') !== '' ? '?' . $_SERVER['QUERY_STRING'] : ''), 301);
        }
        if ($path === '/robots.txt') {
            self::robots();
            return;
        }
        if ($path === '/sitemap.xml') {
            self::sitemap();
            return;
        }
        if ($path !== '/' && ($r = Database::fetch('SELECT id, to_url FROM redirects WHERE from_path = ? AND enabled = 1', [$path]))) {
            Database::exec('UPDATE redirects SET hits = hits + 1 WHERE id = ?', [(int) $r['id']]);
            redirect((string) $r['to_url'], 301);
        }
        self::guardMaintenance();
        // term definitions of one knowledge topic: an HTML fragment the explorer loads the first time a term is opened
        if (preg_match('#^/knowledge/terms/([a-z0-9_-]{1,60})$#', $path, $m)) {
            self::knowledgeTerms($m[1]);
        }
        if ($path === '/') {
            self::home();
            return;
        }
        $slug = ltrim($path, '/');
        if (in_array(strtolower($slug), SiteData::reservedSlugs(), true) || !preg_match('#^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$#', $slug)) {
            HttpException::abort(404);
        }
        self::page($req, $slug);
    }

    private static function render(string $template, array $data): string
    {
        $sd = $data['sd'];
        // The body is rendered first so that every bilingual text has been registered before the language table is emitted.
        $body = View::fetch($template, $data);
        return View::fetch('layout', $data + ['body' => $body]);
    }

    /** While "maintenance mode" is on, visitors get a 503 page; panel users with settings access still see the site. */
    private static function guardMaintenance(): void
    {
        $on = Cache::remember('maint.v' . Content::version(), static fn (): string => (string) (int) Database::value("SELECT value FROM settings WHERE `grp` = 'site' AND `name` = 'maintenance'"), 3600);
        if ($on !== '1' || \App\Core\Auth::can('settings.view')) {
            return;
        }
        http_response_code(503);
        header('Retry-After: 3600');
        $sd = SiteData::load();
        echo View::fetch('maintenance', ['sd' => $sd, 'message' => (string) $sd->v($sd->s('site', 'maintenance_message'))]);
        exit;
    }

    private static function home(): void
    {
        $key = 'home.v' . Content::version();
        $html = Cache::remember($key, static function (): string {
            $sd = SiteData::load();
            return self::render('home', ['sd' => $sd, 'isHome' => true]);
        }, 86400);
        Visits::track('/');
        header('Cache-Control: public, max-age=0');
        echo $html;
    }

    /**
     * The definitions of every term of one topic (the bulk of the encyclopedia, left out of the home page).
     * Served as a fragment and marked noindex: it is a data file for the explorer, not a page of its own.
     */
    private static function knowledgeTerms(string $id): never
    {
        $sd = SiteData::load();
        $topic = null;
        foreach ($sd->knowledge() as $t) {
            if ($t['id'] === $id) {
                $topic = $t;
                break;
            }
        }
        if ($topic === null) {
            HttpException::abort(404);
        }
        $kg = $sd->settings['knowledge'] ?? [];
        $v = $kg['draft_label'] ?? null;
        $draftLabel = ['fa' => is_array($v) ? (string) ($v['fa'] ?? 'تعریف تخصصی') : ($v !== null && $v !== '' ? (string) $v : 'تعریف تخصصی'),
            'en' => is_array($v) ? (string) ($v['en'] ?? 'Technical definition') : 'Technical definition', 'es' => is_array($v) ? (string) ($v['es'] ?? 'Definición técnica') : 'Definición técnica'];
        $html = Cache::remember('kb-terms.' . $id . '.v' . Content::version(), static fn (): string => View::fetch('partials/kb-terms', ['t' => $topic, 'draftLabel' => $draftLabel]), 86400);
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: public, max-age=3600');
        header('X-Robots-Tag: noindex');
        echo $html;
        exit;
    }

    private static function page(Request $req, string $slug): void
    {
        $sd = SiteData::load();
        // ?preview=1 lets a panel user (page.view) look at a draft page under its own address.
        $preview = $req->query('preview') === '1' && \App\Core\Auth::can('page.view');
        $page = $sd->page($slug) ?? ($preview ? $sd->pageAny($slug) : null);
        if (!$page) {
            if ($slug !== mb_strtolower($slug) && $sd->page(mb_strtolower($slug))) {
                redirect('/' . mb_strtolower($slug), 301);
            }
            HttpException::abort(404);
        }
        if ($preview) {
            header('Cache-Control: no-store');
            echo self::render('page', ['sd' => $sd, 'isHome' => false, 'page' => $page, 'preview' => true]);
            return;
        }
        $html = Cache::remember('page.' . $slug . '.v' . Content::version(), static fn (): string => self::render('page', ['sd' => $sd, 'isHome' => false, 'page' => $page, 'preview' => false]), 86400);
        Visits::track('/' . $slug);
        header('Cache-Control: public, max-age=0');
        echo $html;
    }

    /** Page body as safe HTML with CMS shortcodes expanded: [form:contact] renders that form inline (or, with $renderForms off, only the slot it is moved into). */
    public static function bodyHtml(string $html, SiteData $sd, bool $renderForms = true): string
    {
        $html = \App\Core\Sanitize::html($html);
        if (!str_contains($html, '[form:')) {
            return $html;
        }
        return (string) preg_replace_callback('#(?:<p>\s*)?\[form:([a-z0-9_-]{1,40})\](?:\s*</p>)?#', static function (array $m) use ($sd, $renderForms): string {
            $form = Database::fetch('SELECT * FROM forms WHERE `key` = ? AND enabled = 1', [$m[1]]);
            if (!$form) {
                return '';
            }
            if (!$renderForms) {
                return '<div data-form-slot="' . h($m[1]) . '"></div>';
            }
            $fields = Database::fetchAll('SELECT * FROM form_fields WHERE form_id = ? ORDER BY sort, id', [$form['id']]);
            return '<div data-form-slot="' . h($m[1]) . '">' . View::fetch('partials/site-form', ['form' => $form, 'fields' => $fields, 'sd' => $sd, 'showTitle' => true]) . '</div>';
        }, $html);
    }

    private static function submitForm(Request $req, string $key): never
    {
        // The client posts the form fields as a flat JSON object (plus __token and lang); forms with file fields post multipart.
        $fields = $req->body;
        $lang = \App\Core\Lang::valid((string) ($fields['lang'] ?? '')) ? (string) $fields['lang'] : 'fa';
        unset($fields['lang'], $fields['__token']);
        $tr = static fn ($v) => is_array($v) ? ($v[$lang] ?? reset($v)) : $v;
        // visitor-facing message in the submitted language (Persian / English / Spanish)
        $say = static fn (string $fa, string $en, string $es = ''): string => $lang === 'fa' ? $fa : ($lang === 'es' && $es !== '' ? $es : $en);
        $fail = static function (string $msg, int $status = 422) use ($lang): never {
            Request::json(['ok' => false, 'message' => $msg], $status);
        };
        if (!preg_match('#^[a-z0-9_-]{1,40}$#', $key)) {
            $fail('Unknown form', 404);
        }
        $form = Database::fetch('SELECT * FROM forms WHERE `key` = ? AND enabled = 1', [$key]);
        if (!$form) {
            $fail($say('این فرم غیرفعال است.', 'This form is disabled.', 'Este formulario está desactivado.'), 404);
        }
        if (!FormToken::check($key, (string) $req->input('__token', ''))) {
            // the form's own «پیام خطا» when it has one, otherwise the site-wide text
            $fail(trim((string) ($form['error_' . $lang] ?? '')) ?: trim((string) ($form['error_fa'] ?? '')) ?: $tr(SiteData::load()->s('site', 'form_error')), 403);
        }
        // Honeypot + basic rate limit per IP (10 submissions / 10 minutes).
        if (trim((string) ($fields['website'] ?? '')) !== '') {
            // silently drop bots — with the ordinary success text, so the answer gives nothing away
            Request::json(['ok' => true, 'message' => $tr($form['success_' . $lang] ?: SiteData::load()->s('site', 'form_success'))]);
        }
        $ip = $req->ip();
        $rateKey = 'rl.form.' . md5($ip);
        $hits = (int) (Cache::get($rateKey) ?? 0);
        if ($hits >= 10) {
            $fail($say('تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد تلاش کنید.', 'Too many requests. Please try again later.', 'Demasiadas solicitudes. Inténtalo de nuevo más tarde.'), 429);
        }
        Cache::put($rateKey, (string) ($hits + 1), 600);

        $defs = Database::fetchAll('SELECT * FROM form_fields WHERE form_id = ? ORDER BY sort, id', [$form['id']]);
        $data = [];
        $errors = [];
        $labelOf = static fn (array $f): string => \App\Core\Lang::pickCol($f, 'label', $lang) ?: (string) $f['label_fa'];
        $requiredMsg = static function (string $label) use ($say): string {
            return $say('«' . $label . '» الزامی است.', '"' . $label . '" is required.', '«' . $label . '» es obligatorio.');
        };
        // Pass 1: every text-like field; files are only stored when this pass is clean.
        foreach ($defs as $f) {
            if ($f['type'] === 'file') {
                continue;
            }
            $name = (string) $f['name'];
            $label = $labelOf($f);
            $value = trim((string) ($fields[$name] ?? ''));
            if ($f['type'] === 'checkbox') {
                $value = $value !== '' ? '1' : '';
            }
            if ($f['required'] && $value === '') {
                $errors[] = $requiredMsg($label);
                continue;
            }
            if ($value !== '') {
                if ($f['type'] === 'email' && filter_var($value, FILTER_VALIDATE_EMAIL) === false) {
                    $errors[] = $say('«' . $label . '» معتبر نیست.', '"' . $label . '" is not valid.', '«' . $label . '» no es válido.');
                    continue;
                }
                if (in_array($f['type'], ['select', 'radio'], true)) {
                    $options = json_decode((string) $f['options'], true) ?: [];
                    $allowed = array_column($options, 'value');
                    if ($allowed && !in_array($value, $allowed, true)) {
                        $errors[] = $say('مقدار «' . $label . '» معتبر نیست.', '"' . $label . '" has an invalid value.', 'El valor de «' . $label . '» no es válido.');
                        continue;
                    }
                }
                if ($f['type'] === 'date' && (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $dm) || !checkdate((int) $dm[2], (int) $dm[3], (int) $dm[1]))) {
                    $errors[] = $say('«' . $label . '» تاریخ معتبر نیست (مثال 2026-05-01).', '"' . $label . '" is not a valid date (e.g. 2026-05-01).', '«' . $label . '» no es una fecha válida (p. ej. 2026-05-01).');
                    continue;
                }
                // typed on a Persian keyboard, digits may arrive as ۰۱۲۳ / ٠١٢٣
                if ($f['type'] === 'tel' || $f['type'] === 'number') {
                    $value = self::digits($value);
                }
                if ($f['type'] === 'tel' && !preg_match('/^[0-9+()\-.\/\s]{5,25}$/', $value)) {
                    $errors[] = $say('«' . $label . '» شماره تلفن معتبر نیست.', '"' . $label . '" is not a valid phone number.', '«' . $label . '» no es un teléfono válido.');
                    continue;
                }
                if ($f['type'] === 'number' && !is_numeric(str_replace(' ', '', $value))) {
                    $errors[] = $say('«' . $label . '» باید عدد باشد.', '"' . $label . '" must be a number.', '«' . $label . '» debe ser un número.');
                    continue;
                }
                if ($f['type'] === 'url' && !\App\Core\Sanitize::safeUrl($value)) {
                    $errors[] = $say('«' . $label . '» نشانی معتبر نیست (مثل https://example.com).', '"' . $label . '" is not a valid address (e.g. https://example.com).', '«' . $label . '» no es una dirección válida (p. ej. https://example.com).');
                    continue;
                }
                if (mb_strlen($value) > 5000) {
                    $value = mb_substr($value, 0, 5000);
                }
            }
            $data[$name] = ['label' => $label, 'value' => $value, 'type' => (string) $f['type']];
        }
        // the address a reply goes to: the first valid value of an e-mail field, whatever that field is called
        foreach ($defs as $f) {
            if ($f['type'] === 'email' && filter_var((string) ($data[$f['name']]['value'] ?? ''), FILTER_VALIDATE_EMAIL)) {
                $data['_reply_to'] = ['label' => '', 'value' => $data[$f['name']]['value'], 'type' => 'email'];
                break;
            }
        }
        // Pass 2: file fields (PDF/Office/ZIP, limited size, never executed: uploads/ has its own deny rules).
        $stored = [];
        foreach ($defs as $f) {
            if ($f['type'] !== 'file') {
                continue;
            }
            $name = (string) $f['name'];
            $label = $labelOf($f);
            $file = $req->files[$name] ?? null;
            $err = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
            if ($err === UPLOAD_ERR_NO_FILE) {
                if ($f['required']) {
                    $errors[] = $requiredMsg($label);
                }
                continue;
            }
            if ($err !== UPLOAD_ERR_OK) {
                $errors[] = $say('«' . $label . '» به‌طور کامل ارسال نشد؛ حجم فایل را بررسی کنید.', '"' . $label . '" was not uploaded completely; check the file size.', '«' . $label . '» no se subió por completo; revisa el tamaño del archivo.');
                continue;
            }
            if ((int) ($file['size'] ?? 0) > self::MAX_FILE_BYTES) {
                $errors[] = $say('حجم فایل «' . $label . '» بیش از ۱۰ مگابایت است.', '"' . $label . '" is larger than 10 MB.', '«' . $label . '» supera los 10 MB.');
                continue;
            }
            if (count($stored) >= self::MAX_FILES) {
                $errors[] = $say('حداکثر ' . fa_num(self::MAX_FILES) . ' فایل می‌توان فرستاد.', 'At most ' . self::MAX_FILES . ' files can be sent.', 'Se pueden enviar como máximo ' . self::MAX_FILES . ' archivos.');
                continue;
            }
            try {
                // visitor files stay out of the media library: they live under /media/submissions and go with the message
                $saved = Upload::save($file, 'file', 'submissions');
                $stored[] = $saved['path'];
                $data[$name] = ['label' => $label, 'value' => $saved['path'], 'type' => 'file', 'file' => ['name' => $saved['name'], 'size' => (int) $saved['size']]];
            } catch (\InvalidArgumentException $e) {
                $errors[] = '«' . $label . '»: ' . $e->getMessage();
            }
        }
        if ($errors) {
            foreach ($stored as $p) {
                Upload::delete($p);
            }
            // the form's own «پیام خطا» (per language) introduces what is wrong; without it the field messages stand alone
            $intro = trim((string) ($form['error_' . $lang] ?? '')) ?: trim((string) ($form['error_fa'] ?? ''));
            Request::json(['ok' => false, 'message' => trim($intro . ' ' . implode(' ', array_slice($errors, 0, 3)))], 422);
        }
        Database::insert('form_submissions', [
            'form_id' => $form['id'], 'form_key' => $key, 'data' => json_encode($data, JSON_UNESCAPED_UNICODE), 'lang' => $lang,
            'ip' => $ip, 'user_agent' => $req->userAgent(), 'status' => 'new', 'created_at' => now(),
        ]);
        if ($form['notify'] && $form['email_to']) {
            self::notify($form, $data, $lang);
        }
        // visitor messages are not staff activity: they have their own list and must not fill the activity report
        Request::json(['ok' => true, 'message' => $tr($form['success_' . $lang] ?: SiteData::load()->s('site', 'form_success'))]);
    }

    /** Latin digits in place of the Persian (۰–۹) and Arabic-Indic (٠–٩) ones. */
    private static function digits(string $v): string
    {
        return strtr($v, ['۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9', '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);
    }

    /** @param array<string, array{label: string, value: string, file?: array{name: string, size: int}}> $data */
    public static function notify(array $form, array $data, string $lang): void
    {
        $lines = [];
        foreach ($data as $name => $d) {
            if ($name === '_reply_to' || ($d['value'] ?? '') === '') {
                continue;
            }
            $lines[] = ($d['label'] ?? $name) . ': ' . (!empty($d['file']) ? ($d['file']['name'] . ' — ' . media_url($d['value'])) : $d['value']);
        }
        // the visitor's own address, when an e-mail field was filled in, becomes Reply-To
        $replyTo = filter_var((string) ($data['_reply_to']['value'] ?? ''), FILTER_VALIDATE_EMAIL) ?: '';
        $lines[] = '';
        $lines[] = $lang === 'fa' ? 'زمان ثبت: ' . jalali(now()) . ' — IP: ' . client_ip() : 'Submitted: ' . now() . ' — IP: ' . client_ip();
        $subject = '[' . config('app.name') . '] ' . \App\Core\Lang::pickCol($form, 'title', $lang === 'fa' ? 'fa' : 'en');
        $r = Mail::send((string) $form['email_to'], (string) $subject, implode("\n", $lines), $replyTo ?: null);
        if (!$r['ok']) {
            Log::error('mail failed: ' . $r['error']);
        }
    }

    private static function baseUrl(): string
    {
        return (string) (config('app.url') ?: ('http' . ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 's' : '') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost')));
    }

    private static function robots(): void
    {
        $allow = (bool) SiteData::load()->s('site', 'allow_robots', 1);
        $lines = ['User-agent: *', $allow ? 'Allow: /' : 'Disallow: /', 'Disallow: /ADMIN', 'Disallow: /install', '', 'Sitemap: ' . self::baseUrl() . '/sitemap.xml'];
        header('Content-Type: text/plain; charset=utf-8');
        echo implode("\n", $lines), "\n";
    }

    private static function sitemap(): void
    {
        $base = self::baseUrl();
        $last = (string) Database::value('SELECT MAX(updated_at) FROM pages');
        $urls = ['<url><loc>' . h($base) . '/</loc>' . ($last ? '<lastmod>' . h(substr($last, 0, 10)) . '</lastmod>' : '') . '<changefreq>weekly</changefreq><priority>1.0</priority></url>'];
        foreach (Database::fetchAll("SELECT slug, updated_at FROM pages WHERE status = 'published' ORDER BY sort, id") as $p) {
            $urls[] = '<url><loc>' . h($base . '/' . $p['slug']) . '</loc>' . ($p['updated_at'] ? '<lastmod>' . h(substr((string) $p['updated_at'], 0, 10)) . '</lastmod>' : '') . '<changefreq>monthly</changefreq></url>';
        }
        header('Content-Type: application/xml; charset=utf-8');
        echo '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . implode('', $urls) . '</urlset>';
    }
}
