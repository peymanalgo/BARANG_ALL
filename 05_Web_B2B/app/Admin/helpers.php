<?php
declare(strict_types=1);

/*
 * Control-panel view helpers (global functions, loaded from App\Admin\Kernel).
 */

use App\Core\Auth;
use App\Core\Csrf;
use App\Core\Session;

/** Absolute control-panel URL: admin_url('settings/site') => /ADMIN/settings/site */
function admin_url(string $path = ''): string
{
    return '/ADMIN' . ($path !== '' ? '/' . ltrim($path, '/') : '');
}

function admin_asset(string $file): string
{
    return asset('assets/admin/' . $file);
}

function admin_is_active(string $key): bool
{
    return (string) ($GLOBALS['admin_nav_active'] ?? '') === $key;
}

/** Path data of the inline stroke icons (24×24, currentColor). */
function admin_icon_paths(): array
{
    return [
        'home' => '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
        'settings' => '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
        'layers' => '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
        'header' => '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/>',
        'footer' => '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="15" x2="21" y2="15"/>',
        'list' => '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
        'image' => '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
        'book-open' => '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
        'film' => '<rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>',
        'workflow' => '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
        'grid' => '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
        'book' => '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        // a related index of the knowledge tree
        'tag' => '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
        'link' => '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
        'file' => '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
        'edit' => '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/>',
        'inbox' => '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
        'folder' => '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
        'globe' => '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
        'users' => '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        'user' => '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        'shield' => '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        'activity' => '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
        'logout' => '<path d="M15 21h4a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-4"/><polyline points="8 17 3 12 8 7"/><line x1="15" y1="12" x2="3" y2="12"/>', // arrow points left (out of the RTL panel)
        'external' => '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
        'plus' => '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
        'trash' => '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
        'eye' => '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
        'eye-off' => '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
        'search' => '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        'upload' => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
        'check' => '<polyline points="20 6 9 17 4 12"/>',
        'x' => '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        'chevron-up' => '<polyline points="18 15 12 9 6 15"/>',
        'chevron-down' => '<polyline points="6 9 12 15 18 9"/>',
        'chevron-left' => '<polyline points="15 18 9 12 15 6"/>',
        'chevron-right' => '<polyline points="9 18 15 12 9 6"/>',
        'arrow-up' => '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
        'arrow-down' => '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
        'menu' => '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
        'info' => '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
        'alert' => '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
        'lock' => '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'mail' => '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
        'database' => '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
        'copy' => '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        'type' => '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
        'collage' => '<rect x="3" y="3" width="8" height="10" rx="1"/><rect x="14" y="3" width="7" height="6" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="8" height="5" rx="1"/>',
        'download' => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        'chart' => '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
        'repeat' => '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
        'tool' => '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
        'key' => '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
        'refresh' => '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    ];
}

/** Inline stroke icon (24×24, currentColor). */
function admin_icon(string $name, int $size = 18): string
{
    $icons = admin_icon_paths();
    $p = $icons[$name] ?? $icons['info'];
    return '<svg class="icon" width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
}

/** The given icons once, as a sprite that admin_icon_ref() points at — for lists that repeat the same icons hundreds of times. */
function admin_icon_sprite(array $names): string
{
    $icons = admin_icon_paths();
    $symbols = '';
    foreach (array_unique($names) as $name) {
        $symbols .= '<symbol id="ic-' . h($name) . '" viewBox="0 0 24 24">' . ($icons[$name] ?? $icons['info']) . '</symbol>';
    }
    return $symbols === '' ? '' : '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' . $symbols . '</svg>';
}

/** Reference to an icon of the sprite made by admin_icon_sprite(): a few bytes instead of the whole path. */
function admin_icon_ref(string $name, int $size = 18): string
{
    return '<svg class="icon" width="' . $size . '" height="' . $size . '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#ic-' . h($name) . '"></use></svg>';
}

/** Opening of the standalone sign-in pages (login / forgot / reset): document head, brand panel and card header. */
function admin_auth_open(string $title, string $headline, string $sub, ?string $logo, bool $solo = false): void
{
    $brandLogo = media_url($logo ?? '/media/seed/brand/logo.webp');
    ?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title><?= e($title) ?> — کنترل پنل</title>
<link rel="icon" href="/media/seed/brand/favicon-32.png">
<link rel="stylesheet" href="<?= admin_asset('admin.css') ?>">
</head>
<body class="login-page">
<div class="login-shell<?= $solo ? ' solo' : '' ?>">
  <?php if (!$solo): ?>
  <aside class="login-art" aria-hidden="true">
    <div class="login-glow"></div>
    <div class="login-grid"></div>
    <div class="login-art-inner">
      <div class="login-mark"><img src="<?= h($brandLogo) ?>" alt=""></div>
      <p class="login-kicker">BARANG · برنگ</p>
      <h2>مدیریت محتوا و سامانه<br>وب‌سایت برنگ</h2>
      <p class="login-lead">از این‌جا محتوای صفحه اصلی، صفحات، دانشنامه، فرم‌ها و رسانه‌ها را ویرایش کنید و در سه زبان منتشر کنید.</p>
      <ul class="login-feats">
        <li><span>فارسی</span><span>English</span><span>Español</span></li>
        <li>ویرایشگر حرفه‌ای متن</li>
        <li>رسانه‌ها، فرم‌ها و آمار بازدید</li>
      </ul>
    </div>
    <div class="login-tiles">
      <span class="tile t1"><?= admin_icon('book-open', 22) ?></span>
      <span class="tile t2"><?= admin_icon('collage', 22) ?></span>
      <span class="tile t3"><?= admin_icon('film', 22) ?></span>
      <span class="tile t4"><?= admin_icon('grid', 22) ?></span>
    </div>
  </aside>
  <?php endif; ?>
  <main class="login-card">
    <div class="login-card-head">
      <img class="login-logo-sm" src="<?= h($brandLogo) ?>" alt="BARANG">
      <h1><?= e($headline) ?></h1>
      <p class="sub"><?= e($sub) ?></p>
    </div>
<?php
}

/** Closing of the sign-in pages, with the show/hide-password behaviour (eye button at the far end of the LTR field). */
function admin_auth_close(): void
{
    ?>
  </main>
</div>
<script>
(function () {
  var EYE = '<?= admin_icon('eye', 20) ?>', EYE_OFF = '<?= admin_icon('eye-off', 20) ?>';
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.pw-toggle');
    if (!t) { return; }
    var inp = t.parentElement.querySelector('input');
    var show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    t.innerHTML = show ? EYE_OFF : EYE;
    t.setAttribute('aria-label', show ? 'پنهان کردن رمز' : 'نمایش رمز');
    t.setAttribute('title', show ? 'پنهان کردن رمز' : 'نمایش رمز');
    t.setAttribute('aria-pressed', show ? 'true' : 'false');
    inp.focus();
    try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (err) { }
  });
})();
</script>
</body>
</html>
<?php
}

