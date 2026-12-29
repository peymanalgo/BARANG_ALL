<?php
/** @var array|null $row @var array $buttons @var array $styles @var array $services @var callable $can */
$canEdit = $can('partnership.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$buttonsOld = array_key_exists('buttons', $old) ? (array) $old['buttons'] : null;
$buttons = $buttonsOld ?? ($buttons ?: []);
if (!$buttons) {
    $buttons = [['label_fa' => '', 'label_en' => '', 'style' => 'out', 'service' => '']];
}
$serviceOptions = ['' => '— بدون محور خدمت —'];
foreach ($services as $s) {
    if ((string) $s['service'] !== '') {
        $serviceOptions[(string) $s['service']] = (string) $s['service'] . ' — ' . \App\Core\Sanitize::text((string) ($s['title_fa'] ?: $s['title_en']));
    }
}
$f = ['readonly' => !$canEdit, 'form' => 'route-form'];
$btnRow = function (string|int $i, array $b) use ($f, $styles, $serviceOptions): void {
    $g = static fn (string $k, string $d = ''): string => $i === '__i__' ? $d : (string) ($b[$k] ?? $d);
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>دکمه <span data-rep-num></span></legend>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del><?= admin_icon('trash', 14) ?></button>
      </div>
      <div class="grid grid-4">
        <?= admin_field($f + ['name' => 'buttons[' . $i . '][label_fa]', 'label' => 'متن دکمه (فارسی)', 'value' => $g('label_fa'), 'required' => true, 'two' => true]) ?>
        <?= admin_field($f + ['name' => 'buttons[' . $i . '][label_en]', 'label' => 'متن دکمه (انگلیسی)', 'value' => $g('label_en'), 'dir' => 'ltr', 'two' => true]) ?>
        <?= admin_field($f + ['name' => 'buttons[' . $i . '][style]', 'label' => 'سبک دکمه', 'type' => 'select', 'options' => $styles, 'value' => $g('style', 'out')]) ?>
        <?= admin_field($f + ['name' => 'buttons[' . $i . '][service]', 'label' => 'محور خدمت (فرم)', 'type' => 'select', 'options' => $serviceOptions, 'value' => $g('service'), 'hint' => 'فرم همکاری با این محور باز می‌شود.']) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">برچسب بالای هر مسیر (مثل «۰۱ / همکاران چاپ») و عنوان و توضیح آن در بخش همکاری نمایش داده می‌شود.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('partnership') ?>"><?= admin_icon('chevron-right', 14) ?> همه مسیرها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مسیر همکاری</h2></div>
      <div class="card-body">
        <?= admin_form_open($row ? admin_url('partnership/' . $row['id']) : admin_url('partnership'), ['id' => 'route-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'label_fa', 'label' => 'برچسب مسیر (فارسی)', 'value' => $v('label_fa'), 'required' => true, 'readonly' => !$canEdit, 'half' => true, 'hint' => 'مثال: ۰۱ / همکاران چاپ']) ?>
          <?= admin_field(['name' => 'label_en', 'label' => 'برچسب مسیر (انگلیسی)', 'value' => $v('label_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان (فارسی)', 'value' => $v('title_fa'), 'required' => true, 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'title_en', 'label' => 'عنوان (انگلیسی)', 'value' => $v('title_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'desc_fa', 'label' => 'توضیح (فارسی)', 'type' => 'textarea', 'rows' => 4, 'value' => $v('desc_fa'), 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'desc_en', 'label' => 'توضیح (انگلیسی)', 'type' => 'textarea', 'rows' => 4, 'dir' => 'ltr', 'value' => $v('desc_en'), 'readonly' => !$canEdit]) ?>
          <?= admin_field($f + ['name' => 'enabled', 'label' => 'نمایش این مسیر در سایت', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1']) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>دکمه‌های درخواست همکاری</h2><span class="sub">فهرست کوتاه زیر هر مسیر</span></div>
      <div class="card-body">
        <div class="repeater" data-repeater>
          <div class="repeater-rows" data-rep-rows>
            <?php foreach ($buttons as $i => $b) { $btnRow($i, (array) $b); } ?>
          </div>
          <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن دکمه</button><?php endif; ?></div>
          <template data-rep-template><?php $btnRow('__i__', []); ?></template>
        </div>
        <p class="hint mt">فیلدهای این بخش همراه با دکمه «ذخیره» ذخیره می‌شوند. متن انگلیسی دکمه، در حالت انگلیسی سایت نمایش داده می‌شود.</p>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('partnership/' . $row['id'] . '/delete') ?>" data-confirm="این مسیر همراه با دکمه‌هایش حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف مسیر</button></form>
    <?php endif; ?>
  </div>
</div>
