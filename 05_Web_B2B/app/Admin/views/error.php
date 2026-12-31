<?php /** Error page inside the panel. @var int $status @var string $message @var bool $csrf @var callable $can */ ?>
<div class="page-head">
  <div>
    <h1>خطای <?= fa_num($status) ?></h1>
    <p class="desc"><?= e($message ?: 'درخواست شما قابل انجام نیست.') ?></p>
  </div>
  <div class="actions">
    <a class="btn btn-primary" href="<?= admin_url() ?>"><?= admin_icon('home') ?> داشبورد</a>
  </div>
</div>
<div class="card">
  <div class="card-body">
    <?php if ($csrf): ?>
      <p>اعتبار اعتبارسنجی فرم (CSRF) به پایان رسیده است. صفحه را دوباره بارگذاری کنید و عملیات را تکرار کنید.</p>
    <?php elseif ($status === 403): ?>
      <p>حساب کاربری شما (<strong class="ltr mono"><?= e($user['username'] ?? '') ?></strong> با نقش «<?= e($user['role_name'] ?? '') ?>») به این بخش دسترسی ندارد. برای دریافت دسترسی با مدیر سامانه تماس بگیرید یا نقش خود را در بخش <a href="<?= admin_url('profile') ?>">پروفایل</a> بررسی کنید.</p>
    <?php elseif ($status === 404): ?>
      <p>صفحه یا مورد مورد نظر پیدا نشد. ممکن است حذف شده باشد یا نشانی اشتباه باشد.</p>
    <?php elseif ($status === 405): ?>
      <p>این آدرس روش درخواست مورد نظر را نمی‌پذیرد.</p>
    <?php else: ?>
      <p>درخواست انجام نشد.</p>
    <?php endif; ?>
    <p class="mt"><?php if ($status !== 403 && $status !== 405): ?><button type="button" class="btn btn-light" data-back><?= admin_icon('chevron-right', 14) ?> بازگشت به صفحه قبل</button><?php endif; ?></p>
  </div>
</div>
