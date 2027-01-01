<?php
/** The knowledge tree: topics with their related indexes, and the editor of the selected node next to it.
 *  @var array $topics @var array $byTopic @var array $editor @var string $sel @var callable $can */
$canEdit = $can('knowledge.edit');
$text = static fn (string $s): string => \App\Core\Sanitize::text($s);
// the name a node shows: Persian, else English, else Spanish
$name = static fn (array $r): string => $text((string) ($r['title_fa'] ?: ($r['title_en'] ?: ($r['title_es'] ?? '')))) ?: '—';
$search = static fn (array $r): string => mb_strtolower($name($r) . ' ' . $text((string) ($r['title_en'] ?? '')) . ' ' . $text((string) ($r['title_es'] ?? '')) . ' ' . (string) $r['id']);
$total = array_sum(array_map(static fn (array $t): int => count($t), $byTopic));
$topicIds = array_column($topics, 'id');
// the topic whose node (or new index) the editor shows is open when the page arrives
$openTopic = $editor['kind'] === 'topic' ? (string) ($editor['row']['id'] ?? '') : ($editor['kind'] === 'term' ? (string) ($editor['topicId'] ?? '') : '');
?>
<div class="page-head">
  <div>
    <h1>دانشنامه و مجله</h1>
    <p class="desc">هر «موضوع دانشنامه» شاخص‌های مرتبط خود را دارد. روی هر گره بزنید تا ویرایشگرش کنار درخت باز شود؛ متن‌ها در سه تب (فارسی، English، Español) ویرایش می‌شوند.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('settings/knowledge') ?>"><?= admin_icon_ref('type', 15) ?> متن‌های بخش دانشنامه</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('knowledge') ?>?new=topic"><?= admin_icon_ref('plus', 16) ?> موضوع جدید</a><?php endif; ?>
  </div>