/**
 * Sidebar structure; items the current user may not see are dropped in the layout.
 * 'children' => [[admin path, label], …] renders a collapsible sub-menu under the item.
 * 'module' => [admin path, label] marks an item whose link is the texts page of a home section; the button named here leads to the module's own data page.
 */
function admin_nav(): array
{
    return [
        ['key' => 'dashboard', 'label' => 'داشبورد', 'url' => admin_url(), 'icon' => 'home', 'perm' => 'dashboard.view'],
        ['header' => 'ساختار و ظاهر سایت'],
        ['key' => 'settings', 'label' => 'تنظیمات عمومی سایت', 'url' => admin_url('settings/site'), 'icon' => 'settings', 'perm' => 'settings.view'],
        ['key' => 'sections', 'label' => 'فصل‌ها و ترتیب بخش‌ها', 'url' => admin_url('settings/chapters'), 'icon' => 'layers', 'perm' => 'sections.view', 'module' => ['sections', 'ترتیب و نمایش فصل‌ها']],
        ['key' => 'header', 'label' => 'هدر و لوگو', 'url' => admin_url('settings/header'), 'icon' => 'header', 'perm' => 'header.view'],
        ['key' => 'menu', 'label' => 'منوها', 'url' => admin_url('menus'), 'icon' => 'list', 'perm' => 'menu.view'],
        ['key' => 'footer', 'label' => 'فوتر', 'url' => admin_url('settings/footer'), 'icon' => 'footer', 'perm' => 'footer.view'],
        ['header' => 'صفحه اصلی'],
        ['key' => 'hero', 'label' => 'هیرو و کلاژ', 'url' => admin_url('settings/hero'), 'icon' => 'collage', 'perm' => 'hero.view', 'module' => ['hero', 'دنیاها، صحنه‌ها و قطعه‌ها']],
        ['key' => 'story', 'label' => 'داستان ما', 'url' => admin_url('settings/story'), 'icon' => 'book-open', 'perm' => 'story.view', 'module' => ['story', 'صحنه‌ها و مقادیر']],
        ['key' => 'film', 'label' => 'فیلم برند', 'url' => admin_url('settings/film'), 'icon' => 'film', 'perm' => 'film.view'],
        ['key' => 'process', 'label' => 'معماری تولید', 'url' => admin_url('settings/system'), 'icon' => 'workflow', 'perm' => 'process.view', 'module' => ['process', 'مراحل تولید']],
        ['key' => 'services', 'label' => 'خدمات و قابلیت‌ها', 'url' => admin_url('settings/services'), 'icon' => 'grid', 'perm' => 'services.view', 'module' => ['services', 'کارت‌های خدمات']],
        ['key' => 'knowledge', 'label' => 'دانشنامه و مجله', 'url' => admin_url('knowledge'), 'icon' => 'book', 'perm' => 'knowledge.view'],
        ['key' => 'knowledge-texts', 'label' => 'متن‌های بخش دانشنامه', 'url' => admin_url('settings/knowledge'), 'icon' => 'type', 'perm' => 'knowledge.view'],
        ['key' => 'partnership', 'label' => 'همکاری و تماس', 'url' => admin_url('partnership'), 'icon' => 'link', 'perm' => 'partnership.view',
            'children' => [['settings/partnership', 'متن‌های بخش'], ['settings/contact', 'تماس با ما'], ['settings/guide', 'یادداشت انتقال']]],
        ['header' => 'محتوا و پیام‌ها'],
        ['key' => 'pages', 'label' => 'صفحات', 'url' => admin_url('pages'), 'icon' => 'file', 'perm' => 'page.view'],
        ['key' => 'forms', 'label' => 'فرم‌ها', 'url' => admin_url('forms'), 'icon' => 'edit', 'perm' => 'form.view'],
        ['key' => 'submissions', 'label' => 'پیام‌های دریافتی', 'url' => admin_url('submissions'), 'icon' => 'inbox', 'perm' => 'submission.view'],
        ['key' => 'media', 'label' => 'رسانه‌ها', 'url' => admin_url('media'), 'icon' => 'folder', 'perm' => 'media.view'],
        ['key' => 'translations', 'label' => 'ترجمه‌های سایت', 'url' => admin_url('translations'), 'icon' => 'globe', 'perm' => 'translation.view'],
        ['header' => 'کاربران و سامانه'],
        ['key' => 'users', 'label' => 'کاربران', 'url' => admin_url('users'), 'icon' => 'users', 'perm' => 'user.view'],
        ['key' => 'roles', 'label' => 'نقش‌ها و دسترسی‌ها', 'url' => admin_url('roles'), 'icon' => 'shield', 'perm' => 'role.view'],
        ['key' => 'audit', 'label' => 'گزارش فعالیت‌ها', 'url' => admin_url('audit'), 'icon' => 'activity', 'perm' => 'audit.view'],
        ['key' => 'visits', 'label' => 'آمار بازدید', 'url' => admin_url('visits'), 'icon' => 'chart', 'perm' => 'stats.view'],
        ['key' => 'redirects', 'label' => 'ریدایرکت‌ها', 'url' => admin_url('redirects'), 'icon' => 'repeat', 'perm' => 'redirect.view'],
        ['key' => 'system', 'label' => 'نگهداشت سامانه', 'url' => admin_url('system'), 'icon' => 'tool', 'perm' => 'system.view'],
        ['key' => 'update', 'label' => 'بروزرسانی سیستم', 'url' => admin_url('update'), 'icon' => 'refresh', 'perm' => 'update.view'],
    ];
}

