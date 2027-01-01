<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var string $status @var callable $can */
$canEdit = $can('page.edit');
$siteUrl = config('app.url') ?: ('http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
?>
<div class="page-head">
  <div>
    <h1>صفحات</h1>
    <p class="desc">صفحات مستقل سایت مانند «درباره ما»، «قوانین» و «حریم خصوصی». نشانی هر صفحه از /نامک ساخته می‌شود.</p>
  </div>
  <div class="actions">
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('pages/new') ?>"><?= admin_icon('plus', 16) ?> صفحه جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body">
    <form class="toolbar" method="get" action="<?= admin_url('pages') ?>">
      <input class="input" type="search" name="q" value="<?= e($q) ?>" placeholder="جستجو در عنوان یا نشانی…" aria-label="جستجو در صفحات">
      <span class="sel"><select class="input" name="status" data-autosubmit aria-label="وضعیت">
        <option value="">همه وضعیت‌ها</option>
        <option value="published"<?= $status === 'published' ? ' selected' : '' ?>>منتشرشده</option>
        <option value="draft"<?= $status === 'draft' ? ' selected' : '' ?>>پیش‌نویس</option>
      </select><span class="sel-text" aria-hidden="true"><?= e(['published' => 'منتشرشده', 'draft' => 'پیش‌نویس'][$status] ?? 'همه وضعیت‌ها') ?></span></span>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
    </form>
  </div>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">عنوان</th><th scope="col">نشانی</th><th scope="col">وضعیت</th><th scope="col">آخرین ویرایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><a class="cell-main" href="<?= admin_url('pages/' . $r['id']) ?>"><?= e($r['title_fa']) ?></a><div class="cell-sub ltr"><?= e((string) $r['title_en']) ?></div></td>
          <td><code class="cell-ltr">/<?= e($r['slug']) ?></code></td>
          <td><?= $r['status'] === 'published' ? admin_badge('منتشرشده', 'ok') : admin_badge('پیش‌نویس', 'warn') ?></td>
          <td class="cell-sub"><?= e(jalali($r['updated_at'])) ?></td>
          <td class="row-actions">
            <?php if ($r['status'] === 'published'): ?><a class="btn btn-light btn-xs" href="<?= h($siteUrl) ?>/<?= e($r['slug']) ?>" target="_blank" rel="noopener" title="مشاهده در سایت"><?= admin_icon('external', 13) ?></a><?php else: ?><a class="btn btn-light btn-xs" href="<?= h($siteUrl) ?>/<?= e($r['slug']) ?>?preview=1" target="_blank" rel="noopener" title="پیش‌نمایش پیش‌نویس"><?= admin_icon('eye', 13) ?></a><?php endif; ?>
            <a class="btn btn-light btn-xs" href="<?= admin_url('pages/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a>
            <?php if ($canEdit): ?>
              <form method="post" action="<?= admin_url('pages/' . $r['id'] . '/delete') ?>" style="display:inline" data-confirm="صفحه «<?= e(strip_tags((string) $r['title_fa'])) ?>» حذف شود؟">
                <?= \App\Core\Csrf::field() ?><button class="btn btn-danger btn-xs" type="submit" title="حذف صفحه" aria-label="حذف صفحه"><?= admin_icon('trash', 13) ?></button>
              </form>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="5" class="empty">صفحه‌ای پیدا نشد.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <?= admin_pager($total, $perPage, $page, admin_url('pages'), array_filter(['q' => $q, 'status' => $status])) ?>
</div>
