<?php
/**
 * @var bool $isSuper @var array $requirements @var array $limits @var bool $gzip @var string $mailFrom @var int $maintenance @var array $cache @var int $uploads @var int $storage
 * @var int $tables @var string $dbSize @var int $schemaVersion @var string $appVersion @var array $logs @var callable $can
 */
$canEdit = $can('system.edit');
?>
<div class="page-head">
  <div>
    <h1>نگهداشت سامانه</h1>
    <p class="desc">ابزارهای عملیاتی هاست: خالی‌کردن کش، پشتیبان‌گیری از دیتابیس، بررسی ارسال ایمیل، حالت تعطیلی و وضعیت محیط. این‌جا چیزی به‌صورت خودکار حذف نمی‌شود؛ همه‌ی اقدامات با کلیک شما انجام می‌شود.</p>
  </div>
  <div class="actions"></div>
</div>
<?= admin_alerts() ?>
<?php if ($maintenance): ?>
<div class="alert alert-warn" style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap">
  <span><strong>حالت تعطیلی روشن است.</strong> بازدیدکنندگان عادی صفحه «در حال به‌روزرسانی» می‌بینند (کد ۵۰۳). فراموش نکنید بعد از کار آن را خاموش کنید.</span>
  <?php if ($canEdit): ?><form method="post" action="<?= admin_url('system/maintenance') ?>"><?= \App\Core\Csrf::field() ?><input type="hidden" name="on" value="0"><button class="btn btn-primary" type="submit">خاموش‌کردن حالت تعطیلی</button></form><?php endif; ?>
