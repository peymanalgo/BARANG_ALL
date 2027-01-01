<?php
/** @var array $rows @var callable $can */
$canEdit = $can('knowledge.edit');
?>
<div class="page-head">
  <div>
    <h1>دانشنامه و مجله</h1>
    <p class="desc">دانشنامه از «موضوعات» (پژوهش‌ها) ساخته می‌شود؛ هر موضوع یک مقاله، فهرست «مطالعه مرتبط»، منابع و مجموعه‌ای از «اصطلاحات تخصصی» دارد. ترتیب موضوعات با کشیدن ردیف‌ها یا پیکان‌ها تغییر می‌کند.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('knowledge/terms') ?>"><?= admin_icon('book', 15) ?> همه اصطلاحات</a>
    <a class="btn btn-light" href="<?= admin_url('settings/knowledge') ?>"><?= admin_icon('type', 15) ?> متن‌های بخش</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('knowledge/new') ?>"><?= admin_icon('plus', 16) ?> موضوع جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <?= admin_form_open(admin_url('knowledge/reorder'), ['id' => 'order-form']) ?>
  <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($rows, 'id'))) ?>">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col" style="width:52px"></th><th scope="col">موضوع</th><th scope="col">شناسه</th><th scope="col">اصطلاحات</th><th scope="col">مطالعه مرتبط</th><th scope="col">منابع</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody data-sortable>
      <?php foreach ($rows as $r): ?>
        <tr data-id="<?= e($r['id']) ?>">
          <td class="nowrap">
            <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
            <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
            <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
          </td>
          <td><span class="cell-main"><?= \App\Core\Sanitize::html((string) $r['title_fa'], 'inline') ?></span><div class="cell-sub ltr"><?= \App\Core\Sanitize::html((string) $r['title_en'], 'inline') ?></div></td>
          <td class="small ltr muted"><?= e($r['id']) ?></td>
          <td><?= fa_num((int) $r['terms']) ?><?php if ((int) $r['terms'] !== (int) $r['terms_on']): ?><span class="muted"> (<?= fa_num((int) $r['terms_on']) ?> فعال)</span><?php endif; ?></td>
          <td><?= fa_num((int) ($r['reading'] ?? 0)) ?></td>
          <td><?= fa_num((int) ($r['refs'] ?? 0)) ?></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions">
            <a class="btn btn-light btn-xs" href="<?= admin_url('knowledge/terms?topic=' . rawurlencode((string) $r['id'])) ?>"><?= admin_icon('book', 13) ?> اصطلاحات</a>
            <a class="btn btn-light btn-xs" href="<?= admin_url('knowledge/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a>
          </td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="8" class="empty">موضوعی تعریف نشده است.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <div class="pager">
    <span class="pager-info"><?= fa_num(count($rows)) ?> موضوع</span>
    <div class="pager-links">
      <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
      <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب</button><?php endif; ?>
    </div>
  </div>
  </form>
</div>