</div>
<div class="ktree-layout">
  <aside class="card ktree" data-ktree aria-label="درخت دانشنامه">
    <?php // the icons of the nodes come from one sprite: the tree repeats them hundreds of times ?>
    <?= admin_icon_sprite(['book', 'tag', 'chevron-down', 'arrow-up', 'arrow-down', 'plus', 'trash', 'type']) ?>
    <div class="card-head">
      <h2>درخت دانشنامه</h2>
      <span class="sub"><?= fa_num(count($topics)) ?> موضوع · <?= fa_num($total) ?> شاخص</span>
    </div>
    <div class="ktree-tools">
      <input type="search" class="input" placeholder="جستجو در موضوعات و شاخص‌ها…" aria-label="جستجو در درخت دانشنامه" data-ktree-filter autocomplete="off">
      <div class="ktree-expand">
        <button type="button" class="btn btn-light btn-xs" data-ktree-expand="open" title="باز کردن همهٔ شاخه‌ها">همه باز</button>
        <button type="button" class="btn btn-light btn-xs" data-ktree-expand="closed" title="بستن همهٔ شاخه‌ها">همه بسته</button>
      </div>
    </div>
    <div class="ktree-scroll">
      <div class="ktree-root-label">موضوعات دانشنامه<span class="ktree-line"></span></div>
      <?php if (!$topics): ?><p class="hint" style="padding:6px 8px">هنوز موضوعی ساخته نشده است.</p><?php endif; ?>
      <ul>
        <?php foreach ($topics as $i => $t): $terms = $byTopic[(string) $t['id']] ?? []; $isOpen = $openTopic === (string) $t['id']; $isSelected = $sel === (string) $t['id']; $label = $name($t); ?>
        <li class="ktree-topic<?= $t['enabled'] ? '' : ' is-off' ?><?= $isOpen ? ' is-open' : '' ?>" data-id="<?= h((string) $t['id']) ?>" data-open="<?= $isOpen ? '1' : '0' ?>" data-search="<?= h($search($t)) ?>">
          <div class="ktree-row<?= $isSelected ? ' is-selected' : '' ?>">
            <button type="button" class="ktree-toggle<?= $terms ? '' : ' is-leaf' ?>" data-ktree-toggle aria-expanded="<?= $isOpen ? 'true' : 'false' ?>" aria-label="شاخص‌های «<?= h($label) ?>»"><?= admin_icon_ref('chevron-down', 15) ?></button>
            <a class="ktree-label" href="<?= admin_url('knowledge') ?>?sel=<?= rawurlencode((string) $t['id']) ?>" title="<?= h($text((string) $t['title_en']) . ' · ' . (string) $t['id']) ?>"<?= $isSelected ? ' aria-current="true"' : '' ?>>
              <span class="ktree-icon"><?= admin_icon_ref('book', 14) ?></span>
              <span class="ktree-title" dir="auto"><?= h($label) ?></span>
              <span class="ktree-count" title="شاخص‌ها"><?= fa_num(count($terms)) ?></span>
            </a>
            <?php if ($canEdit): ?>
            <div class="ktree-actions">
              <?php
              // moving a topic posts the whole order (the tree is where the topic order is set)
              $up = $topicIds;
              if ($i > 0) { [$up[$i - 1], $up[$i]] = [$up[$i], $up[$i - 1]]; }
              $down = $topicIds;
              if ($i < count($topicIds) - 1) { [$down[$i + 1], $down[$i]] = [$down[$i], $down[$i + 1]]; }
              ?>
              <form method="post" action="<?= admin_url('knowledge/reorder') ?>" title="انتقال موضوع به بالا"><?= \App\Core\Csrf::field() ?><input type="hidden" name="order" value="<?= h(implode(',', $up)) ?>"><input type="hidden" name="sel" value="<?= h($sel) ?>"><button class="btn btn-ghost btn-xs" type="submit" aria-label="انتقال «<?= h($label) ?>» به بالا"<?= $i === 0 ? ' disabled' : '' ?>><?= admin_icon_ref('arrow-up', 14) ?></button></form>
              <form method="post" action="<?= admin_url('knowledge/reorder') ?>" title="انتقال موضوع به پایین"><?= \App\Core\Csrf::field() ?><input type="hidden" name="order" value="<?= h(implode(',', $down)) ?>"><input type="hidden" name="sel" value="<?= h($sel) ?>"><button class="btn btn-ghost btn-xs" type="submit" aria-label="انتقال «<?= h($label) ?>» به پایین"<?= $i >= count($topicIds) - 1 ? ' disabled' : '' ?>><?= admin_icon_ref('arrow-down', 14) ?></button></form>
              <a class="btn btn-ghost btn-xs" href="<?= admin_url('knowledge') ?>?new=term&amp;topic=<?= rawurlencode((string) $t['id']) ?>" title="شاخص جدید در این موضوع" aria-label="شاخص جدید در «<?= h($label) ?>»"><?= admin_icon_ref('plus', 14) ?></a>
              <form method="post" action="<?= admin_url('knowledge/' . $t['id'] . '/delete') ?>" data-confirm="موضوع «<?= h($label) ?>» همراه با همهٔ شاخص‌هایش حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-ghost btn-xs" type="submit" title="حذف موضوع" aria-label="حذف «<?= h($label) ?>»"><?= admin_icon_ref('trash', 14) ?></button></form>
            </div>
            <?php endif; ?>
          </div>
          <ul class="ktree-children">
            <?php foreach ($terms as $term): $isSelected = $sel === (string) $term['id']; $label = $name($term); ?>
            <li class="ktree-term<?= $term['enabled'] ? '' : ' is-off' ?>" data-search="<?= h($search($term)) ?>">
              <div class="ktree-row<?= $isSelected ? ' is-selected' : '' ?>">
                <span class="ktree-toggle is-leaf" aria-hidden="true"></span>
                <a class="ktree-label" href="<?= admin_url('knowledge') ?>?sel=<?= rawurlencode((string) $term['id']) ?>" title="<?= h($text((string) $term['title_en']) . ' · ' . (string) $term['id']) ?>"<?= $isSelected ? ' aria-current="true"' : '' ?>>
                  <span class="ktree-icon"><?= admin_icon_ref('tag', 13) ?></span>
                  <span class="ktree-title" dir="auto"><?= h($label) ?></span>
                </a>
                <?php if ($canEdit): ?>
                <div class="ktree-actions">
                  <a class="btn btn-ghost btn-xs" href="<?= admin_url('knowledge') ?>?new=term&amp;topic=<?= rawurlencode((string) $t['id']) ?>" title="شاخص جدید در این موضوع" aria-label="شاخص جدید در «<?= h($name($t)) ?>»"><?= admin_icon_ref('plus', 14) ?></a>
                  <form method="post" action="<?= admin_url('knowledge/terms/' . $term['id'] . '/delete') ?>" data-confirm="شاخص «<?= h($label) ?>» حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-ghost btn-xs" type="submit" title="حذف شاخص" aria-label="حذف «<?= h($label) ?>»"><?= admin_icon_ref('trash', 14) ?></button></form>
                </div>
                <?php endif; ?>
              </div>
            </li>
            <?php endforeach; ?>
            <?php if (!$terms && $canEdit): ?>
            <li><span class="muted" style="display:block;padding:4px 10px 4px 34px;font-size:12px">شاخصی ندارد.</span></li>
            <?php endif; ?>
          </ul>
        </li>
        <?php endforeach; ?>
      </ul>
      <p class="ktree-filter-empty" data-ktree-filter-empty hidden>موردی با این عبارت پیدا نشد.</p>
    </div>
    <div class="keditor-legend">
      <span><i style="background:#1F4AA6"></i> موضوع</span>
      <span><i style="background:#FEC001"></i> شاخص مرتبط</span>
      <span><i style="background:#C5CEDC"></i> غیرفعال</span>
      <span>↑ ↓ جابه‌جایی موضوع</span>
    </div>
  </aside>
  <?php if ($editor['kind'] === 'none'): ?>
  <div class="card keditor-empty">
    <div class="ktree-icon"><?= admin_icon_ref('book', 28) ?></div>
    <h2>یک موضوع یا شاخص را از درخت انتخاب کنید</h2>
    <p>روی هر گره بزنید تا ویرایشگرش این‌جا باز شود. هر موضوع یک مقاله، «مطالعه مرتبط»، منابع و برچسب‌های خودش را دارد و هر شاخص یک عنوان و یک متن تعریف. متن‌ها در سه تب ویرایش می‌شوند.</p>
    <div class="actions">
      <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('knowledge') ?>?new=topic"><?= admin_icon_ref('plus', 15) ?> موضوع جدید</a><?php endif; ?>
      <a class="btn btn-light" href="<?= admin_url('settings/knowledge') ?>"><?= admin_icon_ref('type', 15) ?> متن‌های بخش دانشنامه</a>
    </div>
  </div>
  <?php else: ?>
  <?php \App\Core\View::partial('admin:knowledge/editor-' . $editor['kind'], get_defined_vars()); ?>
  <?php endif; ?>
</div>
