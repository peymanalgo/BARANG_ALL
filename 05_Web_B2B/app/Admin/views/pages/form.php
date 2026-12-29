<?php /** @var array|null $row @var int|null $id @var array $menuLinks @var array $forms @var int $visits @var callable $can */
$canEdit = $can('page.edit');
$v = static function (string $k, string $d = '') use ($row, $old) {
    if (array_key_exists($k, $old)) {
        return (string) $old[$k];
    }
    return $row ? (string) ($row[$k] ?? '') : $d;
};
$siteUrl = config('app.url') ?: ('http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
$isDraft = $row && $row['status'] !== 'published';
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc"><?= $row ? 'آخرین ویرایش: ' . e(jalali($row['updated_at'])) . ' · بازدید ۳۰ روز اخیر: ' . fa_num($visits) : 'یک صفحه جدید بسازید؛ پس از ذخیره، نشانی آن در دسترس قرار می‌گیرد.' ?></p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('pages') ?>"><?= admin_icon('chevron-right', 14) ?> همه صفحات</a>
    <?php if ($row && !$isDraft): ?><a class="btn btn-gold" href="<?= h($siteUrl) ?>/<?= e($row['slug']) ?>" target="_blank" rel="noopener"><?= admin_icon('external', 15) ?> مشاهده در سایت</a>
    <?php elseif ($row): ?><a class="btn btn-gold" href="<?= h($siteUrl) ?>/<?= e($row['slug']) ?>?preview=1" target="_blank" rel="noopener"><?= admin_icon('eye', 15) ?> پیش‌نمایش پیش‌نویس</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div class="card">
    <div class="card-body">
      <?= admin_form_open($row ? admin_url('pages/' . $row['id']) : admin_url('pages'), ['id' => 'page-form']) ?>
      <div class="form">
        <?= admin_field(['name' => 'title_fa', 'label' => 'عنوان صفحه (فارسی)', 'value' => $v('title_fa'), 'required' => true, 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'title_en', 'label' => 'عنوان صفحه (انگلیسی)', 'value' => $v('title_en'), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'slug', 'label' => 'نشانی صفحه (نامک)', 'value' => $v('slug'), 'dir' => 'ltr', 'required' => true, 'hint' => 'حروف کوچک انگلیسی، عدد و خط تیره. نشانی صفحه: /نامک', 'badge' => '/' . ($v('slug') ?: '…')]) ?>
        <?= admin_field(['name' => 'excerpt_fa', 'label' => 'خلاصه صفحه (فارسی)', 'type' => 'textarea', 'value' => $v('excerpt_fa'), 'readonly' => !$canEdit, 'hint' => 'در بالای متن صفحه و به‌عنوان توضیح موتورهای جستجو نمایش داده می‌شود.']) ?>
        <?= admin_field(['name' => 'excerpt_en', 'label' => 'خلاصه صفحه (انگلیسی)', 'type' => 'textarea', 'value' => $v('excerpt_en'), 'dir' => 'ltr', 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'body_fa', 'label' => 'متن صفحه (فارسی)', 'type' => 'html', 'value' => $v('body_fa'), 'rows' => 12, 'readonly' => !$canEdit]) ?>
        <?= admin_field(['name' => 'body_en', 'label' => 'متن صفحه (انگلیسی)', 'type' => 'html', 'value' => $v('body_en'), 'rows' => 12, 'dir' => 'ltr', 'dir_en' => 'ltr', 'readonly' => !$canEdit, 'hint' => 'اگر خالی باشد، در حالت انگلیسی متن فارسی نمایش داده می‌شود.']) ?>
        <?php if ($forms): ?>
        <div class="field">
          <div class="field-label"><label>فرم داخل صفحه</label></div>
          <div class="checks" style="flex-wrap:wrap;gap:8px">
            <?php foreach ($forms as $fm): ?><button type="button" class="btn btn-light btn-xs" data-copy="[form:<?= h($fm['key']) ?>]" title="کد کوتاه را کپی کن"><?= admin_icon('copy', 13) ?> <?= e($fm['title_fa'] ?: $fm['key']) ?> <code class="mono">[form:<?= h($fm['key']) ?>]</code></button><?php endforeach; ?>
          </div>
          <p class="hint">برای قرار دادن یک فرم در متن صفحه، کد کوتاه آن را کپی کنید و در ویرایشگر متن، در یک خط جدا قرار دهید.</p>
        </div>
        <?php endif; ?>
        <?php if ($canEdit): ?>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" name="status" value="published"><?= admin_icon('check') ?> ذخیره</button>
          <button class="btn btn-light" type="submit" name="status" value="draft">ذخیره به‌عنوان پیش‌نویس</button>
        </div>
        <?php endif; ?>
      </div>
      </form>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>انتشار</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>وضعیت</dt><dd><?= $row ? ($isDraft ? admin_badge('پیش‌نویس', 'warn') : admin_badge('منتشرشده', 'ok')) : admin_badge('پیش‌نویس', 'warn') ?><?php if ($isDraft): ?><div class="hint">پیش‌نویس فقط برای کاربران کنترل‌پنل با «پیش‌نمایش» دیده می‌شود.</div><?php endif; ?></dd>
          <dt>زبان‌ها</dt><dd>فارسی<?= $row && $row['body_en'] ? ' + انگلیسی' : ' (فقط)' ?></dd>
          <dt>پیوند در منوها</dt><dd><?php if ($menuLinks): ?><?php foreach ($menuLinks as $ml): ?><?= admin_badge(($ml['menu'] === 'footer' ? 'فوتر' : 'منوی اصلی') . ': ' . $ml['title_fa'], 'info') ?> <?php endforeach; ?><?php else: ?><span class="muted">در منویی نیست</span> — از بخش «منوها» اضافه کنید<?php endif; ?></dd>
        </dl>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>چیدمان، تصویر و سئو</h2></div>
      <div class="card-body">
        <div class="form">
          <?= admin_field(['name' => 'template', 'label' => 'چیدمان صفحه', 'type' => 'select', 'options' => ['default' => 'متن در ستون خوانا (۸۲۰px)', 'full' => 'متن تمام‌عرض'], 'value' => $v('template', 'default') ?: 'default', 'readonly' => !$canEdit, 'form' => 'page-form', 'hint' => '«تمام‌عرض» برای جدول‌ها و صفحه‌هایی با فرم مناسب است.']) ?>
          <?= admin_field(['name' => 'image', 'label' => 'تصویر صفحه', 'type' => 'image', 'value' => $v('image'), 'readonly' => !$canEdit, 'form' => 'page-form', 'hint' => 'در بالای متن صفحه و در اشتراک‌گذاری شبکه‌های اجتماعی نمایش داده می‌شود.']) ?>
          <?= admin_field(['name' => 'seo_title_fa', 'label' => 'عنوان سئو (فارسی)', 'value' => $v('seo_title_fa'), 'readonly' => !$canEdit, 'form' => 'page-form', 'hint' => 'اختیاری؛ اگر خالی باشد عنوان صفحه استفاده می‌شود.']) ?>
          <?= admin_field(['name' => 'seo_title_en', 'label' => 'عنوان سئو (انگلیسی)', 'value' => $v('seo_title_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'page-form']) ?>
          <?= admin_field(['name' => 'meta_fa', 'label' => 'توضیح متا (فارسی)', 'type' => 'textarea', 'value' => $v('meta_fa'), 'readonly' => !$canEdit, 'form' => 'page-form']) ?>
          <?= admin_field(['name' => 'meta_en', 'label' => 'توضیح متا (انگلیسی)', 'type' => 'textarea', 'value' => $v('meta_en'), 'dir' => 'ltr', 'readonly' => !$canEdit, 'form' => 'page-form']) ?>
          <?= admin_field(['name' => 'sort', 'label' => 'ترتیب نمایش', 'type' => 'number', 'value' => $v('sort', '0'), 'readonly' => !$canEdit, 'form' => 'page-form']) ?>
        </div>
        <p class="hint mt">فیلدهای این کارت همراه با دکمه «ذخیره» در فرم اصلی ذخیره می‌شوند.</p>
      </div>
    </div>
    <?php if ($row && $canEdit): ?>
      <form method="post" action="<?= admin_url('pages/' . $row['id'] . '/delete') ?>" data-confirm="این صفحه حذف شود؟<?php if ($menuLinks): ?> پیوند آن در <?= fa_num(count($menuLinks)) ?> آیتم منو بعد از حذف به صفحه ۴۰۴ می‌رود.<?php endif; ?>"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف صفحه</button></form>
    <?php endif; ?>
  </div>
</div>
