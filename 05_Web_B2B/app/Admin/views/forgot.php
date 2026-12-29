<?php /** "Forgot password" page (standalone). @var string|null $error @var string|null $ok @var string $login @var string|null $logo */
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>بازیابی رمز عبور — کنترل پنل</title>
<link rel="icon" href="/media/seed/brand/favicon-32.png">
<link rel="stylesheet" href="<?= admin_asset('admin.css') ?>">
</head>
<body class="login-page">
<div class="login-box">
  <div class="login-brand">
    <img src="<?= h(media_url($logo ?? '/media/seed/brand/logo.webp')) ?>" alt="BARANG">
    <div>
      <h1>بازیابی رمز عبور</h1>
      <p class="sub">نشانی ایمیل حساب کاربری خود را وارد کنید؛ لینک تنظیم رمز جدید برایتان ارسال می‌شود.</p>
    </div>
  </div>
  <?php if ($ok): ?>
    <div class="alert alert-ok"><?= admin_icon('check') ?><div><?= e($ok) ?></div></div>
    <p class="hint">ایمیل را در صندوق ورودی و پوشه هرزنامه بررسی کنید. لینک ۳۰ دقیقه معتبر است و فقط یک‌بار استفاده می‌شود.</p>
  <?php endif; ?>
  <?php if ($error): ?>
    <div class="alert alert-error"><?= admin_icon('alert') ?><div><?= e($error) ?></div></div>
  <?php endif; ?>
  <?php if (!$ok): ?>
  <form method="post" action="<?= admin_url('forgot') ?>">
    <?= \App\Core\Csrf::field() ?>
    <div class="field">
      <div class="field-label"><label for="login">نام کاربری یا ایمیل</label></div>
      <input class="input" type="text" id="login" name="login" value="<?= e($login) ?>" required autofocus autocomplete="username" dir="ltr">
    </div>
    <button class="btn btn-primary" type="submit"><?= admin_icon('mail') ?> ارسال لینک بازیابی</button>
  </form>
  <?php endif; ?>
  <p class="login-foot"><a href="<?= admin_url('login') ?>">بازگشت به ورود</a> · <a href="/">بازگشت به سایت</a></p>
</div>
</body>
</html>
