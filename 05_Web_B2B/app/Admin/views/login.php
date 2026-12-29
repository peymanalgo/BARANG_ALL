<?php
/** Login page (standalone). @var App\Core\Request $req @var string|null $error @var string $next @var string $username @var bool $installed @var string|null $logo */
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>ورود به کنترل پنل</title>
<link rel="icon" href="/media/seed/brand/favicon-32.png">
<link rel="stylesheet" href="<?= admin_asset('admin.css') ?>">
</head>
<body class="login-page">
<div class="login-box">
  <div class="login-brand">
    <img src="<?= h(media_url($logo ?? '/media/seed/brand/logo.webp')) ?>" alt="BARANG">
    <div>
      <h1>ورود به کنترل پنل</h1>
      <p class="sub">مدیریت محتوا، منوها، رسانه‌ها و کاربران سایت برنگ</p>
    </div>
  </div>
  <?php if ($installed): ?>
    <div class="alert alert-ok"><?= admin_icon('check') ?><div>نصب با موفقیت انجام شد. اکنون با حساب مدیر وارد شوید.</div></div>
  <?php endif; ?>
  <?php if ($error): ?>
    <div class="alert alert-error"><?= admin_icon('alert') ?><div><?= e($error) ?></div></div>
  <?php endif; ?>
  <form method="post" action="<?= admin_url('login') ?>">
    <?= \App\Core\Csrf::field() ?>
    <input type="hidden" name="next" value="<?= e($next) ?>">
    <div class="field">
      <div class="field-label"><label for="username">نام کاربری یا ایمیل</label></div>
      <input class="input" type="text" id="username" name="username" value="<?= e($username) ?>" required autofocus autocomplete="username" dir="ltr">
    </div>
    <div class="field">
      <div class="field-label"><label for="password">رمز عبور</label></div>
      <div class="pw-wrap">
        <input class="input" type="password" id="password" name="password" required autocomplete="current-password" dir="ltr">
        <button type="button" class="pw-toggle">نمایش</button>
      </div>
    </div>
    <button class="btn btn-primary" type="submit"><?= admin_icon('lock') ?> ورود به کنترل پنل</button>
    <p class="login-foot" style="margin-top:14px"><a href="<?= admin_url('forgot') ?>">رمز عبور را فراموش کرده‌اید؟</a></p>
  </form>
  <p class="login-foot"><a href="/">بازگشت به سایت</a></p>
</div>
<script>
document.addEventListener('click', function (e) {
  var t = e.target.closest('.pw-toggle');
  if (!t) { return; }
  var inp = t.parentElement.querySelector('input');
  inp.type = inp.type === 'password' ? 'text' : 'password';
  t.textContent = inp.type === 'password' ? 'نمایش' : 'پنهان';
});
</script>
</body>
</html>
