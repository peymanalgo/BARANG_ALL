<?php /** "Choose a new password" page (standalone). @var string|null $error @var string $token @var bool $valid @var string|null $logo */
admin_auth_open('تنظیم رمز عبور جدید', 'رمز عبور جدید', $valid ? 'رمز جدید را دو بار وارد کنید (حداقل ۸ کاراکتر).' : 'این لینک معتبر نیست یا منقضی شده است.', $logo ?? null, true);
?>
  <?php if ($error): ?>
    <div class="alert alert-error" role="alert"><?= admin_icon('alert') ?><div><?= e($error) ?></div></div>
  <?php endif; ?>
  <?php if ($valid): ?>
  <form method="post" action="<?= admin_url('reset') ?>" class="login-form">
    <?= \App\Core\Csrf::field() ?>
    <input type="hidden" name="token" value="<?= e($token) ?>">
    <div class="field">
      <div class="field-label"><label for="password">رمز عبور جدید</label></div>
      <div class="in-wrap pw-wrap">
        <span class="in-ic"><?= admin_icon('lock', 18) ?></span>
        <input class="input input-lg" type="password" id="password" name="password" minlength="8" required autofocus autocomplete="new-password" dir="ltr" placeholder="••••••••">
        <button type="button" class="pw-toggle" aria-label="نمایش رمز" title="نمایش رمز" aria-pressed="false"><?= admin_icon('eye', 20) ?></button>
      </div>
    </div>
    <div class="field">
      <div class="field-label"><label for="password_confirm">تکرار رمز عبور</label></div>
      <div class="in-wrap pw-wrap">
        <span class="in-ic"><?= admin_icon('lock', 18) ?></span>
        <input class="input input-lg" type="password" id="password_confirm" name="password_confirm" minlength="8" required autocomplete="new-password" dir="ltr" placeholder="••••••••">
        <button type="button" class="pw-toggle" aria-label="نمایش رمز" title="نمایش رمز" aria-pressed="false"><?= admin_icon('eye', 20) ?></button>
      </div>
    </div>
    <button class="btn btn-primary btn-lg" type="submit"><?= admin_icon('check', 18) ?> ذخیره رمز جدید و ورود</button>
  </form>
  <?php endif; ?>
  <p class="login-foot"><a href="<?= admin_url('login') ?>">بازگشت به ورود</a><span>·</span><a href="<?= admin_url('forgot') ?>">درخواست لینک جدید</a></p>
<?php admin_auth_close(); ?>
