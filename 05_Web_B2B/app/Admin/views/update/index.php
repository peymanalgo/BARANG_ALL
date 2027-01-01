<?php
/**
 * «بروزرسانی سیستم»: two states — up to date (button disabled) / new version on GitHub (button enabled).
 * @var bool $enabled @var bool $canRun @var array|null $status @var array $backups @var array $updates @var string $updatesError @var callable $can
 */
use App\Core\Updater;

$repoUrl = 'https://github.com/' . Updater::REPO . '/tree/' . Updater::BRANCH . '/' . Updater::PATH;
$st = (string) ($status['state'] ?? 'error');
$icons = ['uptodate' => 'check', 'available' => 'download', 'blocked' => 'alert', 'error' => 'alert'];
$statusLabels = ['applied' => ['اجرا شده', 'badge-ok'], 'pending' => ['در انتظار اجرا', 'badge-warn'], 'changed' => ['بعد از اجرا تغییر کرده', 'badge-warn'], 'missing' => ['فایل موجود نیست', 'badge-error']];
?>
<div class="page-head">
  <div>
    <h1>بروزرسانی سیستم</h1>
    <p class="desc">فایل‌های نصب‌شده با شاخه‌ی <b><?= e(Updater::BRANCH) ?></b> در GitHub مقایسه می‌شود</p>
  </div>
  <div class="actions">
    <?php if ($enabled && $canRun): ?><a class="btn btn-light" href="<?= admin_url('update') ?>?refresh=1"><?= admin_icon('refresh', 15) ?> بررسی دوباره</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body upd-body">
    <?php if (!$enabled): ?>
    <div class="upd-status is-muted">
      <span class="upd-icon"><?= admin_icon('lock', 30) ?></span>
      <h2>در محیط توسعه غیرفعال است</h2>
      <p>بروزرسانی سیستم فقط در محیط عملیاتی (<code>APP_ENV=production</code>) کار می‌کند. این‌جا محیط توسعه است: تغییرات را اول در همین‌جا انجام دهید و به GitHub پوش کنید؛ سپس در سایت عملیاتی از همین صفحه دکمه‌ی «بروزرسانی» را بزنید.</p>
      <p class="hint">مخزن: <a href="<?= e($repoUrl) ?>" target="_blank" rel="noopener" class="ltr mono" style="font-size:12px"><?= e($repoUrl) ?></a></p>
    </div>
    <?php else: ?>
    <div class="upd-status is-<?= h($st) ?>" data-update-status>
      <span class="upd-icon"><?= admin_icon($icons[$st] ?? 'info', 34) ?></span>
      <h2><?= e($status['message']) ?></h2>
      <?php if ($st === 'uptodate'): ?>
      <p class="muted">آخرین بررسی: <?= e(jalali(date('Y-m-d H:i', (int) $status['checked']))) ?><?php if (!empty($status['remote'])): ?> — نسخه‌ی نصب‌شده با <?= e(Updater::BRANCH) ?> یکی است (<?= e($status['remote']['short']) ?>)<?php endif; ?>.
        <?php if (!empty($status['cached']) && (int) ($status['age'] ?? 0) >= 60): ?><br><span style="color:var(--warn)">این نتیجه از بررسیِ <?= fa_num((int) ceil($status['age'] / 60)) ?> دقیقه پیش است؛ اگر همین الان چیزی به GitHub پوش شده، بالای صفحه «بررسی دوباره» را بزنید.</span><?php endif; ?>
      </p>
      <?php elseif ($st === 'available'): ?>
      <p class="muted">
        <?= fa_num($status['changed']) ?> فایل تغییر کرده، <?= fa_num($status['missing']) ?> فایل جدید<?= $status['removed'] ? '، ' . fa_num($status['removed']) . ' فایل حذف‌شده' : '' ?> — <?= e(bytes_format($status['bytes'])) ?> دانلود.
        <?php if (!empty($status['remote'])): ?><br>آخرین تغییر در GitHub: <?= e(jalali($status['remote']['date'], false)) ?> — «<?= e($status['remote']['short']) ?>»<?php endif; ?>
      </p>
      <?php elseif ($st === 'blocked'): ?>
      <p class="muted">فایل‌های متفاوت: <?= fa_num($status['changed'] + $status['missing']) ?>. تا وقتی نسخه‌ی نصب‌شده با GitHub هماهنگ نشود، دکمه‌ی بروزرسانی فعال نمی‌شود.</p>
      <?php else: ?>
      <p class="upd-error"><?= e($status['error']) ?></p>
      <?php endif; ?>
    </div>
    <div class="upd-action">
      <?php if ($canRun): ?>
      <button type="button" class="btn btn-gold btn-lg" data-update-run<?= $st === 'available' ? '' : ' aria-disabled="true" disabled' ?>><?= admin_icon('refresh', 20) ?> بروزرسانی</button>
      <?php else: ?>
      <p class="hint">بروزرسانی فقط برای کاربرانی با دسترسی «مدیریت بروزرسانی سیستم» ممکن است.</p>
      <?php endif; ?>
    </div>
    <div class="upd-progress" data-update-progress hidden>
      <div class="upd-bar"><span data-update-bar></span></div>
      <p class="center" data-update-log>آماده‌سازی…</p>
    </div>
    <div class="upd-result" data-update-result hidden></div>
    <p class="hint center">فایل‌ها اول دانلود و بررسی می‌شوند و بعد جایگزین می‌شوند؛ فایل‌های جایگزین‌شده برای بازگشت نگه داشته می‌شوند و فایل‌های SQL (<code>database/updates</code>) قبل از کد جدید اجرا می‌شوند. <code>.env</code>، رسانه‌های آپلودشده و کش دست نمی‌خورند.</p>
    <?php endif; ?>
  </div>
