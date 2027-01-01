<?php
/** @var array $art @var int $nextId @var callable $can */
$canEdit = $can('hero.edit');
?>
<div class="page-head">
  <div>
    <h1>کتابخانه هنر کلاژ</h1>
    <p class="desc">تصویرهایی که قطعه‌های کلاژ می‌توانند استفاده کنند. هر تصویر یک شماره ثابت دارد؛ نسبت تصویر (عرض ÷ ارتفاع) هنگام بارگذاری خودکار محاسبه می‌شود. تصاویر با پس‌زمینه شفاف (PNG/WebP) بهترین نتیجه را دارند.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('hero') ?>"><?= admin_icon('chevron-right', 14) ?> دنیاها و صحنه‌ها</a></div>
</div>
<?= admin_alerts() ?>
<?php if ($canEdit): ?>
<div class="card">
  <div class="card-head"><h2>افزودن هنر جدید</h2><span class="sub">شماره بعدی: <?= fa_num($nextId) ?></span></div>
  <form method="post" action="<?= admin_url('hero/art') ?>" enctype="multipart/form-data">
    <?= \App\Core\Csrf::field() ?>
    <div class="card-body">
      <label class="dropzone" style="display:block">
        <?= admin_icon('upload', 30) ?>
        <p style="margin:8px 0 4px"><strong>تصویرها را انتخاب کنید</strong> (چند فایل هم‌زمان: JPG، PNG، WEBP، SVG)</p>
        <input type="file" name="files[]" multiple accept="image/*" style="display:block;margin:10px auto 0;max-width:360px">
      </label>
      <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('plus') ?> افزودن به کتابخانه</button></div>
    </div>
  </form>
</div>
<?php endif; ?>
<div class="card">
  <div class="card-head"><h2>هنرها</h2><span class="sub"><?= fa_num(count($art)) ?> تصویر</span></div>
  <div class="card-body">
    <div class="media-bar"><input type="search" class="input" placeholder="جستجو بر اساس شماره یا نام فایل…" data-art-filter></div>
    <div class="art-grid" data-art-grid>
      <?php foreach ($art as $a): $uses = (int) $a['uses']; ?>
      <div class="art-card" data-art data-name="<?= h(strtolower(basename((string) $a['file']))) ?>" data-num="<?= $a['id'] ?>">
        <div class="art-img"><img src="<?= h(media_url((string) $a['file'])) ?>" alt="" loading="lazy"><span class="art-id"><?= fa_num((int) $a['id']) ?></span></div>
        <div class="art-meta">
          <span class="ltr"><?= e(basename((string) $a['file'])) ?></span>
          <span>نسبت <span class="ltr"><?= e(rtrim(rtrim((string) $a['ratio'], '0'), '.')) ?></span><?php if ($uses): ?> · در <?= fa_num($uses) ?> قطعه<?php endif; ?></span>
        </div>
        <?php if ($canEdit): ?>
          <form method="post" action="<?= admin_url('hero/art/' . $a['id']) ?>" enctype="multipart/form-data" class="art-form">
            <?= \App\Core\Csrf::field() ?>
            <label class="btn btn-light btn-xs"><?= admin_icon('upload', 13) ?> جایگزینی با فایل<input type="file" name="file" accept="image/*" data-autosubmit class="file-hidden"></label>
            <div class="media-field">
              <input type="text" name="path" value="" class="input" dir="ltr" placeholder="یا انتخاب از رسانه‌ها" data-media-input aria-label="مسیر تصویر جایگزین">
              <button type="button" class="btn btn-light btn-xs" data-picker data-type="image" title="انتخاب از رسانه‌ها" aria-label="انتخاب از رسانه‌ها"><?= admin_icon('folder', 13) ?></button>
              <button class="btn btn-light btn-xs" type="submit" title="اعمال مسیر انتخاب‌شده"><?= admin_icon('check', 13) ?></button>
            </div>
          </form>
          <form method="post" action="<?= admin_url('hero/art/' . $a['id'] . '/delete') ?>" data-confirm="این هنر حذف شود؟" class="art-del">
            <?= \App\Core\Csrf::field() ?>
            <button class="btn btn-danger btn-xs" type="submit"<?= $uses ? ' disabled title="ابتدا از قطعه‌ها حذف کنید"' : '' ?>><?= admin_icon('trash', 13) ?> حذف</button>
          </form>
        <?php endif; ?>
      </div>
      <?php endforeach; ?>
      <?php if (!$art): ?><div class="empty">هنری در کتابخانه نیست.</div><?php endif; ?>
    </div>
  </div>
</div>