/* ------------------------------------------------------------------ forms */

function admin_form_open(string $action, array $attrs = []): string
{
    $a = '';
    foreach ($attrs as $k => $v) {
        $a .= ' ' . h($k) . '="' . h($v) . '"';
    }
    return '<form method="post" action="' . h($action) . '" enctype="multipart/form-data"' . $a . '>' . Csrf::field();
}

function admin_old(string $key, mixed $default = ''): mixed
{
    $old = $GLOBALS['admin_old'] ?? [];
    return array_key_exists($key, $old) ? $old[$key] : $default;
}

/** Value posted for a field name ("a[0][b]" walks the nested arrays) in the old input, or null when it was not posted. */
function admin_old_posted(string $name): mixed
{
    $cur = $GLOBALS['admin_old'] ?? [];
    foreach (preg_split('/\]\[|\[|\]/', $name, -1, PREG_SPLIT_NO_EMPTY) as $k) {
        if (!is_array($cur) || !array_key_exists($k, $cur)) {
            return null;
        }
        $cur = $cur[$k];
    }
    return $cur;
}

/** Name of the hidden companion of a checkbox (see admin_field): "a[0][b]" → "_check[a][0][b]". */
function admin_check_name(string $name): string
{
    return '_check[' . implode('][', preg_split('/\]\[|\[|\]/', $name, -1, PREG_SPLIT_NO_EMPTY)) . ']';
}

