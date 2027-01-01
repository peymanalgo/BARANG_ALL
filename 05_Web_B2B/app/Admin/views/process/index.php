<?php
/** @var array $rows @var callable $can */
$canEdit = $can('process.edit');
?>
<div class="page-head">
  <div>
    <h1>معماری تولید — مراحل</h1>
    <p class="desc">مراحل بخش «معماری تولید» که با پیمایش صفحه یکی‌یکی نمایش داده می‌شوند. برای تغییر ترتیب، ردیف‌ها را بکشید یا از پیکان‌ها استفاده کنید و سپس «ذخیره ترتیب» را بزنید.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('settings/system') ?>"><?= admin_icon('type', 15) ?> متن‌های بخش</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('process/new') ?>"><?= admin_icon('plus', 16) ?> مرحله جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <?= admin_form_open(admin_url('process/reorder'), ['id' => 'order-form']) ?>
  <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($rows, 'id'))) ?>">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col" style="width:52px"></th><th scope="col">تصویر</th><th scope="col">مرحله</th><th scope="col">کد / هسته</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody data-sortable>
      <?php foreach ($rows as $i => $r): ?>
        <tr data-id="<?= $r['id'] ?>">
          <td class="nowrap">
            <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
            <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
            <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
          </td>
          <td><?= admin_thumb((string) $r['image']) ?></td>
          <td><span class="cell-main"><?= fa_num($i + 1) ?>. <?= e($r['name_fa']) ?></span><div class="cell-sub ltr"><?= e((string) $r['name_en']) ?></div></td>
          <td><code class="cell-ltr"><?= e((string) $r['code']) ?></code> / <code class="cell-ltr"><?= e((string) $r['core']) ?></code></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions">
            <a class="btn btn-light btn-xs" href="<?= admin_url('process/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a>
          </td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="6" class="empty">مرحله‌ای تعریف نشده است.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <div class="pager">
    <span class="pager-info">کد مرحله در برچسب بالای هر مرحله (مثل 01 / ERP) و «هسته» در شمارنده پیمایش استفاده می‌شود.</span>
    <div class="pager-links">
      <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
      <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب</button><?php endif; ?>
    </div>
  </div>
  </form>
</div>
