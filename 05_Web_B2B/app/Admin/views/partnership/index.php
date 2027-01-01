<?php
/** @var array $rows @var callable $can */
$canEdit = $can('partnership.edit');
?>
<div class="page-head">
  <div>
    <h1>همکاری و تماس — مسیرها</h1>
    <p class="desc">بخش همکاری از چند «مسیر» (ستون) تشکیل می‌شود؛ هر مسیر یک یا چند دکمه «درخواست همکاری» دارد که فرم همکاری را با محور خدمات مربوط باز می‌کند. متن‌های سربرگ و فرم در «متن‌های بخش» و «فرم‌ها» ویرایش می‌شوند.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('settings/partnership') ?>"><?= admin_icon('type', 15) ?> متن‌های بخش</a>
    <a class="btn btn-light" href="<?= admin_url('forms') ?>"><?= admin_icon('edit', 15) ?> فرم‌ها</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('partnership/new') ?>"><?= admin_icon('plus', 16) ?> مسیر جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <?= admin_form_open(admin_url('partnership/reorder'), ['id' => 'order-form']) ?>
  <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($rows, 'id'))) ?>">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col" style="width:52px"></th><th scope="col">برچسب</th><th scope="col">مسیر</th><th scope="col">دکمه‌ها</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody data-sortable>
      <?php foreach ($rows as $r): ?>
        <tr data-id="<?= $r['id'] ?>">
          <td class="nowrap">
            <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
            <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
            <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
          </td>
          <td class="ltr small muted"><?= e($r['label_en'] ?: $r['label_fa']) ?></td>
          <td><span class="cell-main"><?= e($r['title_fa'] ?: $r['title_en']) ?></span><div class="cell-sub ltr"><?= e((string) $r['title_en']) ?></div></td>
          <td><?= fa_num((int) $r['buttons']) ?></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('partnership/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="6" class="empty">مسیری تعریف نشده است.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <div class="pager">
    <span class="pager-info"><?= fa_num(count($rows)) ?> مسیر</span>
    <div class="pager-links">
      <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
      <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب</button><?php endif; ?>
    </div>
  </div>
  </form>
</div>
