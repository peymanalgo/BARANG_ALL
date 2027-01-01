<?php
/** @var array|null $row @var array $groups @var array $checked @var int $userCount @var callable $can */
$canEdit = $can('role.edit') && !empty($user['is_super']);
$isNew = !$row;
$isSuperRole = $row && (int) $row['is_super'] === 1;
$v = static fn (string $k, string $d = ''): string => (string) admin_old($k, $row ? (string) ($row[$k] ?? '') : $d);
$checkedOld = array_key_exists('perms', $old) ? array_map('intval', (array) $old['perms']) : $checked;
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc">برای هر بخش، «مشاهده» و «ویرایش» را جداگانه روشن کنید. انتخاب «ویرایش» به‌طور خودکار «مشاهده» را هم شامل می‌شود.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('roles') ?>"><?= admin_icon('chevron-right', 14) ?> همه نقش‌ها</a></div>
</div>
<?= admin_alerts() ?>
<?php if (!$canEdit): ?><div class="alert alert-info"><?= admin_icon('eye') ?><div>شما فقط می‌توانید این نقش را مشاهده کنید؛ تغییر دسترسی‌ها فقط برای مدیر کل سامانه ممکن است.</div></div><?php endif; ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مجوزهای نقش</h2>
        <?php if ($canEdit && !$isSuperRole): ?><div class="toolbar" style="margin:0"><button type="button" class="btn btn-light btn-sm" data-perms-all>انتخاب همه</button><button type="button" class="btn btn-light btn-sm" data-perms-view>فقط مشاهده‌ها</button><button type="button" class="btn btn-ghost btn-sm" data-perms-none>هیچ‌کدام</button></div><?php endif; ?>
      </div>
      <div class="card-body">
        <?= admin_form_open($isNew ? admin_url('roles') : admin_url('roles/' . $row['id']), ['id' => 'role-form']) ?>
        <table class="matrix" data-perms>
          <thead>
          <tr><th scope="col">بخش</th><th scope="col" style="width:120px">مشاهده</th><th scope="col" style="width:120px">ویرایش</th></tr>
          </thead>
          
          <?php foreach ($groups as $g => $info): ?>
            <tr class="grp"><td colspan="3"><?= e($g) ?></td></tr>
            <?php
            $items = $info['items'];
            // pair x.view with x.edit on one row
            $rowsP = [];
            foreach ($items as $p) {
                $mod = preg_replace('/\.(view|edit)$/', '', $p['key']);
                $rowsP[$mod][$p['key']] = $p;
            }
            foreach ($rowsP as $mod => $pair):
                $label = $pair[$mod . '.view']['label'] ?? ($pair[$mod . '.edit']['label'] ?? $mod);
                $label = preg_replace('/^\s*(مشاهده|ویرایش)\s*[:\-–]?\s*/u', '', $label);
            ?>
              <tr>
                <td><?= e($label) ?> <span class="muted small ltr"><?= e($mod) ?></span></td>
                <?php foreach (['view', 'edit'] as $act): $k = $mod . '.' . $act; ?>
                  <td><?php if (isset($pair[$k])): $on = $isSuperRole || in_array($pair[$k]['id'], $checkedOld, true); ?>
                    <input type="checkbox" name="perms[]" value="<?= $pair[$k]['id'] ?>"<?= $on ? ' checked' : '' ?><?= ($canEdit && !$isSuperRole) ? '' : ' disabled' ?> aria-label="<?= e($label) ?> — <?= $act === 'view' ? 'مشاهده' : 'ویرایش' ?>">
                  <?php else: ?><span class="muted">—</span><?php endif; ?></td>
                <?php endforeach; ?>
              </tr>
            <?php endforeach; ?>
          <?php endforeach; ?>
        </table>
        <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> <?= $isSuperRole ? 'ذخیره مشخصات نقش' : 'ذخیره مجوزها' ?></button></div><?php endif; ?>
        </form>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>مشخصات نقش</h2></div>
      <div class="card-body">
        <div class="form">
          <?php $f = ['readonly' => !$canEdit, 'form' => 'role-form']; ?>
          <?= admin_field($f + ['name' => 'name', 'label' => 'نام نقش', 'value' => $v('name'), 'required' => true, 'maxlength' => 120]) ?>
          <?= admin_field($f + ['name' => 'slug', 'label' => 'شناسه نقش', 'value' => $v('slug'), 'dir' => 'ltr', 'required' => true, 'maxlength' => 60, 'readonly' => !$canEdit || $isSuperRole || !empty($row['is_system']), 'hint' => 'حروف کوچک انگلیسی و خط تیره. شناسه‌ی نقش‌های پیش‌فرض سامانه (مدیر کل، مدیر، مدیر محتوا، ناظر) ثابت است؛ بروزرسانی‌ها با همین شناسه پیدا می‌شوند.']) ?>
          <?= admin_field($f + ['name' => 'description', 'label' => 'توضیح', 'type' => 'textarea', 'rows' => 3, 'maxlength' => 255, 'value' => $v('description')]) ?>
          <?php if ($isSuperRole): ?><p class="note-box">مدیر کل سامانه همیشه به همه بخش‌ها دسترسی کامل دارد و مجوزهایش قابل تغییر نیست.</p><?php endif; ?>
        </div>
      </div>
    </div>
    <?php if ($row): ?>
      <div class="card">
        <div class="card-head"><h2>کاربران با این نقش</h2><span class="sub"><?= fa_num($userCount) ?> کاربر</span></div>
        <div class="card-body small">
          <p>برای دیدن یا تغییر کاربران این نقش، <a href="<?= admin_url('users?role=' . (int) $row['id']) ?>">فهرست کاربران</a> را باز کنید.</p>
        </div>
      </div>
      <?php if ($canEdit && !(int) $row['is_system']): ?>
        <form method="post" action="<?= admin_url('roles/' . $row['id'] . '/delete') ?>" data-confirm="این نقش حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف نقش</button></form>
      <?php endif; ?>
    <?php endif; ?>
  </div>
</div>