function admin_errors(): array
{
    return (array) ($GLOBALS['admin_errors'] ?? []);
}

/** One named input (no label). */
function admin_input(string $type, string $name, mixed $value, array $opt = []): string
{
    $attrs = '';
    foreach (['id', 'placeholder', 'maxlength', 'step', 'min', 'max', 'autocomplete', 'accept'] as $k) {
        if (isset($opt[$k])) {
            $attrs .= ' ' . $k . '="' . h((string) $opt[$k]) . '"';
        }
    }
    if (!empty($opt['required'])) {
        // the browser cannot report a rich-text field: its textarea is hidden behind the editor, so admin.js checks it when the form is sent
        $attrs .= ($type === 'html' || ($type === 'textarea' && empty($opt['plain']))) ? ' data-required="1"' : ' required';
    }
    if (!empty($opt['readonly'])) {
        $attrs .= ' readonly';
    }
    if (!empty($opt['attrs'])) {
        $attrs .= ' ' . $opt['attrs'];
    }
    // Inputs that live outside the <form> element can be bound to it: ['form' => 'my-form']
    $form = !empty($opt['form']) ? ' form="' . h((string) $opt['form']) . '"' : '';
    $attrs .= $form;
    $dir = $opt['dir'] ?? (in_array($type, ['url', 'email', 'tel', 'password', 'color', 'number', 'datetime-local', 'date', 'time'], true) ? 'ltr' : 'auto');
    $attrs .= ' dir="' . $dir . '"';
    $cls = $opt['class'] ?? '';
    $v = is_scalar($value) ? (string) $value : '';
    $types = ['text', 'email', 'url', 'tel', 'password', 'number', 'color', 'datetime-local', 'date', 'time', 'hidden', 'search'];
    if (in_array($type, $types, true)) {
        $inputType = $type === 'datetime-local' ? 'text' : $type;
        $html = '<input type="' . $inputType . '" name="' . h($name) . '" value="' . h($v) . '" class="input ' . $cls . '"' . $attrs . '>';
        if ($inputType === 'password') {
            $html = '<div class="pw-wrap">' . $html . '<button type="button" class="pw-toggle" aria-label="نمایش رمز" title="نمایش رمز" aria-pressed="false">' . admin_icon('eye', 18) . '</button></div>';
        }
        return $html;
    }
    if ($type === 'textarea' || $type === 'html') {
        // Rich-text editor (TinyMCE, initialised by admin.js): "full" for page-like content, "light" (inline formatting) for
        // multi-line texts, none for ['plain' => true] fields. Without JavaScript the plain textarea remains usable.
        $mode = $type === 'html' ? 'full' : (empty($opt['plain']) ? 'light' : '');
        $rows = (int) ($opt['rows'] ?? ($type === 'html' ? 6 : 3));
        $ta = '<textarea name="' . h($name) . '" class="input" rows="' . $rows . '"' . $attrs . ($mode !== '' ? ' data-editor="' . $mode . '" data-dir="' . $dir . '"' : '')
            . (!empty($opt['readonly']) ? ' data-readonly="1" readonly' : '') . '>' . h($v) . '</textarea>';
        return '<div class="editor' . ($mode !== '' ? ' editor-' . $mode : ' editor-plain') . '">' . $ta . '</div>';
    }
    if ($type === 'select') {
        // Native select text is hidden (color: transparent) and drawn by .sel-text so every browser renders the RTL label identically.
        $selected = (string) ($opt['placeholder'] ?? '');
        $html = '<span class="sel"><select name="' . h($name) . '" class="input ' . $cls . '"' . $attrs . (!empty($opt['readonly']) ? ' disabled' : '') . '>';
        if (!empty($opt['placeholder'])) {
            $html .= '<option value="">' . h($opt['placeholder']) . '</option>';
        }
        $first = true;
        foreach ((array) ($opt['options'] ?? []) as $ov => $ol) {
            $isSel = (string) $ov === $v;
            // no option matches the value and no placeholder: the browser shows the first option, so the overlay shows it too
            if ($first && $selected === '' && !$isSel) {
                $selected = (string) $ol;
            }
            $first = false;
            $html .= '<option value="' . h((string) $ov) . '"' . ($isSel ? ' selected' : '') . '>' . h((string) $ol) . '</option>';
            if ($isSel) {
                $selected = (string) $ol;
            }
        }
        return $html . '</select><span class="sel-text" aria-hidden="true">' . h($selected) . '</span></span>';
    }
    if ($type === 'checkbox') {
        return '<input type="hidden" name="' . h(admin_check_name($name)) . '" value="0"' . $form . '>' . admin_check_box($name, $v === '1' || $v === 1 || $v === true, $attrs);
    }
    if (in_array($type, ['image', 'video', 'file'], true)) {
        $accept = \App\Core\Upload::accept([$type]);
        $id = isset($opt['id']) ? ' id="' . h((string) $opt['id']) . '"' : '';
        $html = '<div class="media-field"><input type="text"' . $id . ' name="' . h($name) . '" value="' . h($v) . '" class="input" dir="ltr" placeholder="/media/…"' . $form . ' data-media-input' . (empty($opt['readonly']) ? '' : ' readonly') . '>' .
            (Auth::can('media.view') && empty($opt['readonly']) ? '<button type="button" class="btn btn-light" data-picker data-type="' . $type . '">' . admin_icon('folder') . ' رسانه‌ها</button>' : '') .
            (Auth::can('media.edit') && empty($opt['readonly']) ? '<label class="btn btn-light" data-upload>' . admin_icon('upload') . ' آپلود<input type="file" accept="' . $accept . '" data-upload-file class="file-hidden"></label>' : '') .
            '</div><div class="media-preview" data-media-preview>' . admin_media_preview($v, $type) . '</div>';
        return $html;
    }
    return '<input type="text" name="' . h($name) . '" value="' . h($v) . '" class="input"' . $attrs . '>';
}

