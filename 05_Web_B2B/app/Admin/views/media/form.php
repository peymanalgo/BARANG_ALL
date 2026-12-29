<?php
/** @var array $row @var string $kind @var array $uses @var callable $can */
$canEdit = $can('media.edit');
$url = media_url((string) $row['path']);
$v = static fn (string $k): string => (string) admin_old($k, (string) ($row[$k] ?? ''));
?>
<div class="page-head">
  <div>
    <h1>ویرایش رسانه</h1>
    <p class="desc ltr"><?= e((string) $row['path']) ?></p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('media') ?>"><?= admin_icon('chevron-right', 14) ?> همه رسانه‌ها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>پیش‌نمایش</h2><a class="btn btn-light btn-xs" href="<?= h($url) ?>" target="_blank" rel="noopener"><?= admin_icon('external', 13) ?> بازکردن فایل</a></div>
      <div class="card-body center">
        <?php if ($kind === 'image'): ?>
          <img src="<?= h($url) ?>" alt="" style="max-width:100%;max-height:520px;border-radius:10px;background:#F1F5FB" loading="lazy">
        <?php elseif ($kind === 'video'): ?>
          <video src="<?= h($url) ?>" controls preload="metadata" style="max-width:100%;max-height:520px;border-radius:10px;background:#000"></video>
        <?php else: ?>
          <div class="file-ic" style="height:220px;display:flex;align-items:center;justify-content:center;color:var(--muted)"><?= admin_icon('file', 56) ?></div>
        <?php endif; ?>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>اطلاعات فایل</h2></div>
      <div class="card-body">
        <?= admin_form_open(admin_url('media/' . $row['id']), ['id' => 'media-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'title', 'label' => 'عنوان فایل', 'value' => $v('title'), 'readonly' => !$canEdit, 'hint' => 'نمایش داده می‌شود در کتابخانه رسانه؛ اجباری نیست.']) ?>
          <?= admin_field(['name' => 'alt_fa', 'label' => 'متن جایگزین (فارسی)', 'value' => $v('alt_fa'), 'readonly' => !$canEdit, 'half' => true, 'hint' => 'برای دسترس‌پذیری و سئو؛ در صورت خالی بودن می‌توانید در هر بخش متن جایگزین جداگانه وارد کنید.']) ?>
          <?= admin_field(['name' => 'alt_en', 'label' => 'متن جایگزین (انگلیسی)', 'value' => $v('alt_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مشخصات</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>مسیر</dt><dd class="ltr"><?= e((string) $row['path']) ?> <button type="button" class="btn btn-ghost btn-xs" data-copy="<?= h((string) $row['path']) ?>" title="کپی مسیر"><?= admin_icon('copy', 13) ?></button></dd>
          <dt>نوع</dt><dd class="ltr"><?= e((string) ($row['mime'] ?: 'نامشخص')) ?></dd>
          <dt>حجم</dt><dd><?= $row['size'] ? bytes_format((int) $row['size']) : '—' ?></dd>
          <?php if ($row['width']): ?><dt>ابعاد</dt><dd><?= fa_num((int) $row['width']) ?> × <?= fa_num((int) $row['height']) ?> پیکسل</dd><?php endif; ?>
          <?php if ($row['created_at']): ?><dt>افزوده‌شده</dt><dd><?= jalali((string) $row['created_at'], true) ?></dd><?php endif; ?>
        </dl>
      </div>
    </div>
    <?php if ($uses): ?>
      <div class="card">
        <div class="card-head"><h2>استفاده‌شده در</h2></div>
        <div class="card-body">
          <p class="hint" style="margin-top:0">این فایل در جای‌های زیر استفاده می‌شود؛ قبل از حذف آن، جایگزین را در آن بخش‌ها انتخاب کنید.</p>
          <?php foreach ($uses as $u): ?><span class="badge badge-light" style="margin:0 0 6px 6px"><?= e($u) ?></span><?php endforeach; ?>
        </div>
      </div>
    <?php endif; ?>
    <?php if ($canEdit): ?>
      <form method="post" action="<?= admin_url('media/' . $row['id'] . '/delete') ?>" data-confirm="این فایل حذف شود؟ اگر جایی در سایت استفاده شده باشد، تصویر آن بخش نمایش داده نخواهد شد.">
        <?= \App\Core\Csrf::field() ?>
        <button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف فایل</button>
      </form>
    <?php endif; ?>
  </div>
</div>
