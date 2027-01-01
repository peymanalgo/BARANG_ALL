<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var string $status @var int $form @var array $counts @var array $statuses @var array $forms @var callable $can */
$canEdit = $can('submission.edit');
$query = array_filter(['q' => $q, 'status' => $status, 'form' => $form ? (string) $form : '']);
?>
<div class="page-head">
  <div>
    <h1>پیام‌های دریافتی</h1>
    <p class="desc">پیام‌های همه‌ی فرم‌های سایت. با بازکردن یک پیام، وضعیت آن «خوانده‌شده» می‌شود؛ از داخل همان صفحه می‌توانید پاسخ ایمیل بفرستید.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('submissions/export') ?><?= $query ? '?' . h(http_build_query($query)) : '' ?>"><?= admin_icon('download', 15) ?> خروجی Excel (CSV)</a><a class="btn btn-light" href="<?= admin_url('forms') ?>"><?= admin_icon('edit', 15) ?> فرم‌ها</a></div>
</div>
<?= admin_alerts() ?>
<div class="tabs">
  <?php foreach (['' => 'همه'] + $statuses as $k => $l): ?>
    <a href="<?= admin_url('submissions') ?>?<?= h(http_build_query(array_filter(['status' => $k, 'form' => $form ? (string) $form : '', 'q' => $q]))) ?>" class="<?= $status === $k ? 'active' : '' ?>"><?= e($l) ?> <span class="muted"><?= fa_num($counts[$k] ?? 0) ?></span></a>
  <?php endforeach; ?>
</div>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('submissions') ?>" class="media-bar">
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در متن پیام، ایمیل، IP…" dir="auto">
      <span class="sel"><select class="input" name="form" data-autosubmit aria-label="فرم">
        <option value="">همه فرم‌ها</option>
        <?php foreach ($forms as $f): ?><option value="<?= $f['id'] ?>"<?= $form === (int) $f['id'] ? ' selected' : '' ?>><?= e($f['title_fa'] ?: $f['title_en']) ?></option><?php endforeach; ?>
      </select><span class="sel-text" aria-hidden="true"><?php $sel = ''; foreach ($forms as $f) { if ($form === (int) $f['id']) { $sel = (string) ($f['title_fa'] ?: $f['title_en']); } } echo e($sel !== '' ? $sel : 'همه فرم‌ها'); ?></span></span>
      <?php if ($status !== ''): ?><input type="hidden" name="status" value="<?= h($status) ?>"><?php endif; ?>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($query): ?><a class="btn btn-ghost" href="<?= admin_url('submissions') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <?php if ($canEdit && $rows): ?>
  <form method="post" action="<?= admin_url('submissions/bulk') ?>" data-bulk-url="<?= admin_url('submissions/bulk') ?>" id="inbox-form">
    <div class="toolbar" style="padding:0 18px 12px">
      <label class="check-all"><input type="checkbox" data-check-all="ids[]"> انتخاب همه</label>
      <button type="button" class="btn btn-light btn-sm" data-bulk="read"><?= admin_icon('check', 14) ?> خوانده‌شده</button>
      <button type="button" class="btn btn-light btn-sm" data-bulk="answered">پاسخ داده‌شده</button>
      <button type="button" class="btn btn-light btn-sm" data-bulk="spam">هرزنامه</button>
      <span class="spacer"></span>
      <button type="button" class="btn btn-danger btn-sm" data-bulk="delete" data-confirm="پیام‌های انتخاب‌شده حذف شوند؟"><?= admin_icon('trash', 14) ?> حذف</button>
    </div>
  <?php endif; ?>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><?php if ($canEdit): ?><th scope="col" class="check-cell"></th><?php endif; ?><th scope="col">فرستنده</th><th scope="col">خلاصه</th><th scope="col">فرم</th><th scope="col">وضعیت</th><th scope="col">تاریخ</th><th scope="col">IP</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <?php if ($canEdit): ?><td class="check-cell"><input type="checkbox" name="ids[]" value="<?= $r['id'] ?>" data-check-row aria-label="انتخاب"></td><?php endif; ?>
          <td><span class="cell-main"><?= e($r['sender'] ?: '—') ?></span><div class="cell-sub ltr"><?= e((string) ($r['email'] ?? '')) ?></div></td>
          <td class="small"><?= e($r['summary'] ?: '—') ?></td>
          <td class="small"><?= e($r['form_title'] ?: (string) $r['form_key']) ?></td>
          <td><?= admin_badge($statuses[$r['status']] ?? (string) $r['status'], \App\Admin\SubmissionsController::BADGE[$r['status']] ?? 'light') ?></td>
          <td class="small nowrap"><?= jalali((string) $r['created_at']) ?></td>
          <td class="small ltr muted"><?= e((string) $r['ip']) ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('submissions/' . $r['id']) ?>"><?= admin_icon('eye', 13) ?> مشاهده</a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="<?= $canEdit ? 8 : 7 ?>" class="empty">پیامی با این فیلتر پیدا نشد.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <?php if ($canEdit && $rows): ?></form><?php endif; ?>
  <?= $total > $perPage ? admin_pager($total, $perPage, $page, admin_url('submissions'), $query) : '<div class="pager"><span class="pager-info">' . fa_num($total) . ' پیام</span></div>' ?>
</div>
