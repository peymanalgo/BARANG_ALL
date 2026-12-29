<?php /** "Choose a new password" page (standalone). @var string|null $error @var string $token @var bool $valid @var string|null $logo */
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>تنظیم رمز عبور جدید — کنترل پنل</title>
<link rel="icon" href="/media/seed/brand/favicon-32.png">
<link rel="stylesheet" href="<?= admin_asset('admin.css') ?>">
</head>
<body class="login-page">
<div class="login-box">
  <div class="login-brand">
    <img src="<?= h(media_url($logo ?? '/media/seed/brand/logo.webp')) ?>" alt="BARANG">
    <div>
      <h1>رمز عبور جدید</h1>
      <p class="sub"><?= $valid ? 'رمز جدید را دو بار وارد کنید (حداقل ۸ کاراکتر).' : 'این لینک معتبر نیست یا منقضی شده است.' ?></p>
    </div>
  </div>
  <?php if ($error): ?>
    <div class="alert alert-error"><?= admin_icon('alert') ?><div><?= e($error) ?></div></div>
  <?php endif; ?>
  <?php if ($valid): ?>
  <form method="post" action="<?= admin_url('reset') ?>">
    <?= \App\Core\Csrf::field() ?>
    <input type="hidden" name="token" value="<?= e($token) ?>">
    <div class="field">
      <div class="field-label"><label for="password">رمز عبور جدید</label></div>
      <div class="pw-wrap">
        <input class="input" type="password" id="password" name="password" minlength="8" required autofocus autocomplete="new-password" dir="ltr">
        <button type="button" class="pw-toggle">نمایش</button>
      </div>
    </div>
    <div class="field">
      <div class="field-label"><label for="password_confirm">تکرار رمز عبور</label></div>
      <input class="input" type="password" id="password_confirm" name="password_confirm" minlength="8" required autocomplete="new-password" dir="ltr">
    </div>
    <button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره رمز جدید و ورود</button>
  </form>
  <?php endif; ?>
  <p class="login-foot"><a href="<?= admin_url('login') ?>">بازگشت به ورود</a> · <a href="<?= admin_url('forgot') ?>">درخواست لینک جدید</a></p>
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
