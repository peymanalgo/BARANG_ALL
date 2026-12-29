<?php
/** @var array|null $row @var callable $can */
$canEdit = $can('hero.edit');
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">هر دنیا یک زبانه در نوار پایین کلاژ است. تصویر «زبانه» روی دکمه انتخاب نشان داده می‌شود و «تصویر پیش‌فرض صحنه» پس‌زمینه صحنه‌هایی است که تصویر اختصاصی ندارند.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('hero') ?>"><?= admin_icon('chevron-right', 14) ?> همه دنیاها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>دنیای کلاژ</h2></div>
      <div class="card-body">
        <?= admin_form_open($row ? admin_url('hero/worlds/' . $row['id']) : admin_url('hero/worlds'), ['id' => 'world-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'name_fa', 'label' => 'نام (فارسی)', 'value' => $v('name_fa'), 'required' => true, 'readonly' => !$canEdit, 'half' => true, 'hint' => 'نام زبانه در نوار انتخاب کلاژ (متن انگلیسی آن در حالت انگلیسی سایت نمایش داده می‌شود).']) ?>
          <?= admin_field(['name' => 'name_en', 'label' => 'نام (انگلیسی)', 'value' => $v('name_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'aria_fa', 'label' => 'متن دسترس‌پذیری زبانه (فارسی)', 'value' => $v('aria_fa'), 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'aria_en', 'label' => 'متن دسترس‌پذیری زبانه (انگلیسی)', 'value' => $v('aria_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'half' => true]) ?>
          <?= admin_field(['name' => 'accent', 'label' => 'رنگ تاکید دنیا', 'type' => 'color', 'value' => $v('accent', '#0C286E'), 'readonly' => !$canEdit, 'half' => true, 'hint' => 'در نوار پیشرفت و حاشیه‌های کلاژ استفاده می‌شود.']) ?>
          <?= admin_field(['name' => 'heritage', 'label' => 'این دنیا «میراث ایرانی» است (صحنه‌های آن پس‌زمینه میراث دارند)', 'type' => 'checkbox', 'value' => $row ? (string) $row['heritage'] : '0', 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'enabled', 'label' => 'نمایش این دنیا در کلاژ', 'type' => 'checkbox', 'value' => $row ? (string) $row['enabled'] : '1', 'readonly' => !$canEdit]) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
    <?php if ($row): ?>
      <div class="card">
        <div class="card-head"><h2>صحنه‌های این دنیا</h2><?php if ($canEdit): ?><a class="btn btn-light btn-sm" href="<?= admin_url('hero/worlds/' . $row['id'] . '/scenes/new') ?>"><?= admin_icon('plus', 14) ?> صحنه جدید</a><?php endif; ?></div>
        <div class="card-body tight">
          <table class="table">
            <thead><tr><th>چیدمان</th><th>دسته</th><th>قطعه‌ها</th><th>نمایش</th><th style="text-align:end">عملیات</th></tr></thead>
            <tbody>
            <?php foreach (App\Core\Database::fetchAll('SELECT s.*, (SELECT COUNT(*) FROM collage_pieces p WHERE p.scene_id = s.id) AS pieces FROM collage_scenes s WHERE s.world_id = ? ORDER BY s.sort, s.id', [$row['id']]) as $s): ?>
              <tr>
                <td><span class="cell-main"><?= e($s['arrangement_fa'] ?: $s['arrangement_en'] ?: '—') ?></span><div class="cell-sub ltr"><?= e((string) $s['arrangement_en']) ?></div></td>
                <td>دسته <?= fa_num((int) $s['category'] + 1) ?></td>
                <td><?= fa_num((int) $s['pieces']) ?></td>
                <td><?= $s['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
                <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('hero/scenes/' . $s['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
              </tr>
            <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      </div>
    <?php endif; ?>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>تصاویر دنیا</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'thumb', 'label' => 'تصویر زبانه', 'type' => 'image', 'value' => $v('thumb'), 'readonly' => !$canEdit, 'form' => 'world-form', 'hint' => 'تصویر کوچک روی دکمه زبانه؛ ترجیحاً مربعی یا عمودی.']) ?>
          <?= admin_field(['name' => 'scene_image', 'label' => 'تصویر پیش‌فرض صحنه', 'type' => 'image', 'value' => $v('scene_image'), 'readonly' => !$canEdit, 'form' => 'world-form', 'hint' => 'پس‌زمینه صحنه‌هایی که تصویر اختصاصی ندارند.']) ?>
        </div>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('hero/worlds/' . $row['id'] . '/delete') ?>" data-confirm="این دنیا همراه با همه صحنه‌ها و قطعه‌های آن حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف دنیا</button></form>
    <?php endif; ?>
  </div>
</div>
