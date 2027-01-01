<?php
/** Topic editor next to the knowledge tree. @var array $editor @var callable $can */
$canEdit = $can('knowledge.edit');
$row = $editor['row'];
$isNew = $row === null;
$reading = $editor['reading'];
$references = $editor['references'];
$allTerms = $editor['allTerms'];
$text = static fn (string $s): string => \App\Core\Sanitize::text($s);
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$heading = $isNew ? 'موضوع جدید' : ($text((string) ($row['title_fa'] ?: $row['title_en'])) ?: (string) $row['id']);
$termOptions = [];
foreach ($allTerms as $t) {
    $own = $row && $t['topic_id'] === $row['id'];
    $label = ($row && !$own ? '[' . $text((string) ($t['topic_fa'] ?: $t['topic_en'])) . '] ' : '') . ($text((string) ($t['title_fa'] ?: $t['title_en'])) ?: $text((string) $t['title_en']));
    $termOptions[(string) $t['id']] = ($own ? '★ ' : '') . mb_substr($label, 0, 90);
}
// the repeaters sit outside the <form id="topic-form"> element: every control of them is bound to it explicitly
$f = ['readonly' => !$canEdit, 'form' => 'topic-form'];
$readRow = function (string|int $i, array $r) use ($f, $termOptions, $canEdit): void {
    $g = static fn (string $k): string => $i === '__i__' ? '' : (string) ($r[$k] ?? '');
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>پیوند مطالعه <span data-rep-num></span></legend>
      <?php if ($canEdit): ?>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up title="بالا" aria-label="بالا"><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down title="پایین" aria-label="پایین"><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del title="حذف" aria-label="حذف ردیف"><?= admin_icon('trash', 14) ?></button>
      </div>
      <?php endif; ?>
      <div class="grid grid-3">
        <?= admin_field($f + ['name' => 'reading[' . $i . '][target]', 'label' => 'شاخص مقصد', 'type' => 'select', 'options' => $termOptions, 'value' => $g('target'), 'placeholder' => '— انتخاب کنید —', 'two' => true, 'hint' => 'شاخصی از هر موضوع که با کلیک باز می‌شود (★ شاخص‌های همین موضوع).']) ?>
        <?= admin_field($f + ['name' => 'reading[' . $i . ']', 'label' => 'عنوان پیوند', 'bi' => true, 'value' => ['fa' => $g('fa'), 'en' => $g('en'), 'es' => $g('es')]]) ?>
      </div>
    </fieldset>
    <?php
};
$refRow = function (string|int $i, array $r) use ($f, $canEdit): void {
    $g = static fn (string $k): string => $i === '__i__' ? '' : (string) ($r[$k] ?? '');
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>منبع <span data-rep-num></span></legend>
      <?php if ($canEdit): ?>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up title="بالا" aria-label="بالا"><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down title="پایین" aria-label="پایین"><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del title="حذف" aria-label="حذف ردیف"><?= admin_icon('trash', 14) ?></button>
      </div>
      <?php endif; ?>
      <div class="grid grid-3">
        <?= admin_field($f + ['name' => 'references[' . $i . '][url]', 'label' => 'نشانی منبع', 'type' => 'url', 'value' => $g('url'), 'dir' => 'ltr', 'required' => true, 'two' => true]) ?>
        <?= admin_field($f + ['name' => 'references[' . $i . ']', 'label' => 'عنوان منبع', 'bi' => true, 'value' => ['fa' => $g('fa'), 'en' => $g('en'), 'es' => $g('es')]]) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="keditor">
  <?= admin_alerts() ?>
  <div class="card">
    <div class="card-head">
      <h2><span class="ktree-icon"><?= admin_icon('book', 15) ?></span><span class="ktree-title" dir="auto"><?= h($heading) ?></span><?= $isNew ? admin_badge('جدید', 'gold') : ($row['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light')) ?></h2>
      <?php if (!$isNew && $canEdit): ?>
      <form method="post" action="<?= admin_url('knowledge/' . $row['id'] . '/delete') ?>" data-confirm="موضوع «<?= h($heading) ?>» همراه با همهٔ شاخص‌هایش حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger btn-sm" type="submit"><?= admin_icon('trash', 14) ?> حذف موضوع</button></form>
      <?php endif; ?>
    </div>
    <div class="card-body">
      <?= admin_form_open($isNew ? admin_url('knowledge') : admin_url('knowledge/' . $row['id']), ['id' => 'topic-form']) ?>
      <div class="form">
        <?php if ($isNew): ?>
          <?= admin_field(['name' => 'id', 'label' => 'شناسه موضوع', 'value' => $v('id'), 'dir' => 'ltr', 'required' => true, 'readonly' => !$canEdit, 'hint' => 'حروف کوچک انگلیسی، عدد و خط تیره؛ در نشانی صفحه استفاده می‌شود. مثال kb-print']) ?>
        <?php else: ?>
          <div class="field"><div class="field-label"><label>شناسه موضوع</label></div><input class="input" value="<?= h((string) $row['id']) ?>" dir="ltr" readonly></div>
        <?php endif; ?>
        <?= admin_field(['name' => 'title', 'label' => 'عنوان موضوع', 'type' => 'html', 'tri' => true, 'required_en' => true, 'value' => ['fa' => $v('title_fa'), 'en' => $v('title_en'), 'es' => $v('title_es')], 'rows' => 1, 'readonly' => !$canEdit, 'hint' => 'فارسی و انگلیسی الزامی است. برای اصطلاحات انگلیسی داخل عنوان فارسی، متن انگلیسی را انتخاب کنید و دکمه «EN» ویرایشگر را بزنید.']) ?>
        <?= admin_field(['name' => 'article', 'label' => 'متن مقاله', 'type' => 'html', 'tri' => true, 'value' => ['fa' => $v('article_fa'), 'en' => $v('article_en'), 'es' => $v('article_es')], 'rows' => 14, 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این موضوع در دانشنامه', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit]) ?>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره موضوع</button></div><?php endif; ?>
      </div>
      </form>
    </div>
  </div>

  <?php if ($isNew): ?>
  <div class="card">
    <div class="card-body"><p class="hint">«مطالعه مرتبط»، منابع و برچسب‌ها پس از ساخته‌شدن موضوع قابل ویرایش‌اند؛ اکنون فقط عنوان و متن مقاله را ذخیره کنید.</p></div>
  </div>
  <?php else: ?>
  <div class="card">
    <div class="card-head"><h2>مطالعه مرتبط</h2><span class="sub">پیوندهای «مفاهیم مرتبط» زیر مقاله</span></div>
    <div class="card-body">
      <div class="repeater" data-repeater>
        <div class="repeater-rows" data-rep-rows>
          <?php foreach ($reading as $i => $r) { $readRow($i, (array) $r); } ?>
        </div>
        <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن پیوند</button><?php endif; ?></div>
        <template data-rep-template><?php $readRow('__i__', []); ?></template>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>منابع</h2><span class="sub">فهرست پیوندهای بیرونی پایین مقاله</span></div>
    <div class="card-body">
      <div class="repeater" data-repeater>
        <div class="repeater-rows" data-rep-rows>
          <?php foreach ($references as $i => $r) { $refRow($i, (array) $r); } ?>
        </div>
        <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن منبع</button><?php endif; ?></div>
        <template data-rep-template><?php $refRow('__i__', []); ?></template>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>برچسب‌ها و تنظیمات</h2></div>
    <div class="card-body">
      <div class="form">
        <?= admin_field($f + ['name' => 'reading_label', 'label' => 'عنوان بخش مطالعه', 'tri' => true, 'value' => ['fa' => $v('reading_label_fa'), 'en' => $v('reading_label_en'), 'es' => $v('reading_label_es')]]) ?>
        <?= admin_field($f + ['name' => 'references_label', 'label' => 'عنوان بخش منابع', 'tri' => true, 'value' => ['fa' => $v('references_label_fa'), 'en' => $v('references_label_en'), 'es' => $v('references_label_es')]]) ?>
        <?= admin_field($f + ['name' => 'index_note', 'label' => 'یادداشت فهرست شاخص‌ها', 'type' => 'textarea', 'tri' => true, 'plain' => true, 'rows' => 2, 'value' => ['fa' => $v('index_note_fa'), 'en' => $v('index_note_en'), 'es' => $v('index_note_es')]]) ?>
        <p class="hint">برچسب‌های خالی، از متن پیش‌فرض بخش («متن‌های بخش») استفاده می‌کنند.</p>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit" form="topic-form"><?= admin_icon('check') ?> ذخیره موضوع</button></div><?php endif; ?>
      </div>
    </div>
  </div>
  <?php endif; ?>
</div>
