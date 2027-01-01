<?php /** @var array|null $row @var array $fields @var array $types @var array $autocomplete @var array $optionTypes @var callable $can */
$canEdit = $can('form.edit');
$isNew = !$row;
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$fieldsOld = array_key_exists('fields', $old) ? (array) $old['fields'] : null;
$fields = $fieldsOld ?? ($fields ?: []);
if (!$fields) {
    $fields = [['name' => '', 'type' => 'text', 'label' => '', 'placeholder' => '', 'required' => 1, 'wide' => 0, 'autocomplete' => '', 'options_text' => '']];
}
$f = ['readonly' => !$canEdit, 'form' => 'form-form'];
$fieldRow = function (string|int $i, array $d) use ($f, $types, $autocomplete, $canEdit): void {
    $g = static fn (string $k): string => $i === '__i__' ? '' : (string) ($d[$k] ?? '');
    // label/placeholder arrive as name[fa|en|es] (or as flat label_fa… columns when re-filled)
    $lang = static function (string $base) use ($i, $d): array {
        $out = [];
        foreach (['fa', 'en', 'es'] as $l) {
            $out[$l] = $i === '__i__' ? '' : (string) (is_array($d[$base] ?? null) ? ($d[$base][$l] ?? '') : ($d[$base . '_' . $l] ?? ''));
        }
        return $out;
    };
    $fld = $f;
    unset($fld['form']); // inside the main <form>
    ?>
    <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
      <legend>فیلد <span data-rep-num></span> <span class="muted small ltr" data-field-name><?= h($g('name')) ?></span></legend>
      <?php if ($canEdit): // read-only users get no buttons that could not be saved anyway ?>
      <div class="rep-actions">
        <button type="button" class="btn btn-light btn-xs" data-rep-up title="بالا" aria-label="بالا"><?= admin_icon('arrow-up', 14) ?></button>
        <button type="button" class="btn btn-light btn-xs" data-rep-down title="پایین" aria-label="پایین"><?= admin_icon('arrow-down', 14) ?></button>
        <button type="button" class="btn btn-danger btn-xs" data-rep-del title="حذف فیلد" aria-label="حذف فیلد"><?= admin_icon('trash', 14) ?></button>
      </div>
      <?php endif; ?>
      <div class="grid grid-4">
        <?= admin_field($fld + ['name' => 'fields[' . $i . '][label]', 'label' => 'برچسب', 'bi' => true, 'value' => $lang('label'), 'two' => true]) ?>
        <?= admin_field($fld + ['name' => 'fields[' . $i . '][name]', 'label' => 'نام فیلد', 'value' => $g('name'), 'dir' => 'ltr', 'required' => true, 'maxlength' => 60, 'hint' => 'حروف انگلیسی؛ در پیام‌های دریافتی با همین نام نمایش داده می‌شود.', 'attrs' => 'data-name-src']) ?>
        <?= admin_field($fld + ['name' => 'fields[' . $i . '][type]', 'label' => 'نوع فیلد', 'type' => 'select', 'options' => $types, 'value' => $g('type') ?: 'text']) ?>
        <?= admin_field($fld + ['name' => 'fields[' . $i . '][placeholder]', 'label' => 'متن راهنما', 'bi' => true, 'value' => $lang('placeholder'), 'two' => true]) ?>
        <?= admin_field($fld + ['name' => 'fields[' . $i . '][autocomplete]', 'label' => 'پرکردن خودکار', 'type' => 'select', 'options' => $autocomplete, 'value' => $g('autocomplete')]) ?>
        <div class="field">
          <div class="field-label"><span>ویژگی‌ها</span></div>
          <div class="checks">
            <label><input type="checkbox" name="fields[<?= h((string) $i) ?>][required]" value="1"<?= $g('required') === '1' ? ' checked' : '' ?><?= $canEdit ? '' : ' disabled' ?>> الزامی</label>
            <label><input type="checkbox" name="fields[<?= h((string) $i) ?>][wide]" value="1"<?= $g('wide') === '1' ? ' checked' : '' ?><?= $canEdit ? '' : ' disabled' ?>> تمام‌عرض (دو ستون)</label>
          </div>
        </div>
        <?= admin_field($fld + ['name' => 'fields[' . $i . '][options]', 'label' => 'گزینه‌ها (فهرست انتخاب / چندگزینه‌ای)', 'type' => 'textarea', 'plain' => true, 'rows' => 3, 'value' => $g('options_text'), 'hint' => 'فقط برای انواع «فهرست انتخاب» و «چندگزینه‌ای». هر خط یک گزینه: مقدار|عنوان فارسی|عنوان انگلیسی|عنوان اسپانیایی — مثال DTF|خدمات چاپ DTF|DTF print services|Servicios de impresión DTF']) ?>
      </div>
    </fieldset>
    <?php
};
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">فیلدها به همین ترتیب در سایت نمایش داده می‌شوند. فرم‌های «تماس با ما» و «درخواست همکاری» جای ثابت دارند در صفحه اصلی؛ هر فرم دیگری را با کد کوتاه <code class="mono">[form:کلید]</code> داخل متن هر صفحه (بخش «صفحات») قرار دهید.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('forms') ?>"><?= admin_icon('chevron-right', 14) ?> همه فرم‌ها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>فیلدهای فرم</h2><span class="sub">با پیکان‌ها ترتیب را عوض کنید</span></div>
      <div class="card-body">
        <?= admin_form_open($isNew ? admin_url('forms') : admin_url('forms/' . $row['id']), ['id' => 'form-form']) ?>
        <div class="repeater" data-repeater data-fields>
          <div class="repeater-rows" data-rep-rows>
            <?php foreach ($fields as $i => $d) { $fieldRow($i, (array) $d); } ?>
          </div>
          <div class="repeater-foot"><?php if ($canEdit): ?><button type="button" class="btn btn-light btn-sm" data-rep-add><?= admin_icon('plus', 15) ?> افزودن فیلد</button><?php endif; ?></div>
          <template data-rep-template><?php $fieldRow('__i__', []); ?></template>
        </div>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره فرم</button></div><?php endif; ?>
        </form>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مشخصات فرم</h2></div>
      <div class="card-body">
        <div class="form">
          <?php if ($isNew): ?>
            <?= admin_field(['name' => 'key', 'label' => 'کلید فرم', 'value' => $v('key'), 'dir' => 'ltr', 'required' => true, 'maxlength' => 40, 'readonly' => !$canEdit, 'form' => 'form-form', 'hint' => 'حروف کوچک انگلیسی و خط تیره؛ مثال support']) ?>
          <?php else: ?>
            <div class="field"><div class="field-label"><span>کلید فرم</span><span class="badge badge-light ltr"><?= h($row['key']) ?></span></div><p class="hint">کلید فرم‌های موجود تغییر نمی‌کند.</p></div>
          <?php endif; ?>
          <?= admin_field($f + ['name' => 'title', 'label' => 'عنوان', 'tri' => true, 'value' => ['fa' => $v('title_fa'), 'en' => $v('title_en'), 'es' => $v('title_es')]]) ?>
          <?= admin_field($f + ['name' => 'button', 'label' => 'متن دکمه ارسال', 'tri' => true, 'value' => ['fa' => $v('button_fa'), 'en' => $v('button_en'), 'es' => $v('button_es')]]) ?>
          <?= admin_field($f + ['name' => 'success', 'label' => 'پیام موفقیت', 'type' => 'textarea', 'plain' => true, 'tri' => true, 'rows' => 2, 'value' => ['fa' => $v('success_fa'), 'en' => $v('success_en'), 'es' => $v('success_es')]]) ?>
          <?= admin_field($f + ['name' => 'error', 'label' => 'پیام خطا', 'type' => 'textarea', 'plain' => true, 'tri' => true, 'rows' => 2, 'value' => ['fa' => $v('error_fa'), 'en' => $v('error_en'), 'es' => $v('error_es')]]) ?>
          <?= admin_field($f + ['name' => 'note', 'label' => 'یادداشت زیر فرم', 'tri' => true, 'value' => ['fa' => $v('note_fa'), 'en' => $v('note_en'), 'es' => $v('note_es')]]) ?>
          <?= admin_field($f + ['name' => 'enabled', 'label' => 'فرم در سایت فعال باشد', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1']) ?>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>اعلان ایمیل</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field($f + ['name' => 'notify', 'label' => 'با هر ارسال، یک نسخه به ایمیل بفرست', 'type' => 'checkbox', 'value' => $row ? (string) $row['notify'] : '0', 'hint' => 'برای ارسال ایمیل، هاست باید تابع mail یا SMTP را پشتیبانی کند؛ ارسال را از «نگهداشت سامانه ← ایمیل آزمایشی» بررسی کنید.']) ?>
          <?= admin_field($f + ['name' => 'email_to', 'label' => 'ایمیل گیرنده(ها)', 'type' => 'text', 'value' => $v('email_to'), 'dir' => 'ltr', 'maxlength' => 200, 'placeholder' => 'info@example.com, sales@example.com', 'hint' => 'چند نشانی را با کاما جدا کنید (حداکثر ۲۰۰ کاراکتر).']) ?>
        </div>
      </div>
    </div>
    <?php if ($row): ?>
      <div class="card">
        <div class="card-head"><h2>نمایش در سایت</h2></div>
        <div class="card-body">
          <?php if (in_array($row['key'], ['contact', 'partner'], true)): ?>
            <p class="hint">این فرم بخشی از ساختار صفحه اصلی است و به‌صورت خودکار در «<?= e($row['key'] === 'partner' ? 'دیالوگ درخواست همکاری' : 'بخش همکاری و تماس') ?>» نمایش داده می‌شود.</p>
            <?php if ($row['key'] === 'partner'): ?>
            <p class="hint">دیالوگ همکاری خدمتِ انتخاب‌شده را فقط در فیلدی با نام <code class="ltr">service</code> پیش‌انتخاب می‌کند؛ مقدار هر گزینهٔ این فیلد باید دقیقاً با «کلید خدمت» (بخش خدمات) یکی باشد.</p>
            <?php endif; ?>
          <?php endif; ?>
          <div class="field">
            <div class="field-label"><span>کد کوتاه برای قرار دادن در متن صفحه</span></div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <code class="mono" style="font-size:15px;background:#F3EEE4;padding:6px 12px;border-radius:8px">[form:<?= h($row['key']) ?>]</code>
              <button type="button" class="btn btn-light btn-sm" data-copy="[form:<?= h($row['key']) ?>]"><?= admin_icon('copy', 14) ?> کپی</button>
              <a class="btn btn-light btn-sm" href="<?= admin_url('pages/new') ?>" target="_blank" rel="noopener"><?= admin_icon('plus', 14) ?> صفحه جدید با این فرم</a>
            </div>
            <p class="hint">در ویرایشگر متن صفحه، این کد را در یک خط جدا بنویسید؛ فرم با همان فیلدها و ترتیب جای آن نمایش داده می‌شود.</p>
          </div>
        </div>
      </div>
    <?php endif; ?>
    <?php if ($row && $canEdit && !in_array($row['key'], ['contact', 'partner'], true)): ?>
      <form method="post" action="<?= admin_url('forms/' . $row['id'] . '/delete') ?>" data-confirm="این فرم حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف فرم</button></form>
    <?php endif; ?>
  </div>
</div>
