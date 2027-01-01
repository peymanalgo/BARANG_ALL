<?php
/** Settings group form. @var string $group @var array $g @var array $values @var array $parent @var array $old @var array $errors */
$canEdit = $can($g['perm'] . '.edit');
$valueOf = static fn (string $name) => array_key_exists($name, $old) ? $old[$name] : ($values[$name] ?? null);
$render = function (string $name, array $spec) use ($valueOf, $canEdit, $old): void {
    $type = $spec['type'] ?? 'text';
    $bi = !empty($spec['bi']);
    // short single inputs sit two per row; trilingual fields (three inputs) take the whole row
    $short = in_array($type, ['text', 'select', 'checkbox', 'url', 'email', 'image', 'video', 'color'], true) && !$bi;
    $val = $valueOf($name);
    if (!$bi && $type !== 'repeater' && is_array($val)) {
        $val = (string) ($val['fa'] ?? $val['en'] ?? reset($val)); // a field that used to be trilingual: its Persian part is the value now
    }
    $field = [
        'name' => $name, 'label' => $spec[0], 'type' => $type, 'bi' => $bi, 'value' => $val,
        'hint' => $spec['hint'] ?? '', 'options' => $spec['options'] ?? [], 'rows' => $spec['rows'] ?? 4,
        'required' => !empty($spec['required']), 'readonly' => !$canEdit,
        // addresses and e-mail addresses are always typed left-to-right
        'half' => $short, 'plain' => !empty($spec['plain']), 'dir' => (!empty($spec['ltr']) || ($spec['dir'] ?? '') === 'ltr' || in_array($type, ['url', 'email'], true) ? 'ltr' : 'auto'),
    ];
    if (!empty($spec['ltr']) || ($spec['dir'] ?? '') === 'ltr' || in_array($type, ['url', 'email'], true)) {
        $field['dir_en'] = 'ltr';
        $field['dir_es'] = 'ltr';
        $field['dir'] = 'ltr';
    }
    // failed submissions re-fill plain fields through admin_old(); trilingual ones read name[fa|en|es] from the old input themselves
    if (!$bi && !$short && $type !== 'checkbox' && is_string($field['value']) && array_key_exists($name, $old)) {
        $field['value'] = $old[$name];
    }
    if ($type === 'repeater') {
        $rows = (array) ($valueOf($name) ?: []);
        $subs = \App\Admin\SettingsSchema::repeater($name);
        $row = function (string|int $i, array $r) use ($name, $subs, $canEdit): void {
            ?>
            <fieldset class="rep-row" data-rep-row data-rep-index="<?= h((string) $i) ?>">
              <legend>ردیف <span data-rep-num></span></legend>
              <?php if ($canEdit): ?>
              <div class="rep-actions">
                <button type="button" class="btn btn-light btn-xs" data-rep-up title="بالا" aria-label="بالا"><?= admin_icon('arrow-up', 14) ?></button>
                <button type="button" class="btn btn-light btn-xs" data-rep-down title="پایین" aria-label="پایین"><?= admin_icon('arrow-down', 14) ?></button>
                <button type="button" class="btn btn-danger btn-xs" data-rep-del title="حذف" aria-label="حذف ردیف"><?= admin_icon('trash', 14) ?></button>
              </div>
              <?php endif; ?>
              <div class="grid grid-2">
              <?php foreach ($subs as $sub => $ss): $sv = $r[$sub] ?? null; $sv = $i === '__i__' ? '' : $sv; ?>
                <?= admin_field(['name' => $name . '[' . $i . '][' . $sub . ']', 'label' => $ss[0], 'type' => 'text', 'bi' => !empty($ss['bi']), 'value' => $sv, 'readonly' => !$canEdit, 'dir' => (!empty($ss['ltr']) ? 'ltr' : 'auto')]) ?>
              <?php endforeach; ?>
              </div>
            </fieldset>
            <?php
        };
        echo '<div class="field"><div class="field-label"><span>' . h($spec[0]) . '</span></div>';
        if ($spec['hint'] ?? '') {
            echo '<p class="hint">' . $spec['hint'] . '</p>';
        }
        echo '<div class="repeater" data-repeater><div class="repeater-rows" data-rep-rows>';
        foreach ($rows as $i => $r) {
            $row($i, (array) $r);
        }
        echo '</div><div class="repeater-foot">';
        if ($canEdit) {
            echo '<button type="button" class="btn btn-light btn-sm" data-rep-add>' . admin_icon('plus', 15) . ' افزودن ردیف</button>';
        }
        echo '</div><template data-rep-template>';
        $row('__i__', []);
        echo '</template></div></div>';
        return;
    }
    echo admin_field($field);
};
?>
<div class="page-head">
  <div>
    <h1><?= e($g['title']) ?></h1>
    <p class="desc"><?= e($g['desc']) ?></p>
  </div>
  <div class="actions">
    <?php if (!empty($parent) && $parent['url'] !== admin_url('settings/' . $group)): ?><a class="btn btn-light" href="<?= h($parent['url']) ?>"><?= admin_icon('layers', 15) ?> <?= e($parent['label']) ?></a><?php endif; ?>
    <a class="btn btn-light" href="<?= admin_url() ?>"><?= admin_icon('home', 15) ?> داشبورد</a>
  </div>
</div>
<?= admin_alerts() ?>
<?php if (!$canEdit): ?>
  <div class="alert alert-info"><?= admin_icon('eye') ?><div>شما فقط می‌توانید این بخش را مشاهده کنید؛ برای ویرایش به نقش خود دسترسی «مدیریت» بدهید.</div></div>
<?php endif; ?>
<div class="card">
  <div class="card-body">
    <?= admin_form_open(admin_url('settings/' . $group), ['id' => 'settings-form']) ?>
    <div class="form">
      <?php
      $open = false;
      foreach ($g['fields'] as $name => $spec) {
          if (!empty($spec['section'])) {
              if ($open) { echo '</div>'; }
              echo '<div class="form-section"><h2>' . admin_icon('edit', 16) . ' ' . h($spec['section']) . '</h2><div class="form">';
              $open = true;
          }
          $render((string) $name, $spec);
      }
      if ($open) { echo '</div></div>'; }
      ?>
      <div class="form-actions">
        <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره تغییرات</button><?php endif; ?>
      </div>
    </div>
    </form>
  </div>
</div>
