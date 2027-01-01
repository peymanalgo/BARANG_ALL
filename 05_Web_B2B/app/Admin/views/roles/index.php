<?php
/** @var array $rows @var callable $can */
$canEdit = $can('role.edit') && !empty($user['is_super']);
?>
<div class="page-head">
  <div>
    <h1>نقش‌ها و دسترسی‌ها</h1>
    <p class="desc">هر نقش مجموعه‌ای از مجوزها است؛ «مشاهده» یعنی کاربر می‌تواند آن بخش را ببیند و «ویرایش» یعنی می‌تواند تغییر دهد و ذخیره کند. تغییر نقش‌ها فقط توسط مدیر کل سامانه امکان‌پذیر است.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('users') ?>"><?= admin_icon('users', 15) ?> کاربران</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('roles/new') ?>"><?= admin_icon('plus', 16) ?> نقش جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">نقش</th><th scope="col">شناسه</th><th scope="col">توضیح</th><th scope="col">مجوزها</th><th scope="col">کاربران</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><span class="cell-main"><?= e($r['name']) ?></span><?php if ($r['is_super']): ?> <?= admin_badge('دسترسی کامل', 'gold') ?><?php elseif ($r['is_system']): ?> <?= admin_badge('پیش‌فرض', 'light') ?><?php endif; ?></td>
          <td class="ltr small muted"><?= e($r['slug']) ?></td>
          <td class="small"><?= e((string) ($r['description'] ?: '—')) ?></td>
          <td><?= $r['is_super'] ? 'همه' : fa_num((int) $r['perms']) . ' از ' . fa_num((int) $r['total']) ?></td>
          <td><a href="<?= admin_url('users?role=' . (int) $r['id']) ?>"><?= fa_num((int) $r['users']) ?></a></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('roles/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش دسترسی‌ها' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
    </div>
  </div>
</div>
