<?php
/** Login page (standalone). @var App\Core\Request $req @var string|null $error @var string $next @var string $username @var bool $installed @var string|null $logo */
admin_auth_open('ورود به کنترل پنل', 'ورود به کنترل پنل', 'نام کاربری و رمز عبور خود را وارد کنید', $logo ?? null);
?>
    <?php if ($installed): ?>
      <div class="alert alert-ok"><?= admin_icon('check') ?><div>نصب با موفقیت انجام شد. اکنون با حساب مدیر وارد شوید.</div></div>
    <?php endif; ?>
    <?php if ($error): ?>
      <div class="alert alert-error" role="alert"><?= admin_icon('alert') ?><div><?= e($error) ?></div></div>
    <?php endif; ?>
    <form method="post" action="<?= admin_url('login') ?>" class="login-form">
      <?= \App\Core\Csrf::field() ?>
      <input type="hidden" name="next" value="<?= e($next) ?>">
      <div class="field">
        <div class="field-label"><label for="username">نام کاربری یا ایمیل</label></div>
        <div class="in-wrap">
          <span class="in-ic"><?= admin_icon('user', 18) ?></span>
          <input class="input input-lg" type="text" id="username" name="username" value="<?= e($username) ?>" required autofocus autocomplete="username" dir="ltr" placeholder="admin">
        </div>
      </div>
      <div class="field">
        <div class="field-label"><label for="password">رمز عبور</label><a class="forgot" href="<?= admin_url('forgot') ?>">رمز را فراموش کرده‌اید؟</a></div>
        <div class="in-wrap pw-wrap">
          <span class="in-ic"><?= admin_icon('lock', 18) ?></span>
          <input class="input input-lg" type="password" id="password" name="password" required autocomplete="current-password" dir="ltr" placeholder="••••••••">
          <button type="button" class="pw-toggle" aria-label="نمایش رمز" title="نمایش رمز" aria-pressed="false"><?= admin_icon('eye', 20) ?></button>
        </div>
      </div>
      <button class="btn btn-primary btn-lg" type="submit"><?= admin_icon('key', 18) ?> ورود به کنترل پنل</button>
    </form>
    <p class="login-foot"><a href="/">بازگشت به سایت</a><span>·</span><span class="muted">کنترل پنل برنگ</span></p>
<?php admin_auth_close(); ?>
