<?php
/** @var array $worlds @var array $scenes @var array $layers @var array $families @var int $artCount @var array $index @var callable $can */
$canEdit = $can('hero.edit');
?>
<div class="page-head">
  <div>
    <h1>هیرو و کلاژ</h1>
    <p class="desc">بخش آغازین سایت یک کلاژ تعاملی است: هر «دنیا» (زبانه‌های پایین کلاژ) چند «صحنه» دارد و هر صحنه از چند «قطعه» تشکیل می‌شود که هر قطعه یک تصویر از کتابخانه هنر است. متن‌های این بخش در «متن‌های بخش» ویرایش می‌شود.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('hero/art') ?>"><?= admin_icon('image', 15) ?> کتابخانه هنر <span class="muted"><?= fa_num($artCount) ?></span></a>
    <a class="btn btn-light" href="<?= admin_url('settings/hero') ?>"><?= admin_icon('type', 15) ?> متن‌های بخش</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('hero/worlds/new') ?>"><?= admin_icon('plus', 16) ?> دنیای جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-head"><h2>دنیاها</h2><span class="sub">زبانه‌های انتخاب کلاژ؛ ترتیب با کشیدن ردیف‌ها یا پیکان‌ها تغییر می‌کند</span></div>
  <form method="post" action="<?= admin_url('hero/reorder') ?>" id="worlds-form">
    <?= \App\Core\Csrf::field() ?>
    <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($worlds, 'id'))) ?>">
    <div class="card-body tight">
      <div class="table-wrap">
      <table class="table">
        <tr><th scope="col" style="width:52px"></th><th scope="col">تصویر زبانه</th><th scope="col">دنیا</th><th scope="col">رنگ</th><th scope="col">میراث</th><th scope="col">صحنه‌ها</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
        <tbody data-sortable>
        <?php foreach ($worlds as $w): ?>
          <tr data-id="<?= $w['id'] ?>">
            <td class="nowrap">
              <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
              <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
              <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
            </td>
            <td><?= admin_thumb((string) ($w['thumb'] ?: $w['scene_image'])) ?></td>
            <td><span class="cell-main"><?= e($w['name_fa'] ?: $w['name_en']) ?></span><div class="cell-sub ltr"><?= e((string) $w['name_en']) ?></div></td>
            <td><span class="swatch" style="background:<?= e((string) $w['accent']) ?>" title="<?= e((string) $w['accent']) ?>"></span></td>
            <td><?= $w['heritage'] ? admin_badge('میراث', 'ok') : '<span class="muted">—</span>' ?></td>
            <td><?= fa_num((int) $w['scenes']) ?></td>
            <td><?= $w['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
            <td class="row-actions">
              <a class="btn btn-light btn-xs" href="<?= admin_url('hero/worlds/' . $w['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش دنیا' : 'مشاهده' ?></a>
              <?php if ($canEdit): ?><a class="btn btn-light btn-xs" href="<?= admin_url('hero/worlds/' . $w['id'] . '/scenes/new') ?>"><?= admin_icon('plus', 13) ?> صحنه جدید</a><?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$worlds): ?><tr><td colspan="8" class="empty">دنیایی تعریف نشده است.</td></tr><?php endif; ?>
        </tbody>
      </table>
      </div>
    </div>
    <div class="pager">
      <span class="pager-info"><?= fa_num(count($worlds)) ?> دنیا</span>
      <div class="pager-links">
        <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
        <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب</button><?php endif; ?>
      </div>
    </div>
  </form>
</div>