/**
 * A check box. An unticked box posts nothing, which cannot be told from "no form was submitted"; the hidden companion
 * admin_check_box() emits next to it (name _check[…]) says the box was on the submitted form, so after a failed save
 * the page re-fills it as the user left it instead of falling back to the stored value.
 */
function admin_check_box(string $name, bool $stored, string $attrs = '', string $id = ''): string
{
    $posted = admin_old_posted(admin_check_name($name));
    $checked = $posted !== null ? (bool) admin_old_posted($name) : $stored;
    return '<input type="checkbox"' . ($id !== '' ? ' id="' . h($id) . '"' : '') . ' name="' . h($name) . '" value="1"' . ($checked ? ' checked' : '') . $attrs . '>';
}

function admin_media_preview(string $path, string $type = 'image'): string
{
    if ($path === '') {
        return '';
    }
    $url = media_url($path);
    if ($type === 'video' || preg_match('#\.(mp4|webm|mov|m4v)(\?|$)#i', $path)) {
        return '<video src="' . h($url) . '" controls muted preload="metadata" loading="lazy"></video>';
    }
    if ($type === 'file' || preg_match('#\.(pdf|docx?|xlsx?|pptx?|zip|rar)$#i', $path)) {
        return '<a href="' . h($url) . '" target="_blank" rel="noopener">' . admin_icon('file') . ' ' . h(basename((string) parse_url($path, PHP_URL_PATH))) . '</a>';
    }
    return '<img src="' . h($url) . '" alt="" loading="lazy">';
}

