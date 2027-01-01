<?php /** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var callable $can */
$canEdit = $can('redirect.edit');
?>
<div class="page-head">
  <div>
    <h1>ریدایرکت‌ها</h1>
    <p class="desc">نشانی‌های قدیمی را به نشانی جدید بفرستید (انتقال دائمی ۳۰۱). وقتی نشانی یک صفحه را در «صفحات» تغییر می‌دهید، ریدایرکت آن خودکار ساخته می‌شود.</p>
  </div>
  <div class="actions"></div>
</div>
<?= admin_alerts() ?>
<?php if ($canEdit): ?>
<div class="card">
  <div class="card-head"><h2>ریدایرکت جدید</h2></div>
  <div class="card-body">
    <?= admin_form_open(admin_url('redirects')) ?>
    <input type="hidden" name="_new" value="1">
    <div class="media-bar" style="margin-bottom:0">
      <input class="input" type="text" name="from_path" aria-label="نشانی مبدأ" value="<?= h((string) admin_old('from_path')) ?>" placeholder="نشانی قدیمی، مثل /old-page" dir="ltr" required>
      <span class="muted" style="font-size:20px">←</span>
      <input class="input" type="text" name="to_url" value="<?= h((string) admin_old('to_url')) ?>" placeholder="نشانی جدید، مثل /about یا https://…" dir="ltr" required aria-label="نشانی مقصد">
      <label style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><input type="checkbox" name="enabled" value="1"<?= admin_old('_new') !== '1' || !empty(admin_old('enabled')) ? ' checked' : '' ?>> فعال</label>
      <button class="btn btn-primary" type="submit"><?= admin_icon('plus', 15) ?> افزودن</button>
    </div>
    <p class="hint">مبدأ باید با / شروع شود و نباید نشانی یک صفحه منتشرشده باشد. مقصد می‌تواند یک نشانی داخلی یا آدرس کامل باشد.</p>
    </form>
  </div>
</div>
<?php endif; ?>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('redirects') ?>" class="media-bar" style="margin-bottom:0">
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در نشانی مبدأ یا مقصد…" dir="auto" aria-label="جستجو در ریدایرکت‌ها">
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($q !== ''): ?><a class="btn btn-ghost" href="<?= admin_url('redirects') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">مبدأ (نشانی قدیمی)</th><th scope="col">مقصد</th><th scope="col">وضعیت</th><th scope="col">تعداد انتقال</th><th scope="col">ساخته‌شده</th><?php if ($canEdit): ?><th scope="col" style="text-align:end">عملیات</th><?php endif; ?></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><code class="ltr"><?= e((string) $r['from_path']) ?></code></td>
          <td class="ltr small">
            <?php if ($canEdit): ?>
            <details class="inline-details">
              <summary><?= e((string) $r['to_url']) ?></summary>
              <form method="post" action="<?= admin_url('redirects/' . $r['id']) ?>" class="media-bar" style="margin:10px 0 0">
                <?= \App\Core\Csrf::field() ?><input type="hidden" name="_edit" value="1"><input type="hidden" name="from_path" value="<?= h((string) $r['from_path']) ?>">
                <input class="input" type="text" name="to_url" value="<?= h(admin_old('_edit') === '1' && admin_old('from_path') === $r['from_path'] ? (string) admin_old('to_url') : (string) $r['to_url']) ?>" dir="ltr" required style="min-width:240px" aria-label="نشانی مقصد جدید">
                <label style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><input type="checkbox" name="enabled" value="1"<?= (admin_old('_edit') === '1' && admin_old('from_path') === $r['from_path'] ? !empty(admin_old('enabled')) : (bool) $r['enabled']) ? ' checked' : '' ?>> فعال</label>
                <button class="btn btn-light btn-xs" type="submit"><?= admin_icon('check', 13) ?> ذخیره</button>
              </form>
            </details>
            <?php else: ?>
            <?= e((string) $r['to_url']) ?>
            <?php endif; ?>
            <a href="<?= h((string) $r['to_url']) ?>" target="_blank" rel="noopener" title="باز کردن مقصد" style="margin-inline-start:8px"><?= admin_icon('external', 12) ?></a>
          </td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td><?= fa_num((int) $r['hits']) ?></td>
          <td class="cell-sub"><?= e(jalali((string) $r['created_at'])) ?></td>
          <?php if ($canEdit): ?>
          <td class="row-actions">
            <form method="post" action="<?= admin_url('redirects/' . $r['id'] . '/delete') ?>" style="display:inline" data-confirm="این ریدایرکت حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger btn-xs" type="submit" title="حذف ریدایرکت" aria-label="حذف ریدایرکت"><?= admin_icon('trash', 13) ?></button></form>
          </td>
          <?php endif; ?>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="<?= $canEdit ? 6 : 5 ?>" class="empty">ریدایرکتی تعریف نشده است<?= $q !== '' ? ' با این فیلتر' : '' ?>.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
    <?php if ($canEdit && $rows): ?><p class="hint">برای ویرایش مقصد یا فعال/غیرفعال‌کردن، روی نشانی مقصد کلیک کنید.</p><?php endif; ?>
  </div>
  <?= $total > $perPage ? admin_pager($total, $perPage, $page, admin_url('redirects'), $q !== '' ? ['q' => $q] : []) : '<div class="pager"><span class="pager-info">' . fa_num($total) . ' مورد</span></div>' ?>
</div>