<div style="display:flex;flex-direction:column;gap:16px">
<?php foreach ($worlds as $w): $list = $scenes[(int) $w['id']] ?? []; ?>
  <div class="card">
    <div class="card-head">
      <h2><span class="swatch" style="background:<?= e((string) $w['accent']) ?>"></span> صحنه‌های «<?= e($w['name_fa'] ?: $w['name_en']) ?>»</h2>
      <?php if ($canEdit): ?><a class="btn btn-light btn-sm" href="<?= admin_url('hero/worlds/' . $w['id'] . '/scenes/new') ?>"><?= admin_icon('plus', 14) ?> صحنه جدید در این دنیا</a><?php endif; ?>
    </div>
    <form method="post" action="<?= admin_url('hero/scenes/reorder') ?>" id="scenes-form-<?= $w['id'] ?>">
      <?= \App\Core\Csrf::field() ?>
      <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($list, 'id'))) ?>">
      <div class="card-body tight">
        <div class="table-wrap">
        <table class="table">
          <tr><th scope="col" style="width:52px"></th><th scope="col">چیدمان</th><th scope="col">دسته</th><th scope="col">لایه</th><th scope="col">قطعه‌ها</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
          <tbody data-sortable>
          <?php foreach ($list as $s): ?>
            <tr data-id="<?= $s['id'] ?>">
              <td class="nowrap">
                <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
                <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
                <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
              </td>
              <td><span class="cell-main"><?= e($s['arrangement_fa'] ?: $s['arrangement_en'] ?: '—') ?></span><div class="cell-sub ltr"><?= e((string) $s['arrangement_en']) ?></div></td>
              <td>دسته <?= fa_num((int) $s['category'] + 1) ?><?= $s['heritage'] ? ' · ' . admin_badge('میراث', 'info') : '' ?></td>
              <td><?= e($layers[(int) $s['layer']] ?? (string) $s['layer']) ?><?= $s['has_edge'] ? ' ' . admin_badge('با لبه', 'info') : '' ?></td>
              <td><?= fa_num((int) $s['pieces']) ?></td>
              <td><?= $s['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
              <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('hero/scenes/' . $s['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش صحنه' : 'مشاهده' ?></a></td>
            </tr>
          <?php endforeach; ?>
          <?php if (!$list): ?><tr><td colspan="7" class="empty">صحنه‌ای ندارد.</td></tr><?php endif; ?>
          </tbody>
        </table>
        </div>
      </div>
      <?php if ($canEdit && $list): ?>
      <div class="pager">
        <span class="pager-info"><?= fa_num(count($list)) ?> صحنه</span>
        <div class="pager-links"><button class="btn btn-light btn-sm" type="submit"><?= admin_icon('check') ?> ذخیره ترتیب صحنه‌ها</button></div>
      </div>
      <?php endif; ?>
    </form>
  </div>
<?php endforeach; ?>
</div>

<div class="card">
  <div class="card-head"><h2>خانواده‌های جایگزینی قطعه‌ها</h2><span class="sub">تنظیم پیشرفته</span></div>
  <div class="card-body">
    <p class="hint" style="margin-top:0">در حالت «جایگزینی»، هر قطعه‌ی کلاژ هنگام رفتن به صحنه بعدی، تصویرش را با همان قطعه از صحنه‌های هم‌خانواده عوض می‌کند. هر خانواده یک فهرست از شماره صحنه‌ها است (بر اساس ترتیب زیر). صحنه‌ای که در هیچ خانواده‌ای نباشد، تنها تعویض می‌شود.</p>
    <div class="grid grid-2">
      <div>
        <?= admin_form_open(admin_url('hero/families'), ['id' => 'families-form']) ?>
        <div class="form">
          <?php
          $json = admin_old('families', json_encode($families ?: [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
          ?>
          <?= admin_field(['name' => 'families', 'label' => 'فهرست خانواده‌ها (JSON)', 'type' => 'textarea', 'value' => is_string($json) ? $json : '', 'rows' => 6, 'dir' => 'ltr', 'readonly' => !$canEdit, 'hint' => 'مثال: [[0,4],[1,3],[2,5]]']) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره خانواده‌ها</button></div><?php endif; ?>
        </div>
        </form>
      </div>
      <div>
        <p class="field-label">شماره‌گذاری صحنه‌های فعال</p>
        <ol class="plain-list">
          <?php foreach ($index as $i => $s): ?><li><b><?= fa_num($i) ?></b> — <?= e($s['world']) ?> / <span class="ltr"><?= e((string) ($s['arrangement_en'] ?: $s['arrangement_fa'])) ?></span></li><?php endforeach; ?>
          <?php if (!$index): ?><li class="muted">صحنه فعالی وجود ندارد.</li><?php endif; ?>
        </ol>
      </div>
    </div>
  </div>
</div>
