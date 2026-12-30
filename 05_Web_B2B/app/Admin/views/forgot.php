<?php /** "Forgot password" page (standalone). @var string|null $error @var string|null $ok @var string $login @var string|null $logo */
admin_auth_open('بازیابی رمز عبور', 'بازیابی رمز عبور', 'نشانی ایمیل حساب کاربری خود را وارد کنید؛ لینک تنظیم رمز جدید برایتان ارسال می‌شود.', $logo ?? null, true);
?>
  <?php if ($ok): ?>
    <div class="alert alert-ok"><?= admin_icon('check') ?><div><?= e($ok) ?></div></div>
    <p class="hint">ایمیل را در صندوق ورودی و پوشه هرزنامه بررسی کنید. لینک ۳۰ دقیقه معتبر است و فقط یک‌بار استفاده می‌شود.</p>
  <?php endif; ?>
  <?php if ($error): ?>
    <div class="alert alert-error" role="alert"><?= admin_icon('alert') ?><div><?= e($error) ?></div></div>
  <?php endif; ?>
  <?php if (!$ok): ?>
  <form method="post" action="<?= admin_url('forgot') ?>" class="login-form">
    <?= \App\Core\Csrf::field() ?>
    <div class="field">
      <div class="field-label"><label for="login">نام کاربری یا ایمیل</label></div>
      <div class="in-wrap">
        <span class="in-ic"><?= admin_icon('mail', 18) ?></span>
        <input class="input input-lg" type="text" id="login" name="login" value="<?= e($login) ?>" required autofocus autocomplete="username" dir="ltr" placeholder="name@example.com">
      </div>
    </div>
    <button class="btn btn-primary btn-lg" type="submit"><?= admin_icon('mail', 18) ?> ارسال لینک بازیابی</button>
  </form>
  <?php endif; ?>
  <p class="login-foot"><a href="<?= admin_url('login') ?>">بازگشت به ورود</a><span>·</span><a href="/">بازگشت به سایت</a></p>
<?php admin_auth_close(); ?>
