<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var string $type @var int $countPairs @var int $countOverrides @var callable $can */
$canEdit = $can('translation.edit');
?>
<div class="page-head">
  <div>
    <h1>ترجمه‌های سایت</h1>
    <p class="desc">وقتی بازدیدکننده زبان سایت را به انگلیسی تغییر می‌دهد، متن‌های ثابت صفحه با این جدول جایگزین می‌شوند. «جفت‌های استاندارد» هر متن فارسی را به انگلیسی برمی‌گردانند؛ «جایگزینی‌ها» برای متن‌های اصلی ترکیبی هستند و با متن دقیق صفحه شناسایی می‌شوند.</p>
  </div>
  <div class="actions"><?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('translations/new') ?>"><?= admin_icon('plus', 16) ?> ترجمه جدید</a><?php endif; ?></div>
</div>
<?= admin_alerts() ?>
<div class="tabs">
  <a href="<?= admin_url('translations') ?><?= $q !== '' ? '?q=' . rawurlencode($q) : '' ?>" class="<?= $type === '' ? 'active' : '' ?>">همه <span class="muted"><?= fa_num($countPairs + $countOverrides) ?></span></a>
  <a href="<?= admin_url('translations') ?>?type=pairs<?= $q !== '' ? '&q=' . rawurlencode($q) : '' ?>" class="<?= $type === 'pairs' ? 'active' : '' ?>">جفت‌های استاندارد <span class="muted"><?= fa_num($countPairs) ?></span></a>
  <a href="<?= admin_url('translations') ?>?type=overrides<?= $q !== '' ? '&q=' . rawurlencode($q) : '' ?>" class="<?= $type === 'overrides' ? 'active' : '' ?>">جایگزینی‌ها <span class="muted"><?= fa_num($countOverrides) ?></span></a>
</div>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('translations') ?>" class="media-bar">
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در متن فارسی، انگلیسی یا اصلی…" dir="auto">
      <?php if ($type !== ''): ?><input type="hidden" name="type" value="<?= h($type) ?>"><?php endif; ?>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($q !== '' || $type !== ''): ?><a class="btn btn-ghost" href="<?= admin_url('translations') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">متن فارسی</th><th scope="col">متن انگلیسی</th><th scope="col">نوع</th><th scope="col">متن اصلی در صفحه</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><?= e(mb_substr((string) $r['fa'], 0, 160)) ?></td>
          <td class="ltr"><?= h(mb_substr((string) $r['en'], 0, 160)) ?: '<span class="muted">—</span>' ?></td>
          <td><?= $r['is_override'] ? admin_badge('جایگزینی', 'info') : admin_badge('جفت', 'light') ?></td>
          <td class="small muted"><?= e((string) ($r['note'] ?: '—')) ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('translations/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="5" class="empty">ترجمه‌ای پیدا نشد.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <?= $total > $perPage ? admin_pager($total, $perPage, $page, admin_url('translations'), array_filter(['q' => $q, 'type' => $type])) : '<div class="pager"><span class="pager-info">' . fa_num($total) . ' مورد</span></div>' ?>
</div>
