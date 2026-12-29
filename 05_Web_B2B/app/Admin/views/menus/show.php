<?php
/** @var array $menu @var array $items @var array $old @var callable $can */
$canEdit = $can('menu.edit');
$byParent = [];
foreach ($items as $it) {
    $byParent[(int) ($it['parent_id'] ?? 0)][] = $it;
}
$depth = static function (array $it) use ($items): int {
    $map = array_column($items, null, 'id');
    $d = 0;
    $p = (int) ($it['parent_id'] ?? 0);
    while ($p > 0 && $d < 10) {
        $d++;
        $p = (int) ($map[$p]['parent_id'] ?? 0);
    }
    return $d;
};
$row = null;
$row = function (array $it, int $level) use (&$row, $byParent, $items, $depth, $canEdit, $old): void {
    $id = (int) $it['id'];
    $o = $old['item_' . $id] ?? [];
    $kids = $byParent[$id] ?? [];
    ?>
    <tr data-id="<?= $id ?>" style="box-shadow:inset <?= $level ? 'inset-inline-start:' . ($level * 28) . 'px solid #E3E8F0' : 'none' ?>">
      <td style="padding-inline-start:<?= 12 + $level * 28 ?>px">
        <span class="cell-main"><?= e($o['title_fa'] ?? $it['title_fa']) ?></span>
        <?php if ($kids): ?><span class="badge badge-light"><?= fa_num(count($kids)) ?> زیرمنو</span><?php endif; ?>
        <div class="cell-sub ltr"><?= e($o['title_en'] ?? (string) $it['title_en']) ?></div>
      </td>
      <td><code class="cell-ltr"><?= e($o['url'] ?? $it['url']) ?></code></td>
      <td class="center"><?= $it['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?> <?php if ($it['target']): ?><?= admin_badge('پنجره جدید', 'info') ?><?php endif; ?></td>
      <td class="row-actions">
        <button class="btn btn-light btn-xs" type="button" data-toggle-row="<?= $id ?>"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('edit', 13) ?> ویرایش</button>
        <button class="btn btn-light btn-xs" type="submit" name="move" value="up" form="mi<?= $id ?>" title="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 13) ?></button>
        <button class="btn btn-light btn-xs" type="submit" name="move" value="down" form="mi<?= $id ?>" title="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 13) ?></button>
        <button class="btn btn-danger btn-xs" type="submit" name="delete" value="1" form="mi<?= $id ?>" data-confirm="این آیتم (و زیرمنوهای آن) حذف شود؟"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('trash', 13) ?></button>
      </td>
    </tr>
    <tr class="edit-row" data-edit-row="<?= $id ?>" hidden>
      <td colspan="4" style="background:#F8FAFD">
        <form id="mi<?= $id ?>" method="post" action="<?= admin_url('menus/items/' . $id) ?>" enctype="multipart/form-data" class="form" style="padding:8px 0">
          <?= \App\Core\Csrf::field() ?>
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));width:100%">
            <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان (فارسی)', 'value' => $o['title_fa'] ?? $it['title_fa'], 'required' => true, 'readonly' => !$canEdit, 'attrs' => 'form="mi' . $id . '"']) ?>
            <?= admin_field(['name' => 'title_en', 'label' => 'عنوان (انگلیسی)', 'value' => $o['title_en'] ?? (string) $it['title_en'], 'dir' => 'ltr', 'readonly' => !$canEdit, 'attrs' => 'form="mi' . $id . '"']) ?>
            <?= admin_field(['name' => 'url', 'label' => 'نشانی', 'value' => $o['url'] ?? $it['url'], 'type' => 'url', 'required' => true, 'placeholder' => '/about یا #services', 'readonly' => !$canEdit, 'attrs' => 'form="mi' . $id . '"', 'hint' => 'نشانی نسبی (مثل /about یا #services) یا نشانی کامل.']) ?>
            <?= admin_field(['name' => 'parent_id', 'label' => 'زیرمنوی', 'type' => 'select', 'value' => (string) ($o['parent_id'] ?? (string) $it['parent_id']), 'options' => ['' => '— سطح اصلی —'] + array_column(array_filter($items, static fn ($x) => (int) $x['id'] !== $id), 'title_fa', 'id'), 'readonly' => !$canEdit, 'attrs' => 'form="mi' . $id . '"']) ?>
            <?= admin_field(['name' => 'target', 'label' => 'باز شدن در پنجره جدید', 'type' => 'checkbox', 'value' => $it['target'] === '_blank' ? '1' : '0', 'readonly' => !$canEdit, 'attrs' => 'form="mi' . $id . '"']) ?>
            <?= admin_field(['name' => 'enabled', 'label' => 'فعال', 'type' => 'checkbox', 'value' => $it['enabled'] ? '1' : '0', 'readonly' => !$canEdit, 'attrs' => 'form="mi' . $id . '"']) ?>
          </div>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary btn-sm" type="submit"><?= admin_icon('check', 14) ?> ذخیره</button></div><?php endif; ?>
        </form>
      </td>
    </tr>
    <?php
    foreach ($kids as $kid) {
        $row($kid, $level + 1);
    }
};
?>
<div class="page-head">
  <div>
    <h1><?= e($menu['name']) ?></h1>
    <p class="desc">برای ویرایش یک آیتم روی «ویرایش» کلیک کنید. ترتیب با پیکان‌ها تغییر می‌کند.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('menus') ?>"><?= admin_icon('chevron-right', 14) ?> همه منوها</a></div>
