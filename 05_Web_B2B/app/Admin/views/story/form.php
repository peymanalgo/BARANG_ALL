<?php
/** @var array|null $row @var array $values @var callable $can */
$canEdit = $can('story.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$values = array_key_exists('values', $old) ? (array) $old['values'] : ($values ?: [['name_fa' => '', 'name_en' => '', 'desc_fa' => '', 'desc_en' => '', 'color' => '']]);
$valRow = function (string|int $i, array $t) use ($canEdit): void {
    $f = ['readonly' => !$canEdit, 'form' => 'story-form'];
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>مقدار <span data-rep-num></span></legend>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del><?= admin_icon('trash', 14) ?></button>
      </div>
      <div class="grid grid-3">
        <?= admin_field($f + ['name' => 'values[' . $i . '][name_fa]', 'label' => 'عنوان (فارسی)', 'value' => $i === '__i__' ? '' : (string) ($t['name_fa'] ?? '')]) ?>
        <?= admin_field($f + ['name' => 'values[' . $i . '][name_en]', 'label' => 'عنوان (انگلیسی)', 'value' => $i === '__i__' ? '' : (string) ($t['name_en'] ?? ''), 'dir' => 'ltr']) ?>
        <?= admin_field($f + ['name' => 'values[' . $i . '][color]', 'label' => 'رنگ', 'type' => 'color', 'value' => $i === '__i__' ? '#447E32' : (string) ($t['color'] ?: '#447E32')]) ?>
        <?= admin_field($f + ['name' => 'values[' . $i . '][desc_fa]', 'label' => 'توضیح (فارسی)', 'type' => 'textarea', 'rows' => 2, 'value' => $i === '__i__' ? '' : (string) ($t['desc_fa'] ?? ''), 'half' => true]) ?>
        <?= admin_field($f + ['name' => 'values[' . $i . '][desc_en]', 'label' => 'توضیح (انگلیسی)', 'type' => 'textarea', 'rows' => 2, 'dir' => 'ltr', 'value' => $i === '__i__' ? '' : (string) ($t['desc_en'] ?? ''), 'half' => true]) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">هر صحنه شامل عنوان، متن کوتاه، بشقاب تصویری، متن معرفی و چند «مقدار» است.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('story') ?>"><?= admin_icon('chevron-right', 14) ?> همه صحنه‌ها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>متن‌های صحنه</h2></div>
      <div class="card-body">
        <?= admin_form_open($row ? admin_url('story/' . $row['id']) : admin_url('story'), ['id' => 'story-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'index_fa', 'label' => 'شماره صحنه', 'value' => $v('index_fa'), 'required' => true, 'readonly' => !$canEdit, 'half' => true, 'hint' => 'مثال ۰۱']) ?>
          <?= admin_field(['name' => 'index_en', 'label' => 'شماره صحنه (انگلیسی)', 'value' => $v('index_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'index_label_fa', 'label' => 'برچسب شماره (فارسی)', 'value' => $v('index_label_fa'), 'readonly' => !$canEdit, 'half' => true, 'hint' => 'مثال: باور']) ?>
          <?= admin_field(['name' => 'index_label_en', 'label' => 'برچسب شماره (انگلیسی)', 'value' => $v('index_label_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان صحنه (فارسی)', 'type' => 'html', 'value' => $v('title_fa'), 'rows' => 2, 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'title_en', 'label' => 'عنوان صحنه (انگلیسی)', 'type' => 'html', 'dir' => 'ltr', 'rows' => 2, 'value' => $v('title_en'), 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'en_line', 'label' => 'سطر انگلیسی زیر عنوان', 'value' => $v('en_line'), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'small_fa', 'label' => 'متن کوتاه (فارسی)', 'type' => 'textarea', 'rows' => 3, 'value' => $v('small_fa'), 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'small_en', 'label' => 'متن کوتاه (انگلیسی)', 'type' => 'textarea', 'rows' => 3, 'dir' => 'ltr', 'value' => $v('small_en'), 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'intro_fa', 'label' => 'متن معرفی (فارسی)', 'type' => 'html', 'rows' => 6, 'value' => $v('intro_fa'), 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'intro_en', 'label' => 'متن معرفی (انگلیسی)', 'type' => 'html', 'rows' => 6, 'dir' => 'ltr', 'value' => $v('intro_en'), 'readonly' => !$canEdit]) ?>
          <?php if ($canEdit): ?>
          <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div>
          <?php endif; ?>
        </div>
        </form>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>مقادیر صحنه</h2><span class="sub">فهرست کوتاه کنار متن صحنه</span></div>
      <div class="card-body">
        <div class="repeater" data-repeater>
          <div class="repeater-rows" data-rep-rows>
            <?php foreach ($values as $i => $t) { $valRow($i, (array) $t); } ?>
          </div>
          <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن مقدار</button><?php endif; ?></div>
          <template data-rep-template><?php $valRow('__i__', []); ?></template>
        </div>
        <p class="hint mt">فیلدهای این بخش همراه با دکمه «ذخیره» در فرم بالا ذخیره می‌شوند.</p>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>بشقاب تصویری</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'plate_image', 'label' => 'تصویر بشقاب', 'type' => 'image', 'value' => $v('plate_image'), 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'plate_alt', 'label' => 'متن جایگزین تصویر', 'value' => $v('plate_alt'), 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'plate_label_fa', 'label' => 'برچسب بشقاب (فارسی)', 'value' => $v('plate_label_fa'), 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'plate_label_en', 'label' => 'برچسب بشقاب (انگلیسی)', 'value' => $v('plate_label_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'plate_caption', 'label' => 'زیرنویس بشقاب', 'value' => $v('plate_caption'), 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'caption', 'label' => 'کپشن (متن پنهان تصویر)', 'type' => 'textarea', 'value' => $v('caption'), 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>زبانه و تنظیمات</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'tab_fa', 'label' => 'عنوان زبانه (فارسی)', 'value' => $v('tab_fa'), 'readonly' => !$canEdit, 'form' => 'story-form', 'half' => true]) ?>
          <?= admin_field(['name' => 'tab_en', 'label' => 'عنوان زبانه (انگلیسی)', 'value' => $v('tab_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'story-form', 'half' => true]) ?>
          <?= admin_field(['name' => 'concept', 'label' => 'شناسه مفهومی بشقاب', 'value' => $v('concept'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'story-form', 'half' => true, 'hint' => 'اختیاری؛ اگر خالی باشد شماره ترتیب استفاده می‌شود.']) ?>
          <?= admin_field(['name' => 'has_film_link', 'label' => 'نمایش پیوند «مشاهده فیلم برند» در این صحنه', 'type' => 'checkbox', 'value' => $row ? (string) $row['has_film_link'] : '0', 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این صحنه در سایت', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
        </div>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('story/' . $row['id'] . '/delete') ?>" data-confirm="این صحنه حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف صحنه</button></form>
    <?php endif; ?>
  </div>
</div>
