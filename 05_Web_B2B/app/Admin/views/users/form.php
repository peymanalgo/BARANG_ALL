<?php
/** @var array|null $row @var array $roles @var array $statuses @var array $activity @var callable $can */
$canEdit = $can('user.edit');
$isNew = !$row;
$isSuper = !empty($user['is_super']);
$targetIsSuper = $row && !empty($row['is_super']);
$editable = $canEdit && ($isSuper || !$targetIsSuper);
$roleOptions = [];
foreach ($roles as $r) {
    if (!empty($r['is_super']) && !$isSuper) {
        continue; // only super administrators can hand out the unlimited role
    }
    $roleOptions[(string) $r['id']] = (string) $r['name'] . ' — ' . (string) $r['description'];
}
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">نام کاربری و رمز عبور برای ورود به کنترل پنل استفاده می‌شود. رمز عبور باید حداقل ۸ نویسه باشد و ترجیحاً شامل حروف، عدد و نماد باشد.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('users') ?>"><?= admin_icon('chevron-right', 14) ?> همه کاربران</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>حساب کاربری</h2></div>
      <div class="card-body">
        <?= admin_form_open($isNew ? admin_url('users') : admin_url('users/' . $row['id']), ['id' => 'user-form', 'autocomplete' => 'off']) ?>
        <div class="form">
          <?= admin_field(['name' => 'name', 'label' => 'نام و نام خانوادگی', 'value' => $v('name'), 'required' => true, 'maxlength' => 120, 'readonly' => !$editable, 'autocomplete' => 'off']) ?>
          <?= admin_field(['name' => 'username', 'label' => 'نام کاربری', 'value' => $v('username'), 'dir' => 'ltr', 'required' => true, 'maxlength' => 60, 'autocomplete' => 'off', 'readonly' => !$editable, 'half' => true, 'hint' => 'حروف کوچک انگلیسی، عدد، نقطه، خط تیره و زیرخط.']) ?>
          <?= admin_field(['name' => 'email', 'label' => 'ایمیل', 'type' => 'email', 'value' => $v('email'), 'dir' => 'ltr', 'maxlength' => 190, 'readonly' => !$editable, 'half' => true, 'hint' => 'اختیاری؛ برای بازیابی رمز و اعلان‌ها.']) ?>
          <?= admin_field(['name' => 'role_id', 'label' => 'نقش', 'type' => 'select', 'options' => $roleOptions, 'value' => $v('role_id'), 'readonly' => !$editable, 'required' => true, 'half' => true, 'placeholder' => '— انتخاب کنید —', 'hint' => 'نقش تعیین می‌کند این کاربر به کدام بخش‌ها دسترسی دارد.']) ?>
          <?= admin_field(['name' => 'status', 'label' => 'وضعیت', 'type' => 'select', 'options' => $statuses, 'value' => $v('status', 'active'), 'readonly' => !$editable || ($row && (int) $row['id'] === (int) $user['id']), 'half' => true]) ?>
          <?= admin_field(['name' => 'password', 'label' => $isNew ? 'رمز عبور' : 'رمز عبور جدید', 'type' => 'password', 'value' => '', 'dir' => 'ltr', 'maxlength' => 100, 'readonly' => !$editable, 'required' => $isNew, 'autocomplete' => 'new-password', 'hint' => $isNew ? 'حداقل ۸ نویسه.' : 'برای تغییر رمز، رمز جدید را وارد کنید؛ برای حفظ رمز فعلی خالی بگذارید.']) ?>
          <?= admin_field(['name' => 'avatar', 'label' => 'تصویر پروفایل', 'type' => 'image', 'value' => $v('avatar'), 'readonly' => !$editable]) ?>
          <?php if ($editable): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <?php if ($row): ?>
      <div class="card">
        <div class="card-head"><h2>خلاصه</h2></div>
        <div class="card-body">
          <dl class="kv">
            <dt>نقش</dt><dd><?= e((string) ($row['role_name'] ?? '')) ?><?php if ($targetIsSuper): ?> <?= admin_badge('دسترسی کامل', 'gold') ?><?php endif; ?></dd>
            <dt>آخرین ورود</dt><dd><?= $row['last_login_at'] ? jalali((string) $row['last_login_at']) : '—' ?></dd>
            <dt>IP آخرین ورود</dt><dd class="ltr"><?= e((string) ($row['last_login_ip'] ?: '—')) ?></dd>
            <dt>ایجاد</dt><dd><?= jalali((string) $row['created_at'], false) ?></dd>
          </dl>
        </div>
      </div>
      <?php if ($can('audit.view')): // the activity of an account and the permissions of its role belong to those two modules ?>
      <div class="card">
        <div class="card-head"><h2>آخرین فعالیت‌ها</h2></div>
        <div class="card-body tight">
          <div class="table-wrap">
          <table class="table">
            <thead>
            <tr><th scope="col">عملیات</th><th scope="col">زمان</th></tr>
            </thead>
            
            <tbody>
            <?php foreach ($activity as $a): ?>
              <tr><td class="small"><?= e(\App\Admin\AuditController::ACTIONS[$a['action']] ?? (string) $a['action']) ?><?php if (!in_array($a['action'], ['login', 'logout'], true)): ?> <?= e(\App\Admin\AuditController::subjects()[$a['subject']] ?? (string) $a['subject']) ?><?php if ($a['subject_id']): ?> <span class="muted">#<?= e((string) $a['subject_id']) ?></span><?php endif; ?><?php endif; ?></td><td class="small muted nowrap"><?= jalali((string) $a['created_at']) ?></td></tr>
            <?php endforeach; ?>
            <?php if (!$activity): ?><tr><td colspan="2" class="empty">فعالیتی ثبت نشده است.</td></tr><?php endif; ?>
            </tbody>
          </table>
          </div>
        </div>
      </div>
      <?php endif; ?>
      <?php if ($can('role.view')): ?>
      <div class="card">
        <div class="card-head"><h2>دسترسی‌های این کاربر</h2></div>
        <div class="card-body small">
          <?php if ($targetIsSuper): ?><p>مدیر کل سامانه به همه بخش‌ها دسترسی کامل دارد.</p><?php else:
            $perms = \App\Core\Database::fetchAll('SELECT p.`key`, p.label, p.grp FROM permissions p JOIN role_permissions rp ON rp.permission_id = p.id WHERE rp.role_id = ? ORDER BY p.sort, p.id', [$row['role_id']]);
            $last = null;
            foreach ($perms as $p) { if ($p['grp'] !== $last) { $last = $p['grp']; echo '<div class="field-label" style="margin-top:10px"><span>' . h($last) . '</span></div>'; } echo '<span class="badge badge-light" style="margin:0 0 6px 6px">' . h($p['label']) . '</span>'; }
            if (!$perms) { echo '<p class="muted">بدون دسترسی.</p>'; }
          endif; ?>
          <?php if (!$targetIsSuper): ?><p class="hint mt">برای تغییر، <a href="<?= admin_url('roles/' . $row['role_id']) ?>">نقش «<?= e((string) $row['role_name']) ?>»</a> را ویرایش کنید.</p><?php endif; ?>
        </div>
      </div>
      <?php endif; ?>
    <?php endif; ?>
    <?php if ($row && $editable && (int) $row['id'] !== (int) $user['id']): ?>
      <form method="post" action="<?= admin_url('users/' . $row['id'] . '/delete') ?>" data-confirm="این کاربر حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف کاربر</button></form>
    <?php endif; ?>
  </div>
</div>
