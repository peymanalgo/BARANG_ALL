<?php
/** @var array $menus */
$desc = ['main' => 'منوی اصلی هدر (دسکتاپ و موبایل)', 'footer' => 'پیوندهای ستون وسط فوتر'];
?>
<div class="page-head">
  <div>
    <h1>منوها</h1>
    <p class="desc">پیوندهای منوی اصلی و فوتر سایت. عنوان فارسی و انگلیسی، نشانی و باز شدن در پنجره جدید برای هر آیتم قابل تنظیم است.</p>
  </div>
</div>
<?= admin_alerts() ?>
<div class="grid grid-2">
  <?php foreach ($menus as $m): ?>
    <div class="card">
      <div class="card-head">
        <h2><?= e($m['name']) ?></h2>
        <?= admin_badge(fa_num((int) $m['n']) . ' آیتم', 'navy') ?>
      </div>
      <div class="card-body">
        <p class="muted small mb"><?= e($desc[$m['slug']] ?? 'منوی سفارشی') ?> <span class="mono badge badge-light"><?= e($m['slug']) ?></span></p>
        <a class="btn btn-primary" href="<?= admin_url('menus/' . $m['id']) ?>"><?= admin_icon('list', 16) ?> مدیریت آیتم‌ها</a>
      </div>
    </div>
  <?php endforeach; ?>
  <?php if (!$menus): ?><div class="empty">منویی تعریف نشده است.</div><?php endif; ?>
</div>
