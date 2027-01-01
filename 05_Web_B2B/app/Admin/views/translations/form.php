<?php
/** @var array|null $row @var string $type @var callable $can */
$canEdit = $can('translation.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$isOverride = $row ? (int) $row['is_override'] === 1 : $type === 'overrides';
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">سه‌زبانگی رابط: «متن فارسی» ← «متن انگلیسی» ← «متن اسپانیایی». جایگزینی: وقتی متن دقیق صفحه با «متن اصلی» برابر است، در هر زبان متن همان زبان نمایش داده می‌شود.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('translations') ?>"><?= admin_icon('chevron-right', 14) ?> همه ترجمه‌ها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div class="card">
    <div class="card-head"><h2>ترجمه</h2></div>
    <div class="card-body">
      <?= admin_form_open($row ? admin_url('translations/' . $row['id']) : admin_url('translations'), ['id' => 'tr-form']) ?>
      <div class="form">
        <?= admin_field(['name' => 'fa', 'label' => 'متن فارسی', 'value' => $v('fa'), 'required' => true, 'readonly' => !$canEdit, 'hint' => 'متن دقیقی که باید در حالت فارسی نمایش داده شود.']) ?>
        <?= admin_field(['name' => 'en', 'label' => 'متن انگلیسی', 'value' => $v('en'), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'es', 'label' => 'متن اسپانیایی', 'value' => $v('es'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'hint' => 'اگر خالی باشد، در حالت اسپانیایی متن انگلیسی نمایش داده می‌شود.']) ?>
        <?= admin_field(['name' => 'is_override', 'label' => 'جایگزینی (بر اساس متن اصلی صفحه)', 'type' => 'checkbox', 'value' => $isOverride ? '1' : '0', 'readonly' => !$canEdit, 'hint' => 'برای متن‌های ترکیبی مثل «✥ Edit collage / جابه‌جایی» که در صفحه اصلی یک‌جا آمده‌اند.']) ?>
        <?= admin_field(['name' => 'note', 'label' => 'متن اصلی در صفحه (کلید جایگزینی)', 'value' => $v('note'), 'readonly' => !$canEdit, 'dir' => 'auto', 'hint' => 'فقط برای جایگزینی؛ دقیقاً همان متنی که در HTML صفحه آمده است، حرف‌به‌حرف.']) ?>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
      </div>
      </form>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>راهنما</h2></div>
      <div class="card-body small" style="line-height:1.9">
        <p>متن‌های محتوایی (عنوان‌ها، متن بخش‌ها، منوها، صفحات و…) در ویرایشگر خودشان فیلد فارسی و انگلیسی جداگانه دارند و به این جدول نیاز ندارند.</p>
        <p>این جدول فقط برای متن‌های ثابتی است که در قالب صفحه یک‌جا نوشته شده‌اند (دکمه‌ها، برچسب‌های کنترل‌های کلاژ، متن دسترس‌پذیری و…).</p>
        <p class="muted">تغییرات بعد از ذخیره، با بارگذاری بعدی صفحه اعمال می‌شوند.</p>
      </div>
    </div>
    <?php if ($row && $canEdit && !empty($seeded)): ?>
      <div class="card"><div class="card-body small"><p class="hint" style="margin:0">این ردیف از ترجمه‌های پایهٔ رابط سایت است و حذف نمی‌شود (با بروزرسانی دوباره ساخته نمی‌شود). برای تغییر، متن انگلیسی یا اسپانیایی آن را ویرایش کنید.</p></div></div>
    <?php elseif ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('translations/' . $row['id'] . '/delete') ?>" data-confirm="این ترجمه حذف شود؟ حذف آن دائمی است و با بروزرسانی برنمی‌گردد."><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف ترجمه</button></form>
    <?php endif; ?>
  </div>
</div>
