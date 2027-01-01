<?php /** @var int $range @var array $summary @var int $totalHits @var int $avg @var array $top @var string $bars @var int $max @var string $firstLabel @var string $lastLabel @var callable $can */
$canEdit = $can('stats.edit');
$topMax = $top ? max(1, (int) $top[0]['hits']) : 1;
?>
<div class="page-head">
  <div>
    <h1>آمار بازدید</h1>
    <p class="desc">بازدید صفحات سایت در <?= fa_num($range) ?> روز گذشته. ربات‌ها و خزنده‌های موتورهای جستجو جدا شمرده می‌شوند و در «بازدید» حساب نمی‌شوند.</p>
  </div>
  <div class="actions">
    <div class="tabs" style="margin:0;border:0">
      <?php foreach ([7 => '۷ روز', 30 => '۳۰ روز', 90 => '۹۰ روز'] as $r => $l): ?><a href="<?= admin_url('visits') ?>?range=<?= $r ?>" class="<?= $range === $r ? 'active' : '' ?>"><?= $l ?></a><?php endforeach; ?>
    </div>
    <?php if ($canEdit): ?><form method="post" action="<?= admin_url('visits/reset') ?>" data-confirm="همه‌ی آمار بازدید حذف شود؟ این کار برگشت‌پذیر نیست."><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> صفر کردن آمار</button></form><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="stats stats-5">
  <div class="stat gold"><span class="ic"><?= admin_icon('chart', 22) ?></span><span><b><?= fa_num($summary['today']) ?></b><span>بازدید امروز</span></span></div>
  <div class="stat"><span class="ic"><?= admin_icon('chart', 22) ?></span><span><b><?= fa_num($summary['yesterday']) ?></b><span>دیروز</span></span></div>
  <div class="stat green"><span class="ic"><?= admin_icon('chart', 22) ?></span><span><b><?= fa_num($summary['month']) ?></b><span>این ماه</span></span></div>
  <div class="stat"><span class="ic"><?= admin_icon('chart', 22) ?></span><span><b><?= fa_num($avg) ?></b><span>میانگین روزانه</span></span></div>
  <div class="stat red"><span class="ic"><?= admin_icon('activity', 22) ?></span><span><b><?= fa_num($summary['bots_today']) ?></b><span>ربات امروز</span></span></div>
</div>
<div class="grid grid-2" style="align-items:start">
  <div class="card">
    <div class="card-head"><h2>بازدید روزانه</h2><span class="sub"><?= e($firstLabel) ?> تا <?= e($lastLabel) ?> — مجموع <?= fa_num($totalHits) ?></span></div>
    <div class="card-body">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:240px;display:block" role="img" aria-label="نمودار بازدید روزانه">
        <line x1="0" y1="96" x2="100" y2="96" stroke="#DADDE3" stroke-width="0.4"/>
        <line x1="0" y1="56" x2="100" y2="56" stroke="#EEF0F3" stroke-width="0.3"/>
        <line x1="0" y1="16" x2="100" y2="16" stroke="#EEF0F3" stroke-width="0.3"/>
        <g fill="#0C286E"><?= $bars /* built in the controller from the day rows */ ?></g>
      </svg>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#555B60;margin-top:6px"><span><?= e($firstLabel) ?></span><span>بیشترین روز: <?= fa_num($max) ?> بازدید</span><span><?= e($lastLabel) ?></span></div>
      <p class="hint mt">میله‌های سرمه‌ای = بازدید انسان، بخش روشن بالای هر میله = ربات‌ها. برای دیدن عدد هر روز، نشانگر را روی میله نگه دارید.</p>
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h2>صفحات پربازدید</h2><span class="sub"><?= fa_num($range) ?> روز</span></div>
    <div class="card-body tight">
      <div class="table-wrap">
      <table class="table">
        <thead>
        <tr><th scope="col">صفحه</th><th scope="col">بازدید</th><th scope="col">سهم</th></tr>
        </thead>
        
        <tbody>
        <?php foreach ($top as $t): $pct = $t['hits'] / $topMax * 100; $path = $t['path'] === '' || $t['path'] === '/' ? '/' : '/' . ltrim($t['path'], '/'); ?>
          <tr>
            <td><a class="cell-main" href="<?= h($path) ?>" target="_blank" rel="noopener" dir="ltr" style="display:inline-block"><?= e($path === '/' ? '/' : $path) ?></a><?php if ($path === '/'): ?> <span class="muted small">صفحه اصلی</span><?php endif; ?></td>
            <td class="nowrap"><?= fa_num($t['hits']) ?></td>
            <td style="min-width:140px"><div style="height:8px;background:#EEF0F3;border-radius:99px;overflow:hidden"><div style="width:<?= round($pct, 1) ?>%;height:100%;background:#0C286E"></div></div></td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$top): ?><tr><td colspan="3" class="empty">هنوز بازدیدی ثبت نشده است.</td></tr><?php endif; ?>
        </tbody>
      </table>
      </div>
    </div>
  </div>
</div>
