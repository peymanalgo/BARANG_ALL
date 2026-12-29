<?php
/** @var array|null $row @var array $tags @var callable $can */
$canEdit = $can('services.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$tags = array_key_exists('tags', $old) ? (array) $old['tags'] : ($tags ?: []);
if (!$tags) {
    $tags = [['label_fa' => '', 'label_en' => '']];
}
$tagRow = function (string|int $i, array $t) use ($canEdit): void {
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>برچسب <span data-rep-num></span></legend>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del><?= admin_icon('trash', 14) ?></button>
      </div>
      <div class="grid grid-2">
        <?= admin_field(['name' => 'tags[' . $i . '][label_fa]', 'label' => 'برچسب (فارسی)', 'value' => $i === '__i__' ? '' : (string) ($t['label_fa'] ?? ''), 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'tags[' . $i . '][label_en]', 'label' => 'برچسب (انگلیسی)', 'value' => $i === '__i__' ? '' : (string) ($t['label_en'] ?? ''), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">عنوان انگلیسی کارت با فونت نمایشی و عنوان فارسی زیر آن نمایش داده می‌شود.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('services') ?>"><?= admin_icon('chevron-right', 14) ?> همه خدمات</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>کارت خدمت</h2></div>
      <div class="card-body">
        <?= admin_form_open($row ? admin_url('services/' . $row['id']) : admin_url('services'), ['id' => 'service-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'title_en', 'label' => 'عنوان (انگلیسی)', 'value' => $v('title_en'), 'dir' => 'ltr', 'required' => true, 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان (فارسی)', 'value' => $v('title_fa'), 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'desc_en', 'label' => 'توضیح کوتاه کارت (انگلیسی)', 'type' => 'textarea', 'value' => $v('desc_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true, 'rows' => 3]) ?>
          <?= admin_field(['name' => 'desc_fa', 'label' => 'توضیح کوتاه کارت (فارسی)', 'type' => 'textarea', 'value' => $v('desc_fa'), 'readonly' => !$canEdit, 'half' => true, 'rows' => 3]) ?>
          <div class="field">
            <div class="field-label"><label>برچسب‌های کارت</label></div>
            <p class="hint">در پایین کارت نمایش داده می‌شوند؛ ترتیب با پیکان‌ها تغییر می‌کند.</p>
            <div class="repeater" data-repeater>
              <div class="repeater-rows" data-rep-rows>
                <?php foreach ($tags as $i => $t) { $tagRow($i, (array) $t); } ?>
              </div>
              <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن برچسب</button><?php endif; ?></div>
              <template data-rep-template><?php $tagRow('__i__', []); ?></template>
            </div>
          </div>
          <?php if ($canEdit): ?>
          <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div>
          <?php endif; ?>
        </div>
        </form>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>متن دیالوگ «مشاهده بیشتر»</h2><span class="sub">هر خط یک پاراگراف</span></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'fa_text', 'label' => 'متن کامل (فارسی)', 'type' => 'textarea', 'value' => $v('fa_text'), 'rows' => 8, 'readonly' => !$canEdit, 'form' => 'service-form']) ?>
          <?= admin_field(['name' => 'en_text', 'label' => 'متن کامل (انگلیسی)', 'type' => 'textarea', 'value' => $v('en_text'), 'dir' => 'ltr', 'rows' => 8, 'readonly' => !$canEdit, 'form' => 'service-form']) ?>
          <?= admin_field(['name' => 'source_url', 'label' => 'نشانی منبع', 'type' => 'url', 'value' => $v('source_url'), 'readonly' => !$canEdit, 'form' => 'service-form', 'half' => true]) ?>
          <?= admin_field(['name' => 'source_name', 'label' => 'نام منبع', 'value' => $v('source_name'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'service-form', 'half' => true]) ?>
        </div>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>تصویر و تنظیمات</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'image', 'label' => 'تصویر کارت', 'type' => 'image', 'value' => $v('image'), 'readonly' => !$canEdit, 'form' => 'service-form', 'hint' => 'تصویر مربعی از هنر کلاژ؛ در سمت چپ کارت قرار می‌گیرد.']) ?>
          <?= admin_field(['name' => 'alt_fa', 'label' => 'متن جایگزین تصویر (فارسی)', 'value' => $v('alt_fa'), 'readonly' => !$canEdit, 'form' => 'service-form']) ?>
          <?= admin_field(['name' => 'alt_en', 'label' => 'متن جایگزین تصویر (انگلیسی)', 'value' => $v('alt_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'service-form']) ?>
          <?= admin_field(['name' => 'accent', 'label' => 'رنگ تاکید کارت', 'type' => 'color', 'value' => $v('accent', '#FBBA00'), 'readonly' => !$canEdit, 'form' => 'service-form', 'half' => true]) ?>
          <?= admin_field(['name' => 'service', 'label' => 'کلید خدمت', 'value' => $v('service'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'service-form', 'half' => true, 'hint' => 'حروف انگلیسی؛ مثال DTF']) ?>
          <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این خدمت در سایت', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit, 'form' => 'service-form']) ?>
        </div>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('services/' . $row['id'] . '/delete') ?>" data-confirm="این خدمت حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف خدمت</button></form>
    <?php endif; ?>
  </div>
</div>