</div>
<?php endif; ?>
<div class="grid grid-2" style="align-items:start">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>کش و پشتیبان</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>کش صفحات</dt><dd><?= fa_num($cache['files']) ?> فایل — <?= e(bytes_format($cache['bytes'])) ?></dd>
          <dt>پشتیبان دیتابیس</dt><dd><?= fa_num($tables) ?> جدول — <?= e($dbSize) ?> مگابایت<?= $gzip ? '' : ' (خروجی بدون فشرده‌سازی؛ zlib روی هاست فعال نیست)' ?></dd>
          <dt>حجم فایل‌های بارگذاری‌شده</dt><dd><?= e(bytes_format($uploads)) ?></dd>
        </dl>
        <div class="form-actions" style="margin-top:12px">
          <?php if ($canEdit): ?><form method="post" action="<?= admin_url('system/cache') ?>" style="display:inline"><?= \App\Core\Csrf::field() ?><button class="btn btn-light" type="submit"><?= admin_icon('refresh', 15) ?> خالی‌کردن کش</button></form><?php endif; ?>
          <?php if ($isSuper): ?><a class="btn btn-primary" href="<?= admin_url('system/backup') ?>"><?= admin_icon('download', 15) ?> دانلود پشتیبان (<?= $gzip ? '.sql.gz' : '.sql' ?>)</a>
          <?php else: ?><span class="hint">دانلود پشتیبان فقط برای مدیر کل سامانه.</span><?php endif; ?>
        </div>
        <p class="hint">پشتیبان شامل کل دیتابیس (محتوا، تنظیمات، پیام‌ها، کاربران) است و از phpMyAdmin قابل بازگردانی است. فایل تصاویر درون آن نیست؛ پوشه <code class="mono">public/media/uploads</code> را جداگانه از File Manager دانلود کنید. پیش از هر به‌روزرسانی بزرگ یک پشتیبان بگیرید.</p>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>ایمیل</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>فرستنده (MAIL_FROM)</dt><dd class="ltr"><?= e($mailFrom !== '' ? $mailFrom : '— تنظیم نشده؛ ارسال ایمیل کار نمی‌کند') ?></dd>
        </dl>
        <?php if ($canEdit): ?>
        <?= admin_form_open(admin_url('system/test-email')) ?>
        <div class="form">
          <?= admin_field(['name' => 'to', 'label' => 'ارسال ایمیل آزمایشی به', 'type' => 'email', 'dir' => 'ltr', 'value' => (string) admin_old('to', (string) ($user['email'] ?? '')), 'required' => true, 'placeholder' => 'you@example.com', 'hint' => 'اعلان فرم‌ها، پاسخ به پیام‌ها و بازیابی رمز عبور از همین مسیر ارسال می‌شوند.']) ?>
          <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('mail', 15) ?> ارسال ایمیل آزمایشی</button></div>
        </div>
        </form>
        <?php endif; ?>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>حالت تعطیلی (تعمیرات)</h2></div>
      <div class="card-body">
        <p class="hint" style="margin-top:0">برای ویرایش‌های بزرگ یا انتقال هاست: سایت برای بازدیدکنندگان با کد ۵۰۳ و پیام «در حال به‌روزرسانی» نمایش داده می‌شود؛ کاربرانی که وارد کنترل‌پنل هستند سایت را عادی می‌بینند. متن پیام را در «تنظیمات عمومی سایت» عوض کنید.</p>
        <?php if ($canEdit && !$maintenance): ?><form method="post" action="<?= admin_url('system/maintenance') ?>" data-confirm="سایت برای بازدیدکنندگان عادی بسته شود؟"><?= \App\Core\Csrf::field() ?><input type="hidden" name="on" value="1"><button class="btn btn-danger" type="submit"><?= admin_icon('alert', 15) ?> روشن‌کردن حالت تعطیلی</button></form><?php endif; ?>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>وضعیت محیط</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>نسخه برنامه</dt><dd class="mono"><?= e($appVersion) ?> (schema v<?= fa_num($schemaVersion) ?>)</dd>
          <dt>محدودیت آپلود</dt><dd class="mono"><?= e($limits['upload_max_filesize']) ?> / فرم <?= e($limits['post_max_size']) ?></dd>
          <dt>حافظه PHP</dt><dd class="mono"><?= e($limits['memory_limit']) ?></dd>
          <dt>متغیرهای فرم</dt><dd class="mono"><?= e($limits['max_input_vars']) ?></dd>
          <dt>Opcache</dt><dd><?= $limits['opcache'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></dd>
          <dt>پوشه storage</dt><dd><?= e(bytes_format($storage)) ?></dd>
        </dl>
        <h3 style="font-size:14px;margin:14px 0 8px">نیازمندی‌ها</h3>
        <ul class="req-list">
          <?php foreach ($requirements as $r): ?>
          <li class="<?= $r['ok'] ? 'ok' : 'bad' ?>"><?= admin_icon($r['ok'] ? 'check' : 'alert', 14) ?> <?= e($r['message']) ?></li>
          <?php endforeach; ?>
        </ul>
      </div>
    </div>
    <?php if ($isSuper): ?>
    <div class="card">
      <div class="card-head"><h2>لاگ‌ها</h2>
        <form method="post" action="<?= admin_url('system/clear-logs') ?>" data-confirm="همه‌ی فایل‌های لاگ خالی شوند؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-light btn-sm" type="submit"><?= admin_icon('trash', 13) ?> خالی‌کردن لاگ‌ها</button></form>
      </div>
      <div class="card-body">
        <?php if (!$logs): ?><p class="hint">فایل لاگی وجود ندارد؛ خطایی ثبت نشده است.</p><?php endif; ?>
        <?php foreach ($logs as $name => $l): ?>
          <details class="log-block"<?= $name === 'php-error.log' && $l['lines'] ? ' open' : '' ?>>
            <summary><code class="mono"><?= e($name) ?></code> <span class="muted small">— <?= e(bytes_format($l['size'])) ?>، آخرین تغییر <?= e(jalali($l['time'])) ?>، <?= fa_num(count($l['lines'])) ?> خط آخر</span></summary>
            <?php if ($l['lines']): ?><pre class="ltr" dir="ltr"><?= e(implode("\n", $l['lines'])) ?></pre><?php else: ?><p class="hint">خالی</p><?php endif; ?>
          </details>
        <?php endforeach; ?>
        <p class="hint">خطاهای برنامه در <code class="mono">storage/logs/app-*.log</code> و خطاهای PHP در <code class="mono">php-error.log</code> (فقط در حالت اشکال‌زدایی) نوشته می‌شوند.</p>
      </div>
    </div>
    <?php endif; ?>
  </div>
</div>
