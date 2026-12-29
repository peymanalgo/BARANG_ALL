<?php
/** @var array|null $row @var array $reading @var array $references @var array $terms @var array $allTerms @var callable $can */
$canEdit = $can('knowledge.edit');
$isNew = !$row;
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$readingOld = array_key_exists('reading', $old) ? (array) $old['reading'] : null;
$reading = $readingOld ?? ($reading ?: []);
$refOld = array_key_exists('references', $old) ? (array) $old['references'] : null;
$references = $refOld ?? ($references ?: []);
$termOptions = [];
$text = static fn (string $s): string => \App\Core\Sanitize::text($s);
foreach ($allTerms as $t) {
    $own = $row && $t['topic_id'] === $row['id'];
    $label = ($row && !$own ? '[' . $text((string) ($t['topic_fa'] ?: $t['topic_en'])) . '] ' : '') . ($text((string) ($t['title_fa'] ?: $t['title_en'])) ?: $text((string) $t['title_en']));
    $termOptions[(string) $t['id']] = ($own ? '★ ' : '') . mb_substr($label, 0, 90);
}
$f = ['readonly' => !$canEdit, 'form' => 'topic-form'];
$readRow = function (string|int $i, array $r) use ($f, $termOptions): void {
    $g = static fn (string $k): string => $i === '__i__' ? '' : (string) ($r[$k] ?? '');
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>پیوند مطالعه <span data-rep-num></span></legend>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del><?= admin_icon('trash', 14) ?></button>
      </div>
      <div class="grid grid-3">
        <?= admin_field($f + ['name' => 'reading[' . $i . '][target]', 'label' => 'اصطلاح مقصد', 'type' => 'select', 'options' => $termOptions, 'value' => $g('target'), 'placeholder' => '— انتخاب کنید —', 'two' => true, 'hint' => 'اصطلاحی از هر موضوع که با کلیک باز می‌شود (★ اصطلاحات همین موضوع).']) ?>
        <?= admin_field($f + ['name' => 'reading[' . $i . '][fa]', 'label' => 'عنوان پیوند (فارسی)', 'value' => $g('fa')]) ?>
        <?= admin_field($f + ['name' => 'reading[' . $i . '][en]', 'label' => 'عنوان پیوند (انگلیسی)', 'value' => $g('en'), 'dir' => 'ltr']) ?>
      </div>
    </fieldset>
    <?php
};
$refRow = function (string|int $i, array $r) use ($f): void {
    $g = static fn (string $k): string => $i === '__i__' ? '' : (string) ($r[$k] ?? '');
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>منبع <span data-rep-num></span></legend>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del><?= admin_icon('trash', 14) ?></button>
      </div>
      <div class="grid grid-3">
        <?= admin_field($f + ['name' => 'references[' . $i . '][url]', 'label' => 'نشانی منبع', 'type' => 'url', 'value' => $g('url'), 'dir' => 'ltr', 'required' => true]) ?>
        <?= admin_field($f + ['name' => 'references[' . $i . '][fa]', 'label' => 'عنوان منبع (فارسی)', 'value' => $g('fa')]) ?>
        <?= admin_field($f + ['name' => 'references[' . $i . '][en]', 'label' => 'عنوان منبع (انگلیسی)', 'value' => $g('en'), 'dir' => 'ltr']) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">عنوان موضوع در فهرست دانشنامه و مرورگر نمایش داده می‌شود. برای اصطلاحات انگلیسی داخل عنوان فارسی، متن انگلیسی را انتخاب کنید و دکمه «EN» ویرایشگر را بزنید.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('knowledge') ?>"><?= admin_icon('chevron-right', 14) ?> همه موضوعات</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>موضوع</h2></div>
      <div class="card-body">
        <?= admin_form_open($isNew ? admin_url('knowledge') : admin_url('knowledge/' . $row['id']), ['id' => 'topic-form']) ?>
        <div class="form">
          <?php if ($isNew): ?>
            <?= admin_field(['name' => 'id', 'label' => 'شناسه موضوع', 'value' => $v('id'), 'dir' => 'ltr', 'required' => true, 'readonly' => !$canEdit, 'hint' => 'حروف کوچک انگلیسی، عدد و خط تیره؛ در نشانی صفحه استفاده می‌شود. مثال kb-print']) ?>
          <?php else: ?>
            <div class="field"><div class="field-label"><label>شناسه موضوع</label></div><input class="input" value="<?= h($row['id']) ?>" dir="ltr" readonly></div>
          <?php endif; ?>
          <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان (فارسی)', 'type' => 'html', 'value' => $v('title_fa'), 'rows' => 1, 'readonly' => !$canEdit, 'required' => true, 'half' => true, 'dir' => 'rtl']) ?>
          <?= admin_field(['name' => 'title_en', 'label' => 'عنوان (انگلیسی)', 'type' => 'html', 'value' => $v('title_en'), 'rows' => 1, 'dir' => 'ltr', 'readonly' => !$canEdit, 'required' => true, 'half' => true]) ?>
          <?= admin_field(['name' => 'article_fa', 'label' => 'متن مقاله (فارسی)', 'type' => 'html', 'value' => $v('article_fa'), 'rows' => 12, 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'article_en', 'label' => 'متن مقاله (انگلیسی)', 'type' => 'html', 'value' => $v('article_en'), 'rows' => 12, 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
    <?php if (!$isNew): ?>
      <div class="card">
        <div class="card-head"><h2>اصطلاحات این موضوع</h2><span class="sub"><?= fa_num(count($terms)) ?> اصطلاح</span><?php if ($canEdit): ?><a class="btn btn-light btn-sm" href="<?= admin_url('knowledge/terms/new?topic=' . rawurlencode((string) $row['id'])) ?>"><?= admin_icon('plus', 14) ?> اصطلاح جدید</a><?php endif; ?></div>
        <div class="card-body tight">
          <table class="table">
            <thead><tr><th>اصطلاح</th><th>انگلیسی</th><th>نمایش</th><th style="text-align:end">عملیات</th></tr></thead>
            <tbody>
            <?php foreach ($terms as $t): ?>
              <tr>
                <td><?= \App\Core\Sanitize::html((string) $t['title_fa'], 'inline') ?: '<span class="muted">—</span>' ?></td>
                <td class="ltr"><?= \App\Core\Sanitize::html((string) $t['title_en'], 'inline') ?: '<span class="muted">—</span>' ?></td>
                <td><?= $t['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
                <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('knowledge/terms/' . $t['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
              </tr>
            <?php endforeach; ?>
            <?php if (!$terms): ?><tr><td colspan="4" class="empty">این موضوع هنوز اصطلاحی ندارد.</td></tr><?php endif; ?>
            </tbody>
          </table>
        </div>
      </div>
    <?php endif; ?>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مطالعه مرتبط</h2><span class="sub">پیوندهای «مفاهیم مرتبط» زیر مقاله</span></div>
      <div class="card-body">
        <?php if ($isNew): ?><p class="hint">پس از ساخت موضوع و اضافه‌کردن اصطلاحات، می‌توانید پیوندهای مطالعه مرتبط اضافه کنید.</p><?php else: ?>
        <div class="repeater" data-repeater>
          <div class="repeater-rows" data-rep-rows>
            <?php foreach ($reading as $i => $r) { $readRow($i, (array) $r); } ?>
          </div>
          <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن پیوند</button><?php endif; ?></div>
          <template data-rep-template><?php $readRow('__i__', []); ?></template>
        </div>
        <p class="hint mt">همراه با دکمه «ذخیره» ذخیره می‌شود.</p>
        <?php endif; ?>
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
        <p class="hint mt">همراه با دکمه «ذخیره» ذخیره می‌شود.</p>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>برچسب‌ها و تنظیمات</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field($f + ['name' => 'reading_label_fa', 'label' => 'عنوان بخش مطالعه (فارسی)', 'value' => $v('reading_label_fa'), 'half' => true]) ?>
          <?= admin_field($f + ['name' => 'reading_label_en', 'label' => 'عنوان بخش مطالعه (انگلیسی)', 'value' => $v('reading_label_en'), 'dir' => 'ltr', 'half' => true]) ?>
          <?= admin_field($f + ['name' => 'references_label_fa', 'label' => 'عنوان بخش منابع (فارسی)', 'value' => $v('references_label_fa'), 'half' => true]) ?>
          <?= admin_field($f + ['name' => 'references_label_en', 'label' => 'عنوان بخش منابع (انگلیسی)', 'value' => $v('references_label_en'), 'dir' => 'ltr', 'half' => true]) ?>
          <?= admin_field($f + ['name' => 'index_note_fa', 'label' => 'یادداشت فهرست اصطلاحات (فارسی)', 'type' => 'textarea', 'rows' => 2, 'value' => $v('index_note_fa')]) ?>
          <?= admin_field($f + ['name' => 'index_note_en', 'label' => 'یادداشت فهرست اصطلاحات (انگلیسی)', 'type' => 'textarea', 'rows' => 2, 'dir' => 'ltr', 'value' => $v('index_note_en')]) ?>
          <?= admin_field($f + ['name' => 'enabled', 'label' => 'نمایش این موضوع در دانشنامه', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1']) ?>
          <p class="hint">برچسب‌های خالی، از متن پیش‌فرض بخش («متن‌های بخش») استفاده می‌کنند.</p>
        </div>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('knowledge/' . $row['id'] . '/delete') ?>" data-confirm="این موضوع همراه با همه اصطلاحات، پیوندها و منابعش حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف موضوع</button></form>
    <?php endif; ?>
  </div>
</div>
