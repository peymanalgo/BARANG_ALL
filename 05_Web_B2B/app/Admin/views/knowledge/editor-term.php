<?php
/** Index (term) editor next to the knowledge tree. @var array $editor @var callable $can */
$canEdit = $can('knowledge.edit');
$row = $editor['row'];
$isNew = $row === null;
$topics = $editor['topics'];
$topicId = $isNew ? (string) admin_old('topic_id', (string) $editor['topicId']) : (string) $row['topic_id'];
$siblings = $editor['siblings'];
$text = static fn (string $s): string => \App\Core\Sanitize::text($s);
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$heading = $isNew ? 'شاخص جدید' : ($text((string) ($row['title_fa'] ?: $row['title_en'])) ?: (string) $row['id']);
$topicOptions = [];
foreach ($topics as $t) {
    $topicOptions[(string) $t['id']] = $text((string) ($t['title_fa'] ?: $t['title_en'])) . ' — ' . $text((string) $t['title_en']);
}
$relatedIds = $row && $row['related'] ? preg_split('/\s+/', (string) $row['related']) : [];
$relatedMap = [];
if ($relatedIds) {
    foreach (App\Core\Database::fetchAll('SELECT id, title_fa, title_en FROM kb_terms WHERE id IN (' . implode(',', array_fill(0, count($relatedIds), '?')) . ')', $relatedIds) as $t) {
        $relatedMap[(string) $t['id']] = $t;
    }
}
// the settings card sits outside the <form id="term-form"> element: its controls are bound to it explicitly
$f = ['readonly' => !$canEdit, 'form' => 'term-form'];
?>
<div class="keditor">
  <?= admin_alerts() ?>
  <div class="card">
    <div class="card-head">
      <h2><span class="ktree-icon"><?= admin_icon('tag', 14) ?></span><span class="ktree-title" dir="auto"><?= h($heading) ?></span><?= $isNew ? admin_badge('جدید', 'gold') : ($row['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light')) ?></h2>
      <?php if (!$isNew && $canEdit): ?>
      <form method="post" action="<?= admin_url('knowledge/terms/' . $row['id'] . '/delete') ?>" data-confirm="شاخص «<?= h($heading) ?>» حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger btn-sm" type="submit"><?= admin_icon('trash', 14) ?> حذف شاخص</button></form>
      <?php endif; ?>
    </div>
    <div class="card-body">
      <?= admin_form_open($isNew ? admin_url('knowledge/terms') : admin_url('knowledge/terms/' . $row['id']), ['id' => 'term-form']) ?>
      <div class="form">
        <?= admin_field(['name' => 'topic_id', 'label' => 'موضوع', 'type' => 'select', 'options' => $topicOptions, 'value' => $topicId, 'readonly' => !$canEdit, 'required' => true, 'hint' => 'شاخص زیر همین موضوع در درخت دیده می‌شود.']) ?>
        <?= admin_field(['name' => 'title', 'label' => 'عنوان شاخص', 'type' => 'html', 'tri' => true, 'value' => ['fa' => $v('title_fa'), 'en' => $v('title_en'), 'es' => $v('title_es')], 'rows' => 1, 'readonly' => !$canEdit, 'hint' => 'فارسی یا انگلیسی الزامی است. برای اصطلاحات انگلیسی داخل عنوان فارسی، متن انگلیسی را انتخاب کنید و دکمه «EN» ویرایشگر را بزنید.']) ?>
        <?= admin_field(['name' => 'draft', 'label' => 'متن تعریف تخصصی', 'type' => 'html', 'tri' => true, 'value' => ['fa' => $v('draft_fa'), 'en' => $v('draft_en'), 'es' => $v('draft_es')], 'rows' => 14, 'readonly' => !$canEdit]) ?>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره شاخص</button></div><?php endif; ?>
      </div>
      </form>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>تنظیمات شاخص</h2></div>
    <div class="card-body">
      <div class="form">
        <?php if ($isNew): ?>
          <?= admin_field($f + ['name' => 'id', 'label' => 'شناسه شاخص', 'value' => $v('id'), 'dir' => 'ltr', 'hint' => 'اختیاری. اگر خالی بگذارید، خودکار ساخته می‌شود.']) ?>
        <?php else: ?>
          <div class="field"><div class="field-label"><label>شناسه شاخص</label><span class="badge badge-light ltr"><?= h((string) $row['id']) ?></span></div></div>
        <?php endif; ?>
        <?= admin_field($f + ['name' => 'related', 'label' => 'شاخص‌های مرتبط', 'type' => 'textarea', 'value' => $v('related'), 'dir' => 'ltr', 'plain' => true, 'hint' => 'شناسه شاخص‌ها را با فاصله یا کاما جدا کنید؛ در مرورگر با کلیک روی متن شاخص به ترتیب این فهرست جابه‌جا می‌شود. شناسه را از فهرست «شاخص‌های همین موضوع» پایین‌تر کپی کنید.']) ?>
        <?php if ($relatedMap): ?>
          <div class="field">
            <div class="field-label"><label>شاخص‌های مرتبط فعلی</label></div>
            <div class="checks">
              <?php foreach ($relatedIds as $rid): if (!isset($relatedMap[$rid])) { continue; } ?><span class="badge badge-light"><?= e($text((string) ($relatedMap[$rid]['title_fa'] ?: $relatedMap[$rid]['title_en']))) ?></span><?php endforeach; ?>
            </div>
          </div>
        <?php endif; ?>
        <?= admin_field($f + ['name' => 'enabled', 'label' => 'نمایش این شاخص در دانشنامه', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1']) ?>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit" form="term-form"><?= admin_icon('check') ?> ذخیره شاخص</button></div><?php endif; ?>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>شاخص‌های همین موضوع</h2><span class="sub"><?= fa_num(count($siblings)) ?> شاخص</span></div>
    <div class="card-body">
      <?php if (!$siblings): ?><p class="hint">هنوز شاخص دیگری در این موضوع نیست.</p><?php else: ?>
      <div class="sibling-list" data-sibling-list>
        <input type="search" class="input" placeholder="فیلتر سریع…" data-sibling-q aria-label="فیلتر شاخص‌ها">
        <ul>
          <?php foreach ($siblings as $t): ?>
            <li data-sibling data-search="<?= h(mb_strtolower($text((string) $t['title_fa']) . ' ' . $text((string) $t['title_en']))) ?>">
              <span><?= \App\Core\Sanitize::html((string) $t['title_fa'], 'inline') ?: '<span class="muted">—</span>' ?> <span class="muted ltr small"><?= e($text((string) $t['title_en'])) ?></span></span>
              <button type="button" class="btn btn-ghost btn-xs" data-copy="<?= h((string) $t['id']) ?>" title="کپی شناسه"><?= admin_icon('copy', 13) ?></button>
            </li>
          <?php endforeach; ?>
        </ul>
      </div>
      <p class="hint mt">شناسه هر شاخص را با دکمهٔ کپی بردارید و در «شاخص‌های مرتبط» قرار دهید.</p>
      <?php endif; ?>
    </div>
  </div>
</div>
