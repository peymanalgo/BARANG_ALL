<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var string $topic @var array $topics @var callable $can */
$canEdit = $can('knowledge.edit');
?>
<div class="page-head">
  <div>
    <h1>اصطلاحات تخصصی</h1>
    <p class="desc">همه اصطلاحات دانشنامه در همه موضوع‌ها. برای جستجو، بخشی از عنوان فارسی، انگلیسی یا اسپانیایی یا شناسه اصطلاح را وارد کنید.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('knowledge') ?>"><?= admin_icon('chevron-right', 14) ?> موضوعات</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('knowledge/terms/new' . ($topic !== '' ? '?topic=' . rawurlencode($topic) : '')) ?>"><?= admin_icon('plus', 16) ?> اصطلاح جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('knowledge/terms') ?>" class="media-bar">
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در اصطلاحات…" dir="auto" aria-label="جستجو در اصطلاحات">
      <span class="sel"><select class="input" name="topic" data-autosubmit aria-label="موضوع">
        <option value="">همه موضوع‌ها</option>
        <?php foreach ($topics as $t): $sel = $topic === $t['id'] ? (string) \App\Core\Sanitize::text((string) $t['title_fa']) . ' (' . fa_num((int) $t['n']) . ')' : ''; ?>
        <option value="<?= h($t['id']) ?>"<?= $topic === $t['id'] ? ' selected' : '' ?>><?= e(\App\Core\Sanitize::text((string) $t['title_fa'])) ?> (<?= fa_num((int) $t['n']) ?>)</option><?php endforeach; ?>
      </select><span class="sel-text" aria-hidden="true"><?= e($sel !== '' ? $sel : 'همه موضوع‌ها') ?></span></span>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($q !== '' || $topic !== ''): ?><a class="btn btn-ghost" href="<?= admin_url('knowledge/terms') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">اصطلاح (فارسی)</th><th scope="col">انگلیسی</th><th scope="col">اسپانیایی</th><th scope="col">موضوع</th><th scope="col">متن</th><th scope="col">مرتبط</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><?= \App\Core\Sanitize::html((string) $r['title_fa'], 'inline') ?: '<span class="muted">—</span>' ?><div class="cell-sub ltr muted"><?= e($r['id']) ?></div></td>
          <td class="ltr"><?= \App\Core\Sanitize::html((string) $r['title_en'], 'inline') ?: '<span class="muted">—</span>' ?></td>
          <td class="ltr"><?= \App\Core\Sanitize::html((string) ($r['title_es'] ?? ''), 'inline') ?: '<span class="muted">—</span>' ?></td>
          <td class="small"><a href="<?= admin_url('knowledge/' . $r['topic_id']) ?>"><?= e(\App\Core\Sanitize::text((string) ($r['topic_fa'] ?: $r['topic_en']))) ?></a></td>
          <td class="small muted"><?php if ($r['draft_fa'] || $r['draft_en'] || !empty($r['draft_es'])): ?>دارد<?php else: ?>—<?php endif; ?></td>
          <td><?= fa_num($r['related'] ? count(preg_split('/\s+/', (string) $r['related'])) : 0) ?></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('knowledge/terms/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="8" class="empty">اصطلاحی پیدا نشد.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <?= admin_pager($total, $perPage, $page, admin_url('knowledge/terms'), array_filter(['q' => $q, 'topic' => $topic])) ?>
  <?php if ($total <= $perPage): ?><div class="pager"><span class="pager-info"><?= fa_num($total) ?> اصطلاح</span></div><?php endif; ?>
</div>
