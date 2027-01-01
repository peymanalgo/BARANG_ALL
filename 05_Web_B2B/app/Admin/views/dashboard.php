<?php
/** @var array $stats @var array $recentSubs @var array $recentAudit @var int $version @var string $php @var string $dbVersion @var string $siteUrl @var array $sections @var array $user @var array|null $visits @var bool $maintenance @var callable $can */
$actionLabel = \App\Admin\AuditController::ACTIONS;
$subjectLabel = \App\Admin\AuditController::subjects();
$siteUrl = config('app.url') ?: ('http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
?>
<?= admin_alerts() ?>
<?php if ($maintenance): ?>
<div class="alert alert-warn"><?= admin_icon('alert') ?><div><strong>حالت تعطیلی (تعمیرات) روشن است.</strong> بازدیدکنندگان صفحه «در حال به‌روزرسانی» می‌بینند.<?php if ($can('system.edit')): ?> <a href="<?= admin_url('system') ?>">خاموش‌کردن</a><?php endif; ?></div></div>
<?php endif; ?>
<div class="page-head">
  <div>
    <h1>سلام، <?= e($user['name'] ?? '') ?> 👋</h1>
    <p class="desc">مروری بر وضعیت سایت و آخرین فعالیت‌ها</p>
  </div>
</div>

<div class="stats">
  <?php foreach ($stats as $s): ?>
    <a class="stat <?= e($s['class']) ?>" href="<?= h($s['url']) ?>"><span class="ic"><?= admin_icon($s['icon'], 22) ?></span><span><b><?= fa_num($s['value']) ?></b><span><?= e($s['label']) ?></span></span></a>
  <?php endforeach; ?>
</div>

<div class="grid grid-3" style="align-items:start">
  <div class="card">
    <div class="card-head"><h2>پیام‌های دریافتی اخیر</h2><a class="btn btn-light btn-sm" href="<?= admin_url('submissions') ?>">همه پیام‌ها <?= admin_icon('chevron-left', 14) ?></a></div>
    <div class="card-body tight">
      <div class="table-wrap">
      <table class="table">
        <thead>
        <tr><th scope="col">فرم</th><th scope="col">خلاصه</th><th scope="col">وضعیت</th><th scope="col">زمان</th></tr>
        </thead>
        
        <tbody>
        <?php foreach ($recentSubs as $s): $d = json_decode((string) $s['data'], true) ?: []; $first = ''; foreach ($d as $v) { if (is_array($v) && ($v['value'] ?? '') !== '') { $first = (string) $v['value']; break; } } ?>
          <tr>
            <td><?= admin_badge($s['form_title'] ?: (string) $s['form_key'], 'navy') ?></td>
            <td><a href="<?= admin_url('submissions/' . $s['id']) ?>" class="cell-main"><?= e(str_limit($first, 36)) ?></a></td>
            <td><?= admin_badge(\App\Admin\SubmissionsController::STATUS[$s['status']] ?? (string) $s['status'], \App\Admin\SubmissionsController::BADGE[$s['status']] ?? 'light') ?></td>
            <td class="cell-sub nowrap"><?= e(jalali($s['created_at'])) ?></td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$recentSubs): ?><tr><td colspan="4" class="center muted">پیامی دریافت نشده است.</td></tr><?php endif; ?>
        </tbody>
      </table>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>آخرین فعالیت‌ها</h2><a class="btn btn-light btn-sm" href="<?= admin_url('audit') ?>">گزارش کامل <?= admin_icon('chevron-left', 14) ?></a></div>
    <div class="card-body tight">
      <div class="table-wrap">
      <table class="table">
        <thead>
        <tr><th scope="col">کاربر</th><th scope="col">عملیات</th><th scope="col">زمان</th></tr>
        </thead>
        
        <tbody>
        <?php foreach ($recentAudit as $a): ?>
          <tr>
            <td class="cell-main"><?= e($a['username'] ?? 'سیستم') ?></td>
            <td class="cell-sub"><?= e($actionLabel[$a['action']] ?? $a['action']) ?> <?= e($subjectLabel[$a['subject']] ?? $a['subject']) ?><?php if ($a['subject_id']): ?> <span class="mono">#<?= e($a['subject_id']) ?></span><?php endif; ?></td>
            <td class="cell-sub nowrap"><?= e(jalali($a['created_at'])) ?></td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$recentAudit): ?><tr><td colspan="3" class="center muted">فعالیتی ثبت نشده است.</td></tr><?php endif; ?>
        </tbody>
      </table>
      </div>
    </div>
  </div>

  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>میان‌برها</h2></div>
      <div class="card-body">
        <div class="grid grid-2" style="gap:8px">
          <?php foreach (admin_nav() as $item): if (isset($item['header']) || !$can($item['perm'])) { continue; } if ($item['key'] === 'dashboard') { continue; } ?>
            <a class="btn btn-light" href="<?= h($item['url']) ?>" style="justify-content:flex-start"><?= admin_icon($item['icon'], 16) ?> <?= e($item['label']) ?></a>
          <?php endforeach; ?>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>وضعیت سامانه</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>نسخه محتوای سایت</dt><dd class="mono"><?= fa_num($version) ?></dd>
          <dt>نسخه PHP</dt><dd class="mono"><?= e($php) ?></dd>
          <dt>پایگاه داده</dt><dd class="mono">MySQL <?= e($dbVersion) ?></dd>
          <dt>محیط</dt><dd><?= config('app.env') === 'production' ? admin_badge('تولید', 'ok') : admin_badge('توسعه', 'warn') ?></dd>
          <dt>فصل‌های فعال</dt><dd><?= fa_num(count($sections)) ?></dd>
          <?php if ($can('system.view')): ?><dt>نگهداشت</dt><dd><a href="<?= admin_url('system') ?>">کش، پشتیبان، ایمیل، حالت تعطیلی</a></dd><?php endif; ?>
        </dl>
      </div>
    </div>
    <?php if ($visits): ?>
    <div class="card">
      <div class="card-head"><h2>بازدید سایت</h2><a class="btn btn-light btn-sm" href="<?= admin_url('visits') ?>">آمار کامل <?= admin_icon('chevron-left', 14) ?></a></div>
      <div class="card-body">
        <dl class="kv">
          <dt>امروز</dt><dd><b><?= fa_num($visits['summary']['today']) ?></b> <span class="muted small">(دیروز <?= fa_num($visits['summary']['yesterday']) ?>)</span></dd>
          <dt>این ماه</dt><dd><?= fa_num($visits['summary']['month']) ?> <span class="muted small">(کل <?= fa_num($visits['summary']['total']) ?>)</span></dd>
        </dl>
        <svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="<?= h($visits['spark']) ?>" fill="none" stroke="#0C286E" stroke-width="1.6" stroke-linejoin="round"/></svg>
        <p class="hint">۱۴ روز اخیر — ربات‌ها شمرده نمی‌شوند.</p>
      </div>
    </div>
    <?php endif; ?>
  </div>
</div>