/**
 * A labelled field.
 *   ['name' => 'title', 'label' => 'عنوان', 'type' => 'text|textarea|html|select|checkbox|image|video|url|…', 'value' => …,
 *    'bi' => true (three inputs name[fa] / name[en] / name[es]); 'tri' => true (three inputs name_fa / name_en / name_es);
 *    'options' => [v => label], 'hint' => '…', 'required' => true, 'required_en' => true, 'rows' => 4, 'plain' => true (textarea without editor),
 *    'dir' => 'ltr|rtl|auto', 'placeholder' => '…', 'class' => 'half', 'dir_en' => 'ltr', 'dir_es' => 'ltr']
 */
function admin_field(array $f): string
{
    static $seq = 0;
    $name = (string) ($f['name'] ?? '');
    $label = (string) ($f['label'] ?? '');
    $type = (string) ($f['type'] ?? 'text');
    $bi = !empty($f['bi']);
    $tri = !empty($f['tri']);
    $value = $f['value'] ?? '';
    $id = (string) (isset($f['id']) && $f['id'] !== '' ? $f['id'] : 'f_' . preg_replace('/[^A-Za-z0-9]/', '', $name) . '_' . (++$seq));
    $req = !empty($f['required']);
    $opt = $f;
    $opt['id'] = $id;
    if ($req) {
        $opt['required'] = true;
    }
    $opt['class'] = $opt['class'] ?? '';
    $cls = 'field' . (!empty($f['half']) ? ' field-half' : '') . (!empty($f['third']) ? ' field-third' : '') . (!empty($f['two']) ? ' field-two' : '') . ($type === 'checkbox' ? ' field-check' : '');
    $hint = !empty($f['hint']) ? '<p class="hint">' . $f['hint'] . '</p>' : '';
    // trilingual fields are validated per language ("title_fa", "title[fa]"): every message goes into its own language tab
    $langErrors = [];
    if ($tri || $bi) {
        foreach (\App\Core\Lang::ALL as $l) {
            $k = $tri ? $name . '_' . $l : $name . '[' . $l . ']';
            if (isset($GLOBALS['admin_errors'][$k])) {
                $langErrors[$l] = (string) $GLOBALS['admin_errors'][$k];
            }
        }
    }
    $error = $langErrors ? reset($langErrors) : ($GLOBALS['admin_errors'][$name] ?? null);
    $errId = $id . '_err';
    $errorHtml = $error && !$langErrors ? '<p class="field-error" id="' . $errId . '">' . admin_icon('alert', 14) . ' ' . h((string) $error) . '</p>' : '';
    // the control itself says that it is invalid and points at its message (screen readers; admin.js focuses the first one)
    $invalid = ' aria-invalid="true" aria-describedby="' . $errId . '"';
    if ($error && !$langErrors) {
        $opt['attrs'] = trim(($opt['attrs'] ?? '') . $invalid);
    }

    if ($type === 'checkbox') {
        $formAttr = !empty($f['form']) ? ' form="' . h((string) $f['form']) . '"' : '';
        return '<div class="' . $cls . '"><input type="hidden" name="' . h(admin_check_name($name)) . '" value="0"' . $formAttr . (!empty($f['readonly']) ? ' disabled' : '') . '><label for="' . $id . '">'
            . admin_check_box($name, $value == '1' || $value === true, $formAttr . (!empty($f['readonly']) ? ' disabled' : '') . ($error ? $invalid : ''), $id) . ' <span>' . $label . '</span></label>' . $hint . $errorHtml . '</div>';
    }
    if ($type === 'hidden') {
        return admin_input('hidden', $name, $value, $opt);
    }
    $out = '<div class="' . $cls . '">';
    if ($label !== '') {
        // a trilingual control has no input with the base id: the label belongs to its Persian input
        $out .= '<div class="field-label"><label for="' . ($tri || $bi ? $id . '_fa' : $id) . '">' . $label . ($req ? ' <span class="req">*</span>' : '') . '</label>' . (!empty($f['badge']) ? '<span class="badge badge-light">' . h((string) $f['badge']) . '</span>' : '') . '</div>';
    }
    if ($tri || $bi) {
        $inputs = [];
        foreach (['fa' => 'rtl', 'en' => 'ltr', 'es' => 'ltr'] as $l => $dir) {
            $o = $opt;
            $o['id'] = $id . '_' . $l;
            if ($tri) {
                // flat names "<name>_fa|en|es"; a failed submission re-fills them through admin_old()
                $o['dir'] = $f['dir_' . $l] ?? $dir;
                $v = admin_old($name . '_' . $l, is_array($value) ? (string) ($value[$l] ?? '') : '');
                $inputName = $name . '_' . $l;
            } else {
                $o['dir'] = $f['dir_' . $l] ?? ($l === 'fa' ? ($f['dir'] ?? 'rtl') : $dir);
                $v = is_array($value) ? (string) ($value[$l] ?? '') : ($l === 'fa' ? (string) $value : '');
                $inputName = $name . '[' . $l . ']';
            }
            if ($l !== 'fa') {
                // required only where the field says so for this language ('required_en', 'required_es')
                unset($o['required']);
                if (!empty($f['required_' . $l])) {
                    $o['required'] = true;
                }
            }
            if (isset($langErrors[$l])) {
                $o['attrs'] = trim(($o['attrs'] ?? '') . ' aria-invalid="true" aria-describedby="' . $id . '_' . $l . '_err"');
            }
            $inputs[$l] = admin_input($type, $inputName, $v, $o);
        }
        $out .= admin_lang_tabs($id, $label !== '' ? strip_tags($label) : $name, $inputs, $langErrors, ['fa' => $req, 'en' => !empty($f['required_en']), 'es' => !empty($f['required_es'])]);
    } else {
        $out .= admin_input($type, $name, $value, $opt);
    }
    return $out . $hint . $errorHtml . '</div>';
}

