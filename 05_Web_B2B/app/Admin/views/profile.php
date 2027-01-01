<?php
/** @var array $u @var array $perms @var array $logins @var array $old @var array $errors */
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $d);
?>
<div class="page-head">
  <div>
    <h1>پروفایل من</h1>
    <p class="desc">اطلاعات حساب کاربری و تغییر رمز عبور</p>
  </div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div>
    <div class="card">
      <div class="card-head"><h2>اطلاعات حساب</h2><span class="sub">نقش: <?= admin_badge($u['role_name'], 'navy') ?></span></div>
      <div class="card-body">
        <?= admin_form_open(admin_url('profile')) ?>
        <div class="form">
          <?= admin_field(['name' => 'name', 'label' => 'نام و نام خانوادگی', 'value' => $v('name', $u['name']), 'required' => true, 'half' => true]) ?>
          <?= admin_field(['name' => 'username', 'label' => 'نام کاربری', 'value' => $u['username'], 'dir' => 'ltr', 'readonly' => true, 'half' => true, 'hint' => 'نام کاربری را فقط مدیر سامانه در بخش «کاربران» تغییر می‌دهد.']) ?>
          <?= admin_field(['name' => 'email', 'label' => 'ایمیل', 'value' => $v('email', (string) $u['email']), 'type' => 'email', 'half' => true]) ?>
          <div class="form-section">
            <h3><?= admin_icon('lock') ?> تغییر رمز عبور</h3>
            <p class="hint mb">در صورت تمایل به تغییر رمز، رمز فعلی و رمز جدید را وارد کنید؛ در غیر این صورت این بخش را خالی بگذارید.</p>
            <div class="grid grid-3">
              <?= admin_field(['name' => 'current_password', 'label' => 'رمز عبور فعلی', 'type' => 'password', 'value' => '', 'autocomplete' => 'current-password']) ?>
              <?= admin_field(['name' => 'password', 'label' => 'رمز عبور جدید (حداقل ۸ کاراکتر)', 'type' => 'password', 'value' => '', 'autocomplete' => 'new-password']) ?>
              <?= admin_field(['name' => 'password_confirm', 'label' => 'تکرار رمز عبور جدید', 'type' => 'password', 'value' => '', 'autocomplete' => 'new-password']) ?>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره تغییرات</button>
          </div>
        </div>
        </form>
      </div>
    </div>
  </div>
  <div>
    <div class="card">
      <div class="card-head"><h2>دسترسی‌های شما</h2></div>
      <div class="card-body small">
        <?php if (!empty($u['is_super'])): ?>
          <p class="alert alert-info"><?= admin_icon('shield') ?><div>شما مدیر کل سامانه هستید و به همه بخش‌ها دسترسی کامل دارید.</div></p>
        <?php else: ?>
          <ul class="checks" style="flex-direction:column">
            <?php foreach ($perms as $p): ?><li><label><input type="checkbox" checked disabled> <?= e($p['label']) ?> <span class="badge badge-light mono"><?= e($p['key']) ?></span></label></li><?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>آخرین ورودها</h2></div>
      <div class="card-body tight">
        <div class="table-wrap">
        <table class="table">
          <thead>
          <tr><th scope="col">زمان</th><th scope="col">نشانی IP</th><th scope="col">وضعیت</th></tr>
          </thead>
          
          <tbody>
          <?php foreach ($logins as $l): ?>
            <tr><td><?= e(jalali($l['created_at'])) ?></td><td class="cell-ltr"><?= e($l['ip']) ?></td><td><?= $l['success'] ? admin_badge('موفق', 'ok') : admin_badge('ناموفق', 'error') ?></td></tr>
          <?php endforeach; ?>
          <?php if (!$logins): ?><tr><td colspan="3" class="center muted">موردی ثبت نشده است.</td></tr><?php endif; ?>
          </tbody>
        </table>
        </div>
      </div>
    </div>
  </div>
</div>
