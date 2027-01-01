<?php
/** Control-panel shell. @var string $content @var string $title @var string $nav @var array|null $user @var callable $can */
use App\Core\Database;

$logo = '/media/seed/brand/logo.webp';
try {
    $v = Database::value("SELECT value FROM settings WHERE `grp` = 'header' AND `name` = 'logo'");
    $v = $v ? json_decode((string) $v, true) : null;
    if (is_string($v) && $v !== '') {
        $logo = $v;
    }
} catch (\Throwable $e) {
}
$siteUrl = config('app.url') ?: ('http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
$newSubs = $can('submission.view') ? (int) Database::value("SELECT COUNT(*) FROM form_submissions WHERE status = 'new'") : 0;
$initial = mb_substr(trim((string) ($user['name'] ?? 'م')), 0, 1);
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="csrf-token" content="<?= h(\App\Core\Csrf::token()) ?>">
<title><?= e($title) ?> — کنترل پنل برنگ</title>
<script>document.documentElement.classList.add('js')</script>
<link rel="icon" href="/media/seed/brand/favicon-32.png">
<link rel="stylesheet" href="<?= admin_asset('admin.css') ?>">
</head>
<body>
<div class="app">
<aside class="sidebar" id="sidebar">
  <a class="brand" href="<?= admin_url() ?>">
    <img src="<?= h(media_url($logo)) ?>" alt="">
    <span><strong>کنترل پنل برنگ</strong><small>مدیریت محتوا و سامانه</small></span>
  </a>
  <nav class="nav" aria-label="منوی کنترل پنل">
    <?php
    $groups = [];
    $cur = -1;
    foreach (admin_nav() as $item) {
        if (isset($item['header'])) {
            $groups[] = ['title' => $item['header'], 'items' => []];
            $cur = count($groups) - 1;
            continue;
        }
        if (!$can($item['perm'])) {
            continue;
        }
        if ($cur < 0) {
            $groups[] = ['title' => '', 'items' => []];
            $cur = 0;
        }
        $groups[$cur]['items'][] = $item;
    }
    ?>
    <?php
    // current admin path ("/settings/hero") → highlights the open sub-menu entry
    $adminPath = rtrim((string) preg_replace('#^/ADMIN#i', '', (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH)), '/');
    // the titled groups work as an accordion: the group holding the current page is the open one, otherwise the first
    $activeGroup = -1;
    $openGroup = -1;
    foreach ($groups as $i => $g) {
        if ($g['title'] === '' || !$g['items']) {
            continue;
        }
        if ($openGroup < 0) {
            $openGroup = $i;
        }
        foreach ($g['items'] as $item) {
            if (admin_is_active($item['key'])) {
                $activeGroup = $openGroup = $i;
                break 2;
            }
        }
    }
    ?>
    <?php foreach ($groups as $i => $g): if (!$g['items']) { continue; } $titled = $g['title'] !== ''; $groupOpen = $titled && $i === $openGroup; ?>
      <?php if ($titled): ?>
      <div class="nav-group<?= $groupOpen ? ' open' : '' ?>" data-nav-group<?= $i === $activeGroup ? ' data-nav-group-active' : '' ?>>
        <button type="button" class="nav-head" data-nav-group-toggle aria-expanded="<?= $groupOpen ? 'true' : 'false' ?>" aria-controls="nav-group-<?= $i ?>"><span><?= e($g['title']) ?></span><?= admin_icon('chevron-down', 15) ?></button>
        <div class="nav-items" id="nav-group-<?= $i ?>" data-nav-group-items<?= $groupOpen ? '' : ' hidden' ?>>
      <?php endif; ?>
      <?php foreach ($g['items'] as $item):
        $subs = [];
        foreach ((array) ($item['children'] ?? []) as $child) {
            $group = substr((string) $child[0], (int) strrpos((string) $child[0], '/') + 1);
            $perm = \App\Admin\SettingsSchema::has($group) ? \App\Admin\SettingsSchema::get($group)['perm'] . '.view' : $item['perm'];
            if ($can($perm)) {
                $subs[] = $child;
            }
        }
        $active = admin_is_active($item['key']);
        $open = $active && (bool) $subs;
        ?>
        <?php if ($subs): ?>
        <div class="nav-item<?= $open ? ' open' : '' ?>" data-nav-item="<?= h($item['key']) ?>">
          <div class="nav-row">
            <a href="<?= h($item['url']) ?>"<?= $active ? ' class="active"' : '' ?>><?= admin_icon($item['icon']) ?><span><?= e($item['label']) ?></span></a>
            <button type="button" class="nav-toggle" data-nav-toggle aria-expanded="<?= $open ? 'true' : 'false' ?>" aria-label="زیرمنوی <?= e($item['label']) ?>"><?= admin_icon('chevron-down', 15) ?></button>
          </div>
          <div class="nav-sub" data-nav-sub<?= $open ? '' : ' hidden' ?>>
            <?php foreach ($subs as $child): $childPath = '/' . ltrim($child[0], '/'); ?>
            <a href="<?= admin_url($child[0]) ?>"<?= $adminPath === $childPath ? ' class="active"' : '' ?>><?= e($child[1]) ?></a>
            <?php endforeach; ?>
          </div>
        </div>
        <?php else: ?>
        <a href="<?= h($item['url']) ?>"<?= $active ? ' class="active"' : '' ?>><?= admin_icon($item['icon']) ?><span><?= e($item['label']) ?></span><?php if ($item['key'] === 'submissions' && $newSubs > 0): ?><span class="count"><?= fa_num($newSubs) ?></span><?php endif; ?></a>
        <?php endif; ?>
      <?php endforeach; ?>
      <?php if ($titled): ?>
        </div>
      </div>
      <?php endif; ?>
    <?php endforeach; ?>
  </nav>
</aside>
<div class="backdrop"></div>
<div class="main">
  <header class="topbar">
    <button class="burger" type="button" aria-label="منو" aria-expanded="false" aria-controls="sidebar"><?= admin_icon('menu') ?></button>
    <div class="crumb"><a href="<?= admin_url() ?>">کنترل پنل</a> <span>›</span> <strong aria-current="page"><?= e($title) ?></strong></div>
    <div class="actions">
      <a class="btn btn-light btn-sm" href="<?= h($siteUrl) ?>" target="_blank" rel="noopener"><?= admin_icon('external', 15) ?> <span class="hide-sm">مشاهده سایت</span></a>
      <div class="usermenu">
        <button type="button" aria-haspopup="true" aria-expanded="false" aria-controls="usermenu-dropdown"><span class="avatar"><?= $user && !empty($user['avatar']) ? '<img src="' . h(media_url($user['avatar'])) . '" alt="">' : e($initial) ?></span><span class="hide-sm"><?= e($user['name'] ?? '') ?><small class="muted" style="display:block;font-size:11px"><?= e($user['role_name'] ?? '') ?></small></span> <?= admin_icon('chevron-down', 14) ?></button>
        <div class="dropdown" id="usermenu-dropdown">
          <a href="<?= admin_url('profile') ?>"><?= admin_icon('user', 15) ?> پروفایل من</a>
          <hr>
          <form method="post" action="<?= admin_url('logout') ?>"><?= \App\Core\Csrf::field() ?><button type="submit" class="danger">خروج از حساب <?= admin_icon('logout', 15) ?></button></form>
        </div>
      </div>
    </div>
  </header>
  <main class="content">
    <?= $content ?>
  </main>
</div>
</div>
<?php if ($can('media.view')): ?>
<div class="modal" id="media-picker" role="dialog" aria-modal="true" aria-labelledby="media-picker-title">
  <div class="modal-bg"></div>
  <div class="modal-box">
    <div class="modal-head">
      <h3 id="media-picker-title" data-picker-title>انتخاب تصویر</h3>
      <div class="media-bar" style="margin:0">
        <input class="input" type="search" placeholder="جستجو در نام فایل…" aria-label="جستجو در رسانه‌ها" data-picker-q>
        <?php if ($can('media.edit')): ?><label class="btn btn-light btn-sm" style="margin:0"><?= admin_icon('upload', 15) ?> آپلود فایل جدید<input type="file" multiple accept="<?= h(\App\Core\Upload::accept()) ?>" data-picker-upload class="file-hidden"></label><?php endif; ?>
        <button type="button" class="btn btn-ghost btn-sm" data-picker-close aria-label="بستن"><?= admin_icon('x') ?></button>
      </div>
    </div>
    <div class="modal-body">
      <div class="media-grid" data-picker-grid></div>
      <div class="center mt" data-picker-pager></div>
    </div>
  </div>
</div>
<?php endif; ?>
<script src="<?= admin_asset('admin.js') ?>"></script>
</body>
</html>
