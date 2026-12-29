<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $type @var string $q @var array $counts @var array $types @var callable $can @var callable $kind */
$canEdit = $can('media.edit');
$query = array_filter(['type' => $type, 'q' => $q]);
?>
<div class="page-head">
  <div>
    <h1>رسانه‌ها</h1>
    <p class="desc">همه تصویرها، ویدیوها و فایل‌های سایت. فایل جدید را اینجا بارگذاری کنید و سپس از دکمه «رسانه‌ها» کنار هر فیلد تصویر، آن را انتخاب کنید.</p>
  </div>
  <div class="actions">
    <?php foreach ($types as $t => $l): ?><a class="btn btn-light<?= $type === $t ? ' btn-sel' : '' ?>" href="<?= admin_url('media') ?>?type=<?= h($t) ?>"><?= e($l) ?> <span class="muted"><?= fa_num($counts[$t] ?? 0) ?></span></a><?php endforeach; ?>
  </div>
</div>
<?= admin_alerts() ?>
<?php if ($canEdit): ?>
<div class="card">
  <div class="card-body">
    <div class="dropzone" data-dropzone>
      <?= admin_icon('upload', 30) ?>
      <p style="margin:8px 0 4px"><strong>فایل‌ها را اینجا رها کنید</strong> یا برای انتخاب کلیک کنید</p>
      <p class="hint">JPG، PNG، WEBP، SVG، GIF، MP4، WEBM، PDF و ZIP — هر فایل تا <?= fa_num((int) config('upload.max_mb', 120)) ?> مگابایت. چند فایل را می‌توانید هم‌زمان انتخاب کنید.</p>
      <input type="file" name="files[]" multiple accept="image/*,video/*,.pdf,.zip">
    </div>
  </div>
</div>
<?php endif; ?>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('media') ?>" class="media-bar">
      <select class="input" name="type" data-autosubmit aria-label="نوع فایل">
        <option value="">همه انواع</option>
        <?php foreach ($types as $t => $l): ?><option value="<?= h($t) ?>"<?= $type === $t ? ' selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?>
      </select>
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در نام فایل یا عنوان…" dir="auto">
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($query): ?><a class="btn btn-ghost" href="<?= admin_url('media') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <?php if ($rows && $canEdit): ?>
  <form method="post" action="<?= admin_url('media/bulk') ?>" data-bulk-url="<?= admin_url('media/bulk') ?>" id="media-list">
    <div class="toolbar" style="padding:0 18px 12px">
      <label class="check-all"><input type="checkbox" data-check-all="ids[]"> انتخاب همه</label>
      <span class="spacer"></span>
      <button type="button" class="btn btn-danger btn-sm" data-bulk="delete" data-confirm="فایل‌های انتخاب‌شده حذف شوند؟ این عمل برگشت‌پذیر نیست."><?= admin_icon('trash', 14) ?> حذف موارد انتخاب‌شده</button>
    </div>
  <?php endif; ?>
  <?php if ($rows): ?>
    <div class="media-grid media-library">
      <?php foreach ($rows as $m): $k = $kind((string) $m['mime']); $url = media_url((string) $m['path']); $name = (string) ($m['title'] ?: basename((string) $m['path'])); ?>
      <div class="media-card" data-id="<?= $m['id'] ?>">
        <?php if ($canEdit): ?><input type="checkbox" class="media-check" name="ids[]" value="<?= $m['id'] ?>" data-check-row aria-label="انتخاب <?= h($name) ?>"><?php endif; ?>
        <div class="media-item">
          <a href="<?= admin_url('media/' . $m['id']) ?>" title="ویرایش اطلاعات">
            <?php if ($k === 'image'): ?><img src="<?= h($url) ?>" alt="" loading="lazy">
            <?php elseif ($k === 'video'): ?><video src="<?= h($url) ?>" muted preload="metadata" loading="lazy"></video>
            <?php else: ?><div class="file-ic"><?= admin_icon('file', 28) ?></div><?php endif; ?>
          </a>
          <div class="cap" title="<?= h((string) $m['path']) ?>"><?= e($name) ?></div>
          <div class="meta">
            <span class="dim"><?= $m['size'] ? bytes_format((int) $m['size']) : '—' ?><?php if ($m['width']): ?> · <?= fa_num((int) $m['width']) ?>×<?= fa_num((int) $m['height']) ?><?php endif; ?></span>
            <span class="acts">
              <a href="<?= admin_url('media/' . $m['id']) ?>" title="ویرایش" class="btn btn-ghost btn-xs"><?= admin_icon('edit', 13) ?></a>
              <a href="<?= h($url) ?>" target="_blank" rel="noopener" title="بازکردن فایل" class="btn btn-ghost btn-xs"><?= admin_icon('external', 13) ?></a>
              <button type="button" class="btn btn-ghost btn-xs" data-copy="<?= h((string) $m['path']) ?>" title="کپی مسیر برای استفاده در فیلد"><?= admin_icon('copy', 13) ?></button>
              <?php if ($canEdit): ?><button type="button" class="btn btn-ghost btn-xs del" data-del-item="<?= $m['id'] ?>" title="حذف فایل"><?= admin_icon('trash', 13) ?></button><?php endif; ?>
            </span>
          </div>
        </div>
      </div>
      <?php endforeach; ?>
    </div>
  <?php else: ?>
    <div class="empty" style="margin:18px">فایلی با این فیلتر پیدا نشد.</div>
  <?php endif; ?>
  <?php if ($rows && $canEdit): ?></form><?php endif; ?>
  <?php if ($total > $perPage): ?>
    <?= admin_pager($total, $perPage, $page, admin_url('media'), $query) ?>
  <?php else: ?>
    <div class="pager"><span class="pager-info"><?= fa_num($total) ?> فایل</span></div>
  <?php endif; ?>
</div>
