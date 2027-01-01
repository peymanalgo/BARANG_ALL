<?php
/** @var array $rows @var callable $can */
$canEdit = $can('sections.edit');
?>
<div class="page-head">
  <div>
    <h1>فصل‌ها و ترتیب بخش‌ها</h1>
    <p class="desc">هر بخش صفحه اصلی یک «فصل» است؛ نام فصل در نوار پایین صفحه و فهرست فصل‌ها نمایش داده می‌شود. برای تغییر ترتیب، ردیف‌ها را بکشید یا از پیکان‌ها استفاده کنید.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('settings/chapters') ?>"><?= admin_icon('list', 15) ?> متن‌های نوار فصل‌ها</a>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <?= admin_form_open(admin_url('sections'), ['id' => 'sections-form']) ?>
  <input type="hidden" name="order" data-order-input value="<?= e(implode(',', array_column($rows, 'id'))) ?>">
  <div class="card-body tight">
    <div class="table-wrap">
      <table class="table">
          <thead>
          <tr>
            <th scope="col" style="width:40px"></th>
            <th scope="col">نمایش</th>
            <th scope="col">نام فصل — نوار و فهرست فصل‌ها</th>
            <th scope="col">عنوان مدیریتی بخش</th>
            <th scope="col">رنگ فصل</th>
            <th scope="col">شناسه بخش (anchor)</th>
            <th scope="col">محتوا</th>
          </tr>
          </thead>
        
          
        
        <tbody data-sortable>
        <?php foreach ($rows as $r): $id = (int) $r['id']; $ro = $old[$id] ?? []; ?>
          <tr data-id="<?= $id ?>">
            <td class="nowrap">
              <span class="sortable-handle"><?= admin_icon('menu', 16) ?></span>
              <button type="button" class="btn btn-ghost btn-xs" data-move="up" title="بالا" aria-label="بالا"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-up', 14) ?></button>
              <button type="button" class="btn btn-ghost btn-xs" data-move="down" title="پایین" aria-label="پایین"<?= $canEdit ? '' : ' disabled' ?>><?= admin_icon('arrow-down', 14) ?></button>
            </td>
            <td class="check-cell"><input type="checkbox" name="rows[<?= $id ?>][enabled]" value="1"<?= $r['enabled'] ? ' checked' : '' ?><?= $canEdit ? '' : ' disabled' ?> aria-label="نمایش فصل"></td>
            <td class="cell-lang">
              <?php // the chapter name in its three languages: one tab per language ?>
              <?= admin_lang_tabs('sec' . $id, 'نام فصل', [
                'fa' => '<input class="input" id="sec' . $id . '_fa" name="rows[' . $id . '][chapter_fa]" value="' . h($ro['chapter_fa'] ?? $r['chapter_fa']) . '" required aria-label="نام فصل (فارسی)"' . ($canEdit ? '' : ' readonly') . '>',
                'en' => '<input class="input" id="sec' . $id . '_en" name="rows[' . $id . '][chapter_en]" value="' . h($ro['chapter_en'] ?? $r['chapter_en']) . '" dir="ltr" aria-label="نام فصل (انگلیسی)"' . ($canEdit ? '' : ' readonly') . '>',
                'es' => '<input class="input" id="sec' . $id . '_es" name="rows[' . $id . '][chapter_es]" value="' . h($ro['chapter_es'] ?? (string) ($r['chapter_es'] ?? '')) . '" dir="ltr" aria-label="نام فصل (اسپانیایی)"' . ($canEdit ? '' : ' readonly') . '>',
              ], [], ['fa' => true]) ?>
            </td>
            <td><input class="input" name="rows[<?= $id ?>][title_fa]" value="<?= e($ro['title_fa'] ?? $r['title_fa']) ?>" aria-label="عنوان مدیریتی بخش"<?= $canEdit ? '' : ' readonly' ?>></td>
            <td><input class="input" type="color" name="rows[<?= $id ?>][accent]" value="<?= e($ro['accent'] ?? ($r['accent'] ?: '#0C286E')) ?>" aria-label="رنگ فصل"<?= $canEdit ? '' : ' disabled' ?>></td>
            <td><code class="cell-sub"><?= e($r['anchor'] ?: $r['slug']) ?></code><div class="cell-sub"><?= e($r['slug']) ?></div></td>
            <td class="small">
              <?php
              $links = ['hero' => ['hero', 'هیرو و کلاژ'], 'story' => ['story', 'داستان ما'], 'film' => ['settings/film', 'فیلم برند'], 'system' => ['process', 'معماری تولید'], 'services' => ['services', 'خدمات'], 'knowledge' => ['knowledge', 'دانشنامه'], 'partnership' => ['partnership', 'همکاری و تماس']][$r['slug']] ?? null;
              if ($links): ?>
                <a class="btn btn-light btn-xs" href="<?= admin_url($links[0]) ?>"><?= e($links[1]) ?> <?= admin_icon('chevron-left', 12) ?></a>
              <?php else: ?>
                <span class="muted">—</span>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>
  <div class="pager">
    <span class="pager-info">شناسه بخش (anchor) ثابت است چون منوها و دکمه‌های سایت با آن پیوند می‌خورند.</span>
    <div class="pager-links">
      <span class="badge badge-gold" data-order-bar hidden>ترتیب تغییر کرد — برای اعمال، ذخیره کنید</span>
      <?php if ($canEdit): ?><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره فصل‌ها</button><?php endif; ?>
    </div>
  </div>
  </form>
</div>
