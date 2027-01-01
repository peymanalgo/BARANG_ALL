<?php
/** @var array $rows @var callable $can */
$canEdit = $can('story.edit');
?>
<div class="page-head">
  <div>
    <h1>داستان ما — صحنه‌ها</h1>
    <p class="desc">صحنه‌های بخش «داستان ما» که با زبانه‌های پایین بخش (باور / سیستم / تعهد) تغییر می‌کنند. ترتیب را با کشیدن ردیف‌ها یا پیکان‌ها تغییر دهید و «ذخیره ترتیب» را بزنید.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('settings/story') ?>"><?= admin_icon('type', 15) ?> متن‌های بخش</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('story/new') ?>"><?= admin_icon('plus', 16) ?> صحنه جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <?= admin_form_open(admin_url('story/reorder'), ['id' => 'order-form']) ?>
  <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($rows, 'id'))) ?>">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col" style="width:52px"></th><th scope="col">تصویر بشقاب</th><th scope="col">صحنه</th><th scope="col">زبانه</th><th scope="col">پیوند فیلم</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody data-sortable>
      <?php foreach ($rows as $i => $r): ?>
        <tr data-id="<?= $r['id'] ?>">
          <td class="nowrap">
            <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
            <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
            <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
          </td>
          <td><?= admin_thumb((string) $r['plate_image'], 'thumb thumb-lg') ?></td>
          <td><span class="cell-main"><?= e(strip_tags((string) ($r['title_fa'] ?: $r['title_en']))) ?></span><div class="cell-sub ltr"><?= e((string) ($r['en_line'] ?: $r['title_en'])) ?></div></td>
          <td><?= e($r['tab_fa'] ?: $r['tab_en'] ?: '—') ?></td>
          <td><?= $r['has_film_link'] ? admin_badge('دارد', 'info') : '<span class="muted">—</span>' ?></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('story/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="7" class="empty">صحنه‌ای تعریف نشده است.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <div class="pager">
    <span class="pager-info"><?= fa_num(count($rows)) ?> صحنه</span>
    <div class="pager-links">
      <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
      <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب</button><?php endif; ?>
    </div>
  </div>
  </form>
</div>
