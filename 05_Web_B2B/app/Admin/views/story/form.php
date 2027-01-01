<?php
/** @var array|null $row @var array $values @var callable $can */
$canEdit = $can('story.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$values = array_key_exists('values', $old) ? (array) $old['values'] : ($values ?: [[]]);
$valRow = function (string|int $i, array $t) use ($canEdit): void {
    $f = ['readonly' => !$canEdit, 'form' => 'story-form'];
    // rows loaded from the database carry name_fa/…; rows re-filled after a failed save carry name[fa]/…
    $name = is_array($t['name'] ?? null) ? $t['name'] : $t;
    $desc = is_array($t['desc'] ?? null) ? $t['desc'] : $t;
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>مقدار <span data-rep-num></span></legend>
      <?php if ($canEdit): ?>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up title="بالا" aria-label="بالا"><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down title="پایین" aria-label="پایین"><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del title="حذف" aria-label="حذف مقدار"><?= admin_icon('trash', 14) ?></button>
      </div>
      <?php endif; ?>
      <div class="grid grid-3">
        <?= admin_field($f + ['name' => 'values[' . $i . '][name]', 'label' => 'عنوان', 'bi' => true, 'value' => $i === '__i__' ? '' : ['fa' => (string) ($name['fa'] ?? $name['name_fa'] ?? ''), 'en' => (string) ($name['en'] ?? $name['name_en'] ?? ''), 'es' => (string) ($name['es'] ?? $name['name_es'] ?? '')], 'maxlength' => 100]) ?>
        <?= admin_field($f + ['name' => 'values[' . $i . '][color]', 'label' => 'رنگ', 'type' => 'color', 'value' => $i === '__i__' ? '#447E32' : (string) (($t['color'] ?? '') ?: '#447E32')]) ?>
        <?= admin_field($f + ['name' => 'values[' . $i . '][desc]', 'label' => 'توضیح', 'bi' => true, 'value' => $i === '__i__' ? '' : ['fa' => (string) ($desc['fa'] ?? $desc['desc_fa'] ?? ''), 'en' => (string) ($desc['en'] ?? $desc['desc_en'] ?? ''), 'es' => (string) ($desc['es'] ?? $desc['desc_es'] ?? '')], 'maxlength' => 300]) ?>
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
          <?= admin_field(['name' => 'index_en', 'label' => 'شماره صحنه (انگلیسی)', 'value' => $v('index_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true, 'maxlength' => 60]) ?>
          <?= admin_field(['name' => 'index_es', 'label' => 'شماره صحنه (اسپانیایی)', 'value' => $v('index_es'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true, 'maxlength' => 60]) ?>
          <?= admin_field(['name' => 'index_label', 'label' => 'برچسب شماره', 'tri' => true, 'value' => ['fa' => $v('index_label_fa'), 'en' => $v('index_label_en'), 'es' => $v('index_label_es')], 'readonly' => !$canEdit, 'hint' => 'مثال: باور']) ?>
          <?= admin_field(['name' => 'title', 'label' => 'عنوان صحنه', 'type' => 'html', 'tri' => true, 'rows' => 2, 'value' => ['fa' => $v('title_fa'), 'en' => $v('title_en'), 'es' => $v('title_es')], 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'en_line', 'label' => 'سطر انگلیسی زیر عنوان', 'value' => $v('en_line'), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'small', 'label' => 'متن کوتاه', 'type' => 'textarea', 'tri' => true, 'rows' => 3, 'value' => ['fa' => $v('small_fa'), 'en' => $v('small_en'), 'es' => $v('small_es')], 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'intro', 'label' => 'متن معرفی', 'type' => 'html', 'tri' => true, 'rows' => 6, 'value' => ['fa' => $v('intro_fa'), 'en' => $v('intro_en'), 'es' => $v('intro_es')], 'readonly' => !$canEdit]) ?>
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
          <?= admin_field(['name' => 'plate_label', 'label' => 'برچسب بشقاب', 'tri' => true, 'value' => ['fa' => $v('plate_label_fa'), 'en' => $v('plate_label_en'), 'es' => $v('plate_label_es')], 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'plate_caption', 'label' => 'زیرنویس بشقاب', 'value' => $v('plate_caption'), 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
          <?= admin_field(['name' => 'caption', 'label' => 'توضیح پنهان تصویر (برای صفحه‌خوان‌ها)', 'type' => 'textarea', 'plain' => true, 'value' => $v('caption'), 'readonly' => !$canEdit, 'form' => 'story-form', 'maxlength' => 1000, 'hint' => 'دیده نمی‌شود؛ صفحه‌خوان‌ها آن را بعد از متن جایگزین تصویر می‌خوانند.']) ?>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>زبانه و تنظیمات</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'tab', 'label' => 'عنوان زبانه', 'tri' => true, 'value' => ['fa' => $v('tab_fa'), 'en' => $v('tab_en'), 'es' => $v('tab_es')], 'readonly' => !$canEdit, 'form' => 'story-form']) ?>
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
