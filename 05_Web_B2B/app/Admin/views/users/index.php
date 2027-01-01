<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var int $role @var string $status @var array $statuses @var array $roles @var callable $can */
$canEdit = $can('user.edit');
$isSuper = !empty($user['is_super']);
?>
<div class="page-head">
  <div>
    <h1>کاربران کنترل پنل</h1>
    <p class="desc">کاربرانی که اجازه ورود به کنترل پنل دارند. هر کاربر یک نقش دارد و نقش تعیین می‌کند به کدام بخش‌ها دسترسی دارد. بازدیدکنندگان سایت حساب کاربری ندارند.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('roles') ?>"><?= admin_icon('shield', 15) ?> نقش‌ها و دسترسی‌ها</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('users/new') ?>"><?= admin_icon('plus', 16) ?> کاربر جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('users') ?>" class="media-bar">
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در نام، نام کاربری یا ایمیل…" dir="auto" aria-label="جستجو در کاربران">
      <?php $roleLabel = ''; foreach ($roles as $r) { if ($role === (int) $r['id']) { $roleLabel = (string) $r['name']; } } ?>
      <span class="sel"><select class="input" name="role" data-autosubmit aria-label="نقش">
        <option value="">همه نقش‌ها</option>
        <?php foreach ($roles as $r): ?><option value="<?= $r['id'] ?>"<?= $role === (int) $r['id'] ? ' selected' : '' ?>><?= e($r['name']) ?></option><?php endforeach; ?>
      </select><span class="sel-text" aria-hidden="true"><?= e($roleLabel !== '' ? $roleLabel : 'همه نقش‌ها') ?></span></span>
      <span class="sel"><select class="input" name="status" data-autosubmit aria-label="وضعیت">
        <option value="">همه وضعیت‌ها</option>
        <?php foreach ($statuses as $k => $l): ?><option value="<?= h($k) ?>"<?= $status === $k ? ' selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?>
      </select><span class="sel-text" aria-hidden="true"><?= e($statuses[$status] ?? 'همه وضعیت‌ها') ?></span></span>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($q !== '' || $role || $status !== ''): ?><a class="btn btn-ghost" href="<?= admin_url('users') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">کاربر</th><th scope="col">نقش</th><th scope="col">وضعیت</th><th scope="col">آخرین ورود</th><th scope="col">ایجاد</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td>
            <span class="cell-main"><?= e($r['name']) ?><?php if ((int) $r['id'] === (int) ($user['id'] ?? 0)): ?> <span class="badge badge-light">شما</span><?php endif; ?></span>
            <div class="cell-sub ltr">@<?= e($r['username']) ?><?php if ($r['email']): ?> · <?= e($r['email']) ?><?php endif; ?></div>
          </td>
          <td><?= e((string) ($r['role_name'] ?: '—')) ?><?php if (!empty($r['is_super'])): ?> <?= admin_badge('دسترسی کامل', 'gold') ?><?php endif; ?></td>
          <td><?= $r['status'] === 'active' ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="small"><?= $r['last_login_at'] ? jalali((string) $r['last_login_at']) : '<span class="muted">هنوز وارد نشده</span>' ?><?php if ($r['last_login_ip']): ?><div class="cell-sub ltr muted"><?= e((string) $r['last_login_ip']) ?></div><?php endif; ?></td>
          <td class="small"><?= jalali((string) $r['created_at'], false) ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('users/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit && ($isSuper || empty($r['is_super'])) ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="6" class="empty">کاربری پیدا نشد.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <?= $total > $perPage ? admin_pager($total, $perPage, $page, admin_url('users'), array_filter(['q' => $q, 'role' => $role ? (string) $role : '', 'status' => $status])) : '<div class="pager"><span class="pager-info">' . fa_num($total) . ' کاربر</span></div>' ?>
</div>
