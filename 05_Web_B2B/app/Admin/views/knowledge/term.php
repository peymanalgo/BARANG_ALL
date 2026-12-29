<?php
/** @var array|null $row @var array $topics @var string $topicId @var array $siblings @var callable $can */
$canEdit = $can('knowledge.edit');
$isNew = !$row;
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$topicOptions = [];
foreach ($topics as $t) {
    $topicOptions[(string) $t['id']] = \App\Core\Sanitize::text((string) ($t['title_fa'] ?: $t['title_en'])) . ' — ' . \App\Core\Sanitize::text((string) $t['title_en']);
}
$relatedIds = $row && $row['related'] ? preg_split('/\s+/', (string) $row['related']) : [];
$relatedMap = [];
if ($relatedIds) {
    foreach (App\Core\Database::fetchAll('SELECT id, title_fa, title_en FROM kb_terms WHERE id IN (' . implode(',', array_fill(0, count($relatedIds), '?')) . ')', $relatedIds) as $t) {
        $relatedMap[(string) $t['id']] = $t;
    }
}
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">هر اصطلاح یک عنوان دوزبانه و یک متن پیش‌نویس دارد که با کلیک روی اصطلاح در فهرست دانشنامه باز می‌شود. «اصطلاحات مرتبط» با کلیک روی متن، به اصطلاح بعدی می‌روند.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('knowledge/terms' . ($topicId !== '' ? '?topic=' . rawurlencode($topicId) : '')) ?>"><?= admin_icon('chevron-right', 14) ?> همه اصطلاحات</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>اصطلاح</h2></div>
      <div class="card-body">
        <?= admin_form_open($isNew ? admin_url('knowledge/terms') : admin_url('knowledge/terms/' . $row['id']), ['id' => 'term-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'topic_id', 'label' => 'موضوع', 'type' => 'select', 'options' => $topicOptions, 'value' => $row ? (string) $row['topic_id'] : $topicId, 'readonly' => !$canEdit, 'required' => true, 'hint' => 'بعد از تغییر موضوع، فهرست «اصطلاحات مرتبط» را از موضوع جدید انتخاب کنید.']) ?>
          <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان (فارسی)', 'type' => 'html', 'value' => $v('title_fa'), 'rows' => 1, 'dir' => 'rtl', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'title_en', 'label' => 'عنوان (انگلیسی)', 'type' => 'html', 'value' => $v('title_en'), 'rows' => 1, 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'draft_fa', 'label' => 'متن پیش‌نویس (فارسی)', 'type' => 'html', 'value' => $v('draft_fa'), 'rows' => 12, 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'draft_en', 'label' => 'متن پیش‌نویس (انگلیسی)', 'type' => 'html', 'value' => $v('draft_en'), 'rows' => 12, 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>تنظیمات</h2></div>
      <div class="card-body">
        <div class="form">
          <?php if ($isNew): ?>
            <?= admin_field(['name' => 'id', 'label' => 'شناسه اصطلاح', 'value' => $v('id'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'term-form', 'hint' => 'اختیاری. اگر خالی بگذارید، خودکار ساخته می‌شود.']) ?>
          <?php else: ?>
            <div class="field"><div class="field-label"><label>شناسه اصطلاح</label><span class="badge badge-light ltr"><?= h($row['id']) ?></span></div></div>
          <?php endif; ?>
          <?= admin_field(['name' => 'related', 'label' => 'اصطلاحات مرتبط', 'type' => 'textarea', 'value' => $v('related'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'term-form', 'hint' => 'شناسه اصطلاحات را با فاصله یا کاما جدا کنید؛ در مرورگر با کلیک روی متن اصطلاح به ترتیب این فهرست جابه‌جا می‌شود. از فهرست پایین، شناسه را کپی کنید.']) ?>
          <?php if ($relatedMap): ?>
            <div class="field">
              <div class="field-label"><label>اصطلاحات مرتبط فعلی</label></div>
              <div class="checks">
                <?php foreach ($relatedIds as $rid): if (!isset($relatedMap[$rid])) { continue; } ?><span class="badge badge-light"><?= e(\App\Core\Sanitize::text((string) ($relatedMap[$rid]['title_fa'] ?: $relatedMap[$rid]['title_en']))) ?></span><?php endforeach; ?>
              </div>
            </div>
          <?php endif; ?>
          <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این اصطلاح در دانشنامه', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit, 'form' => 'term-form']) ?>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>اصطلاحات همین موضوع</h2><span class="sub"><?= fa_num(count($siblings)) ?> اصطلاح</span></div>
      <div class="card-body">
        <?php if (!$siblings): ?><p class="hint">هنوز اصطلاحی در این موضوع نیست.</p><?php else: ?>
        <div class="sibling-list" data-sibling-list>
          <input type="search" class="input" placeholder="فیلتر سریع…" data-sibling-q aria-label="فیلتر اصطلاحات">
          <ul>
            <?php foreach ($siblings as $t): ?>
            <li data-sibling data-search="<?= h(mb_strtolower(\App\Core\Sanitize::text((string) $t['title_fa']) . ' ' . \App\Core\Sanitize::text((string) $t['title_en']))) ?>">
              <span><?= \App\Core\Sanitize::html((string) $t['title_fa'], 'inline') ?: '<span class="muted">—</span>' ?> <span class="muted ltr small"><?= e(\App\Core\Sanitize::text((string) $t['title_en'])) ?></span></span>
              <button type="button" class="btn btn-ghost btn-xs" data-copy="<?= h($t['id']) ?>" title="کپی شناسه"><?= admin_icon('copy', 13) ?></button>
            </li>
            <?php endforeach; ?>
          </ul>
        </div>
        <p class="hint mt">شناسه هر اصطلاح را با دکمه کپی بردارید و در «اصطلاحات مرتبط» قرار دهید.</p>
        <?php endif; ?>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('knowledge/terms/' . $row['id'] . '/delete') ?>" data-confirm="این اصطلاح حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف اصطلاح</button></form>
    <?php endif; ?>
  </div>
</div>