</div>

<?php if ($enabled): ?>
<div class="grid grid-2" style="align-items:start">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>فایل‌های به‌روزرسانی پایگاه داده</h2></div>
      <div class="card-body">
        <?php if ($updatesError !== ''): ?><div class="alert alert-error"><?= admin_icon('alert') ?><div><?= e($updatesError) ?></div></div>
        <?php elseif (!$updates): ?><p class="muted">هنوز فایل SQL وجود ندارد.</p>
        <?php else: ?>
        <div class="table-wrap">
        <table class="table">
          <thead>
          <tr><th scope="col">فایل</th><th scope="col">وضعیت</th><th scope="col">زمان اجرا</th></tr>
          </thead>
          
          <tbody>
            <?php foreach ($updates as $u): $label = $statusLabels[$u['status']] ?? ['نامشخص', 'badge-light']; ?>
            <tr><td class="cell-ltr"><?= e($u['file']) ?></td><td><span class="badge <?= e($label[1]) ?>"><?= e($label[0]) ?></span></td><td class="nowrap"><?= $u['applied_at'] !== '' ? e(jalali($u['applied_at'])) : '—' ?></td></tr>
            <?php endforeach; ?>
          </tbody>
        </table>
        </div>
        <p class="hint">هر فایل فقط یک‌بار اجرا می‌شود؛ فایل‌های «در انتظار اجرا» با بروزرسانی بعدی (یا در اولین بازدید بعد از آپلود دستی) اجرا می‌شوند.</p>
        <?php endif; ?>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>نسخه‌های قابل بازگشت</h2></div>
      <div class="card-body">
        <?php if (!$backups): ?><p class="muted">هنوز از این صفحه بروزرسانی انجام نشده است.</p><?php else: ?>
        <?php foreach ($backups as $b): ?>
        <div class="upd-backup">
          <div><b><?= e(jalali($b['date'])) ?></b><span class="muted"> — <?= fa_num($b['files']) ?> فایل — نسخه‌ی <span class="mono"><?= e($b['sha']) ?></span></span></div>
          <?php if ($canRun): ?><button type="button" class="btn btn-light btn-sm" data-update-rollback="<?= h($b['dir']) ?>" data-confirm="فایل‌ها به وضعیت قبل از این بروزرسانی برگردند؟ تغییرات پایگاه داده خودکار برگشت داده نمی‌شود (پشتیبان پایگاه‌داده‌ی قبل از بروزرسانی در storage/update/db نگه داشته می‌شود).">بازگشت به این نسخه</button><?php endif; ?>
        </div>
        <?php endforeach; ?>
        <p class="hint">حداکثر <?= fa_num(Updater::MAX_KEEP) ?> نسخه‌ی اخیر نگه داشته می‌شود. پیش از هر بروزرسانی، یک پشتیبان کامل از پایگاه‌داده هم در <span class="ltr">storage/update/db</span> ساخته می‌شود.</p>
        <?php endif; ?>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>جزئیات</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>مخزن</dt><dd><a href="<?= e($repoUrl) ?>" target="_blank" rel="noopener" class="ltr" style="font-size:12px"><?= e(Updater::REPO) ?> · <?= e(Updater::BRANCH) ?> · <?= e(Updater::PATH) ?></a></dd>
          <?php if (!empty($status['remote'])): ?><dt>آخرین نسخه‌ی GitHub</dt><dd><span class="mono"><?= e($status['remote']['short']) ?></span> — <?= e(jalali($status['remote']['date'], false)) ?></dd><dt>توضیح</dt><dd><?= e($status['remote']['message']) ?></dd><?php endif; ?>
          <dt>نسخه‌ی نصب‌شده</dt><dd><?php if (!empty($status['local']['sha'])): ?><span class="mono"><?= e(substr($status['local']['sha'], 0, 7)) ?></span><?php if ($status['local']['date'] !== ''): ?> — <?= e(jalali($status['local']['date'])) ?><?php endif; ?><?php else: ?>ثبت نشده (با مقایسه‌ی فایل‌ها تعیین می‌شود)<?php endif; ?></dd>
          <dt>تفاوت‌ها</dt><dd><?= fa_num($status['changed'] + $status['missing']) ?> فایل<?= $status['removed'] ? ' + ' . fa_num($status['removed']) . ' فایل برای حذف' : '' ?></dd>
        </dl>
        <?php if (!empty($status['files'])): ?>
        <details class="inline-details"><summary>فهرست فایل‌ها</summary>
          <ul class="upd-files"><?php foreach ($status['files'] as $f): ?><li class="ltr"><?= e($f) ?></li><?php endforeach; ?></ul>
        </details>
        <?php endif; ?>
        <?php if (!empty($status['host'])): // server configuration is never replaced by the updater: a difference is only reported ?>
        <p class="hint" style="margin-top:10px"><?= admin_icon('alert', 14) ?> فایل‌های تنظیمات سرور زیر در نسخه‌ی جدید با نسخه‌ی نصب‌شده فرق دارند و به‌صورت خودکار جایگزین <strong>نمی‌شوند</strong> (تا قواعد اختصاصی هاست از بین نرود): <span class="ltr"><?= e(implode('، ', (array) $status['host'])) ?></span>. اگر این فایل‌ها را روی هاست دستکاری نکرده‌اید، محتوای جدید آن‌ها را از مخزن جایگزین کنید؛ در غیر این صورت قواعد جدید را دستی به فایل خود اضافه کنید.</p>
        <?php endif; ?>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>وضعیت سرور</h2></div>
      <div class="card-body">
        <ul class="req-list">
          <?php foreach (($status['requirements'] ?? []) as $r): ?>
          <li class="<?= $r['ok'] ? 'ok' : 'bad' ?>"><?= admin_icon($r['ok'] ? 'check' : 'alert', 14) ?> <?= e($r['label']) ?></li>
          <?php endforeach; ?>
        </ul>
      </div>
    </div>
  </div>
</div>
<?php endif; ?>