</div>
<?= admin_alerts() ?>
<?php if ($canEdit): ?>
<div class="card">
  <div class="card-head"><h2><?= admin_icon('plus', 16) ?> افزودن آیتم جدید</h2></div>
  <div class="card-body">
    <form method="post" action="<?= admin_url('menus/' . $menu['id'] . '/items') ?>" enctype="multipart/form-data">
      <?= \App\Core\Csrf::field() ?>
      <div class="form">
        <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان (فارسی)', 'value' => $old['title_fa'] ?? '', 'required' => true, 'half' => true]) ?>
        <?= admin_field(['name' => 'title_en', 'label' => 'عنوان (انگلیسی)', 'value' => $old['title_en'] ?? '', 'dir' => 'ltr', 'half' => true]) ?>
        <?= admin_field(['name' => 'url', 'label' => 'نشانی', 'value' => $old['url'] ?? '', 'type' => 'url', 'required' => true, 'placeholder' => '/about یا #services', 'half' => true, 'two' => false]) ?>
        <?= admin_field(['name' => 'parent_id', 'label' => 'زیرمنوی', 'type' => 'select', 'value' => (string) ($old['parent_id'] ?? ''), 'options' => ['' => '— سطح اصلی —'] + array_column($items, 'title_fa', 'id'), 'half' => true]) ?>
        <?= admin_field(['name' => 'target', 'label' => 'باز شدن در پنجره جدید', 'type' => 'checkbox', 'value' => !empty($old['target']) ? '1' : '0', 'half' => true]) ?>
        <?= admin_field(['name' => 'enabled', 'label' => 'فعال', 'type' => 'checkbox', 'value' => '1', 'half' => true]) ?>
        <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('plus', 16) ?> افزودن به منو</button></div>
      </div>
    </form>
  </div>
</div>
<?php endif; ?>
<div class="card">
  <div class="card-head"><h2>آیتم‌های منو</h2><span class="sub"><?= fa_num(count($items)) ?> آیتم</span></div>
  <div class="card-body tight">
    <table class="table">
      <thead><tr><th>عنوان</th><th>نشانی</th><th>وضعیت</th><th style="text-align:end">عملیات</th></tr></thead>
      <tbody>
      <?php foreach ($byParent[0] ?? [] as $it) { $row($it, 0); } ?>
      <?php if (!$items): ?><tr><td colspan="4" class="empty">آیتمی وجود ندارد.</td></tr><?php endif; ?>
      </tbody>
    </table>
  </div>
</div>
<script>
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-toggle-row]');
  if (!b) { return; }
  var r = document.querySelector('[data-edit-row="' + b.getAttribute('data-toggle-row') + '"]');
  if (r) { r.hidden = !r.hidden; }
});
</script>