/**
 * Three languages as tabs (Persian, English, Spanish), for a text that exists in all three.
 *   $id prefixes the ids of the tabs and panels; $label names the tab list;
 *   $inputs = ['fa' => html of the control, 'en' => …, 'es' => …]; $errors = ['en' => message]; $required = ['en' => true] marks the tab.
 * The tab of the first language with an error is the open one. admin.js opens the others and starts their editors.
 */
function admin_lang_tabs(string $id, string $label, array $inputs, array $errors = [], array $required = []): string
{
    $names = ['fa' => 'فارسی', 'en' => 'English', 'es' => 'Español'];
    $active = $errors ? (string) array_key_first($errors) : 'fa';
    $tabs = '';
    $panels = '';
    foreach ($names as $l => $title) {
        $on = $l === $active;
        $err = $errors[$l] ?? null;
        $tabs .= '<button type="button" class="lang-tab lang-tab-' . $l . ($on ? ' is-active' : '') . '" role="tab" id="' . $id . '_tab_' . $l . '" aria-selected="' . ($on ? 'true' : 'false') . '" aria-controls="' . $id . '_panel_' . $l . '" tabindex="' . ($on ? '0' : '-1') . '" data-lang-tab="' . $l . '">'
            . '<span class="lang-dot" aria-hidden="true"></span>' . $title . (!empty($required[$l]) ? '<span class="req" title="الزامی">*</span>' : '') . ($err !== null ? '<span class="lang-err" title="این زبان خطا دارد" aria-label="خطا">!</span>' : '') . '</button>';
        $panels .= '<div class="lang-panel lang-panel-' . $l . ($on ? ' is-active' : '') . '" role="tabpanel" id="' . $id . '_panel_' . $l . '" aria-labelledby="' . $id . '_tab_' . $l . '" data-lang-panel="' . $l . '">' . ($inputs[$l] ?? '')
            . ($err !== null ? '<p class="field-error" id="' . $id . '_' . $l . '_err">' . admin_icon('alert', 14) . ' ' . h($err) . '</p>' : '') . '</div>';
    }
    return '<div class="lang-tabs" data-lang-tabs><div class="lang-tabbar" role="tablist" aria-label="' . h($label . ' — زبان') . '">' . $tabs . '</div>' . $panels . '</div>';
}

