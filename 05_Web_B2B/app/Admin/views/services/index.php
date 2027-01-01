<?php
/** @var array $rows @var callable $can */
$canEdit = $can('services.edit');
?>
<div class="page-head">
  <div>
    <h1>خدمات و قابلیت‌ها</h1>
    <p class="desc">کارت‌های بخش «قابلیت‌های ما». هر خدمت یک کارت با عنوان، توضیح کوتاه، برچسب‌ها، تصویر و متن کامل دیالوگ «مشاهده بیشتر» دارد.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('settings/services') ?>"><?= admin_icon('type', 15) ?> متن‌های بخش</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('services/new') ?>"><?= admin_icon('plus', 16) ?> خدمت جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <?= admin_form_open(admin_url('services/reorder'), ['id' => 'order-form']) ?>
  <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($rows, 'id'))) ?>">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col" style="width:52px"></th><th scope="col">تصویر</th><th scope="col">خدمت</th><th scope="col">رنگ</th><th scope="col">برچسب‌ها</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody data-sortable>
      <?php foreach ($rows as $r): ?>
        <tr data-id="<?= $r['id'] ?>">
          <td class="nowrap">
            <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
            <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
            <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
          </td>
          <td><?= admin_thumb((string) $r['image']) ?></td>
          <td><span class="cell-main ltr" style="text-align:start"><?= e($r['title_en']) ?></span><div class="cell-sub"><?= e((string) $r['title_fa']) ?></div></td>
          <td><?php if ($r['accent']): ?><span style="display:inline-block;width:22px;height:22px;border-radius:6px;background:<?= e($r['accent']) ?>;border:1px solid #ddd;vertical-align:middle" title="<?= e($r['accent']) ?>"></span><?php else: ?><span class="muted">پیش‌فرض</span><?php endif; ?></td>
          <td class="small muted"><?= e($r['service'] ?: '—') ?></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('services/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="7" class="empty">خدمتی تعریف نشده است.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <div class="pager">
    <span class="pager-info">کلید خدمت (مثلاً DTF) در دکمه‌های «درخواست همکاری» مسیرها برای باز کردن فرم با همان محور استفاده می‌شود.</span>
    <div class="pager-links">
      <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
      <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب</button><?php endif; ?>
    </div>
  </div>
  </form>
</div>
