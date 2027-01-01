<?php
/** @var array|null $row @var array $pieces @var array $art @var array $worlds @var int|null $worldId @var array $bg @var array $layers @var int $nextCategory @var callable $can */
$canEdit = $can('hero.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$isNew = !$row;
$oldPieces = array_key_exists('pieces', $old) ? (array) $old['pieces'] : null;
$pieces = $oldPieces ?? ($pieces ?: []);
if (!$pieces) {
    $pieces = [['art_id' => '', 'x' => '50', 'y' => '50', 'rot' => '0', 'mx' => '50', 'my' => '50']];
}
$options = [];
$dataImg = [];
foreach ($art as $a) {
    $options[(string) $a['id']] = fa_num((int) $a['id']) . ' — ' . basename((string) $a['file']);
    $dataImg[(string) $a['id']] = media_url((string) $a['file']);
}
$pieceRow = function (string|int $i, array $p) use ($canEdit, $options, $dataImg): void {
    $g = static fn (string $k): string => $i === '__i__' ? '' : (string) ($p[$k] ?? '');
    // the repeater sits outside the <form id="scene-form"> element: every piece control is bound to it explicitly
    $f = ['readonly' => !$canEdit, 'form' => 'scene-form'];
    ?>
    <fieldset class="rep-row piece-row" data-rep-row data-piece-row data-rep-index="<?= h((string) $i) ?>">
      <legend>قطعه <span data-rep-num></span> <img class="piece-thumb" data-piece-thumb alt="" hidden></legend>
      <?php if ($canEdit): ?>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up title="بالا" aria-label="بالا"><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down title="پایین" aria-label="پایین"><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del title="حذف قطعه" aria-label="حذف قطعه"><?= admin_icon('trash', 14) ?></button>
      </div>
      <?php endif; ?>
      <div class="grid piece-grid">
        <div class="field field-two">
          <div class="field-label"><span>هنر (تصویر قطعه)</span></div>
          <span class="sel"><select class="input" name="pieces[<?= h((string) $i) ?>][art_id]" data-k="art_id" aria-label="هنر (تصویر قطعه)" form="scene-form"<?= $canEdit ? '' : ' disabled' ?> required>
            <option value="">— انتخاب کنید —</option>
            <?php foreach ($options as $oid => $ol): $oid = (string) $oid; ?><option value="<?= h($oid) ?>" data-img="<?= h($dataImg[$oid]) ?>"<?= $g('art_id') === $oid ? ' selected' : '' ?>><?= h($ol) ?></option><?php endforeach; ?>
          </select><span class="sel-text" aria-hidden="true"><?= h($g('art_id') !== '' ? ($options[$g('art_id')] ?? '') : '— انتخاب کنید —') ?></span></span>
        </div>
        <?= admin_field($f + ['name' => 'pieces[' . $i . '][x]', 'label' => 'موقعیت افقی %', 'type' => 'number', 'step' => '0.5', 'min' => -100, 'max' => 100, 'value' => $g('x') === '' ? '50' : $g('x'), 'attrs' => 'data-k="x"', 'required' => true]) ?>
        <?= admin_field($f + ['name' => 'pieces[' . $i . '][y]', 'label' => 'موقعیت عمودی %', 'type' => 'number', 'step' => '0.5', 'min' => -100, 'max' => 100, 'value' => $g('y') === '' ? '50' : $g('y'), 'attrs' => 'data-k="y"', 'required' => true]) ?>
        <?= admin_field($f + ['name' => 'pieces[' . $i . '][rot]', 'label' => 'چرخش (درجه)', 'type' => 'number', 'step' => '1', 'min' => -180, 'max' => 180, 'value' => $g('rot') === '' ? '0' : $g('rot'), 'attrs' => 'data-k="rot"']) ?>
        <?= admin_field($f + ['name' => 'pieces[' . $i . '][mx]', 'label' => 'موبایل — افقی %', 'type' => 'number', 'step' => '0.5', 'min' => -100, 'max' => 100, 'value' => $g('mx') === '' ? '50' : $g('mx'), 'attrs' => 'data-k="mx"', 'half' => true]) ?>
        <?= admin_field($f + ['name' => 'pieces[' . $i . '][my]', 'label' => 'موبایل — عمودی %', 'type' => 'number', 'step' => '0.5', 'min' => -100, 'max' => 100, 'value' => $g('my') === '' ? '50' : $g('my'), 'attrs' => 'data-k="my"', 'half' => true]) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">هر صحنه یک چیدمان از قطعه‌ها است. موقعیت‌ها درصدی از ابعاد صحنه‌اند (۰٪ لبه/بالا، ۵۰٪ وسط، ۱۰۰٪ لبه/پایین) و مرکز هر قطعه را مشخص می‌کنند. پیش‌نمایش زنده پایین صفحه با تغییر فیلدها به‌روز می‌شود.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('hero') ?>"><?= admin_icon('chevron-right', 14) ?> همه دنیاها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مشخصات صحنه</h2></div>
      <div class="card-body">
        <?= admin_form_open($row ? admin_url('hero/scenes/' . $row['id']) : admin_url('hero/scenes'), ['id' => 'scene-form']) ?>
        <div class="form">
          <?php $wopts = []; foreach ($worlds as $w) { $wopts[(string) $w['id']] = ($w['name_fa'] ?: $w['name_en']) . ' — ' . $w['name_en']; } ?>
          <?= admin_field(['name' => 'world_id', 'label' => 'دنیا', 'type' => 'select', 'options' => $wopts, 'value' => $row ? (string) $row['world_id'] : (string) $worldId, 'readonly' => !$canEdit, 'half' => true, 'required' => true]) ?>
          <?= admin_field(['name' => 'category', 'label' => 'دسته (شماره)', 'type' => 'number', 'min' => 0, 'max' => 99, 'value' => $row ? (string) $row['category'] : (string) $nextCategory, 'readonly' => !$canEdit, 'half' => true, 'hint' => 'صحنه‌هایی با یک شماره دسته در فهرست «انتخاب ترکیب» زیر یک عنوان می‌آیند.']) ?>
          <?= admin_field(['name' => 'arrangement', 'label' => 'عنوان چیدمان', 'tri' => true, 'value' => ['fa' => $v('arrangement_fa'), 'en' => $v('arrangement_en'), 'es' => $v('arrangement_es')], 'readonly' => !$canEdit, 'hint' => 'نام این چیدمان در فهرست انتخاب ترکیب، به سه زبان.']) ?>
          <?= admin_field(['name' => 'layer', 'label' => 'لایه', 'type' => 'select', 'options' => $layers, 'value' => $row ? (string) $row['layer'] : '0', 'readonly' => !$canEdit, 'half' => true, 'hint' => 'در هر دسته می‌توان دو چیدمان داشت: لایه اصلی و لایه دوم.']) ?>
          <?= admin_field(['name' => 'color', 'label' => 'رنگ صحنه', 'type' => 'color', 'value' => $v('color', '#0C286E'), 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'has_edge', 'label' => 'نمایش لبه (قاب اضافی دور صحنه)', 'type' => 'checkbox', 'value' => $row ? (string) $row['has_edge'] : '0', 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این صحنه در کلاژ', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit]) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره صحنه و قطعه‌ها</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>قطعه‌های کلاژ</h2><span class="sub">ترتیب ردیف‌ها = ترتیب لایه‌بندی</span></div>
      <div class="card-body">
        <div class="repeater" data-repeater data-pieces data-rep-max="9" data-rep-max-text="هر صحنه حداکثر ۹ قطعه دارد؛ ابتدا یکی از قطعه‌ها را حذف کنید.">
          <div class="repeater-rows" data-rep-rows>
            <?php foreach ($pieces as $i => $p) { $pieceRow($i, (array) $p); } ?>
          </div>
          <div class="repeater-foot">
            <?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن قطعه</button><?php endif; ?>
            <span class="hint">حداکثر ۹ قطعه در هر صحنه.</span>
          </div>
          <template data-rep-template><?php $pieceRow('__i__', []); ?></template>
        </div>
        <p class="hint mt">فیلدهای این بخش همراه با دکمه «ذخیره صحنه و قطعه‌ها» ذخیره می‌شوند.</p>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>پیش‌نمایش چیدمان</h2><span class="sub">دسکتاپ</span></div>
      <div class="card-body">
        <div class="collage-preview" data-collage-preview aria-hidden="true"></div>
        <p class="hint">شبیه‌سازی تقریبی موقعیت مرکز قطعه‌ها است؛ اندازه نهایی قطعه‌ها در سایت با نسبت تصویر و فاصله از مرکز تعیین می‌شود.</p>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>پس‌زمینه میراث</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'heritage', 'label' => 'این صحنه پس‌زمینه میراث دارد', 'type' => 'checkbox', 'value' => $row ? (string) $row['heritage'] : '0', 'readonly' => !$canEdit, 'form' => 'scene-form']) ?>
          <?= admin_field(['name' => 'bg', 'label' => 'تصویر پس‌زمینه میراث', 'type' => 'select', 'options' => $bg, 'value' => $row ? (string) $row['bg'] : '', 'readonly' => !$canEdit, 'form' => 'scene-form', 'hint' => 'تصاویر میراث در «متن‌های بخش» قابل تعویض هستند.']) ?>
          <?= admin_field(['name' => 'scene_image', 'id' => 'scene-image', 'label' => 'تصویر پس‌زمینه اختصاصی صحنه', 'value' => $v('scene_image'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'scene-form', 'attrs' => 'data-media-input data-media-multi', 'placeholder' => '/media/…', 'hint' => 'اختیاری. اگر خالی باشد از «تصویر پیش‌فرض صحنه» دنیا استفاده می‌شود. چند تصویر: هر بار «رسانه‌ها» تصویر تازه را به انتهای فهرست اضافه می‌کند (جداکننده کاما).']) ?>
          <?php if ($canEdit): ?>
          <?php $sceneImages = array_filter(array_map('trim', explode(',', $v('scene_image'))), static fn (string $p) => $p !== ''); ?>
          <div class="field"><div class="field-label"><span class="hint">برای فیلد بالا: انتخاب از کتابخانه یا آپلود فایل جدید</span></div><?= admin_media_buttons('#scene-image') ?><div class="media-preview" data-media-preview><?= implode('', array_map('admin_media_preview', $sceneImages)) ?></div></div>
          <?php endif; ?>
        </div>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('hero/scenes/' . $row['id'] . '/delete') ?>" data-confirm="این صحنه همراه با قطعه‌هایش حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف صحنه</button></form>
    <?php endif; ?>
  </div>
</div>
