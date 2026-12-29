<?php
/** @var array|null $row @var callable $can */
$canEdit = $can('process.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">هر مرحله شامل کد، نام، توضیح کوتاه و یک تصویر مفهومی است.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('process') ?>"><?= admin_icon('chevron-right', 14) ?> همه مراحل</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div class="card">
    <div class="card-body">
      <?= admin_form_open($row ? admin_url('process/' . $row['id']) : admin_url('process'), ['id' => 'step-form']) ?>
      <div class="form">
        <?= admin_field(['name' => 'name_fa', 'label' => 'نام مرحله (فارسی)', 'value' => $v('name_fa'), 'required' => true, 'readonly' => !$canEdit, 'half' => true]) ?>
        <?= admin_field(['name' => 'name_en', 'label' => 'نام مرحله (انگلیسی)', 'value' => $v('name_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
        <?= admin_field(['name' => 'code', 'label' => 'کد مرحله', 'value' => $v('code'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true, 'hint' => 'مثال: ERP یا POD؛ در برچسب «۰۱ / ERP» نمایش داده می‌شود.']) ?>
        <?= admin_field(['name' => 'core', 'label' => 'هسته مرحله', 'value' => $v('core'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true, 'hint' => 'شناسه یکتا برای شمارنده پیمایش؛ اگر خالی بماند از نام انگلیسی ساخته می‌شود.']) ?>
        <?= admin_field(['name' => 'desc_fa', 'label' => 'توضیح (فارسی)', 'type' => 'textarea', 'value' => $v('desc_fa'), 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'desc_en', 'label' => 'توضیح (انگلیسی)', 'type' => 'textarea', 'value' => $v('desc_en'), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
        <?php if ($canEdit): ?>
        <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div>
        <?php endif; ?>
      </div>
      </form>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>تصویر و وضعیت</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'image', 'label' => 'تصویر مرحله', 'type' => 'image', 'value' => $v('image'), 'readonly' => !$canEdit, 'form' => 'step-form', 'hint' => 'تصویر مفهومی مرحله در گالری سمت چپ بخش معماری تولید.']) ?>
          <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این مرحله در سایت', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit, 'form' => 'step-form']) ?>
        </div>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('process/' . $row['id'] . '/delete') ?>" data-confirm="این مرحله حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف مرحله</button></form>
    <?php endif; ?>
  </div>
</div>