/** Buttons that trigger the media picker / direct upload inside a custom field layout; $target = CSS selector of the input they fill. */
function admin_media_buttons(string $target = ''): string
{
    $t = $target !== '' ? h($target) : '';
    return (Auth::can('media.view') ? '<button type="button" class="btn btn-light" data-picker' . ($t !== '' ? ' data-picker-target="' . $t . '"' : '') . '>' . admin_icon('folder') . ' رسانه‌ها</button>' : '') .
        (Auth::can('media.edit') ? '<label class="btn btn-light" data-upload>' . admin_icon('upload') . ' آپلود<input type="file" accept="' . \App\Core\Upload::accept(['image', 'video']) . '" data-upload-file class="file-hidden"' . ($t !== '' ? ' data-upload-target="' . $t . '"' : '') . '></label>' : '');
}

/* ------------------------------------------------------------------ listing helpers */

function admin_pager(int $total, int $perPage, int $page, string $base, array $query = []): string
{
    $pages = max(1, (int) ceil($total / $perPage));
    if ($pages <= 1) {
        return '';
    }
    $qs = static function (int $p) use ($base, $query): string {
        $q = array_merge($query, ['page' => $p]);
        return $base . '?' . http_build_query($q);
    };
    $html = '<nav class="pager" aria-label="صفحه‌بندی"><span class="pager-info">صفحه ' . fa_num($page) . ' از ' . fa_num($pages) . ' (' . fa_num($total) . ' مورد)</span><div class="pager-links">';
    $html .= $page > 1 ? '<a class="btn btn-light btn-sm" href="' . h($qs($page - 1)) . '">' . admin_icon('chevron-right') . ' قبلی</a>' : '<span class="btn btn-light btn-sm" aria-disabled="true">' . admin_icon('chevron-right') . ' قبلی</span>';
    $start = max(1, min($page - 2, $pages - 4));
    for ($i = $start; $i <= min($pages, $start + 4); $i++) {
        $html .= $i === $page ? '<span class="pager-current">' . fa_num($i) . '</span>' : '<a href="' . h($qs($i)) . '">' . fa_num($i) . '</a>';
    }
    $html .= $page < $pages ? '<a class="btn btn-light btn-sm" href="' . h($qs($page + 1)) . '">بعدی ' . admin_icon('chevron-left') . '</a>' : '<span class="btn btn-light btn-sm" aria-disabled="true">بعدی ' . admin_icon('chevron-left') . '</span>';
    return $html . '</div></nav>';
}

function admin_badge(string $text, string $kind = 'light'): string
{
    $kind = $kind === 'danger' ? 'error' : $kind; // both names exist in the style sheet; "error" is the one the other badges use
    return '<span class="badge badge-' . h($kind) . '">' . h($text) . '</span>';
}

function admin_thumb(string $path, string $class = 'thumb'): string
{
    if ($path === '') {
        return '<span class="' . $class . ' thumb-empty"></span>';
    }
    if (preg_match('#\.(mp4|webm|mov|m4v)(\?|$)#i', $path)) {
        return '<span class="' . $class . ' thumb-file">' . admin_icon('film') . '</span>';
    }
    return '<img class="' . $class . '" src="' . h(media_url($path)) . '" alt="" loading="lazy">';
}

/** Flash + validation summary shown above a form. */
function admin_alerts(): string
{
    $ok = $GLOBALS['admin_flash_ok'] ?? null;
    $error = $GLOBALS['admin_flash_error'] ?? null;
    $html = '';
    if ($ok) {
        $html .= '<div class="alert alert-ok" role="status">' . admin_icon('check') . '<div>' . h((string) $ok) . '</div></div>';
    }
    if ($error) {
        $html .= '<div class="alert alert-error" role="alert">' . admin_icon('alert') . '<div>' . h((string) $error) . '</div></div>';
    }
    $errors = admin_errors();
    if ($errors) {
        $list = array_values(array_unique($errors));
        // the rest is not dropped: each message also stands next to its own field
        $more = count($list) > 6 ? '<li class="muted">… و ' . fa_num(count($list) - 6) . ' خطای دیگر؛ هر کدام کنار فیلد خودش نوشته شده است.</li>' : '';
        $html .= '<div class="alert alert-error" role="alert">' . admin_icon('alert') . '<div><strong>لطفاً خطاهای زیر را برطرف کنید:</strong><ul>' .
            implode('', array_map(static fn ($m) => '<li>' . h((string) $m) . '</li>', array_slice($list, 0, 6))) . $more . '</ul></div></div>';
    }
    return $html;
}
