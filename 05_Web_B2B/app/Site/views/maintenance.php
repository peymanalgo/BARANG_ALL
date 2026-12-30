<?php
/** Standalone 503 page shown while maintenance mode is on. @var App\Site\SiteData $sd @var string $message */
use App\Core\Lang;
use App\Core\Sanitize;

$logo = (string) $sd->s('header', 'logo', '/media/seed/brand/logo.webp');
// The visitor's language is unknown here, so the message is shown in the three site languages.
$mm = $sd->s('site', 'maintenance_message');
$lines = [];
foreach (['fa' => 'rtl', 'en' => 'ltr', 'es' => 'ltr'] as $l => $dir) {
    $t = trim((string) Lang::pick($mm, $l));
    if ($t !== '' && !in_array($t, $lines, true)) {
        $lines[] = $t;
    }
}
if (!$lines) {
    $lines = ['سایت در حال به‌روزرسانی است و به‌زودی بازمی‌گردد. لطفاً کمی بعد دوباره سر بزنید.', 'The site is being updated and will be back shortly. Please check again soon.', 'El sitio se está actualizando y volverá en breve. Vuelve a comprobarlo más tarde.'];
}
$heads = ['fa' => 'در حال به‌روزرسانی', 'en' => 'Under maintenance', 'es' => 'En mantenimiento'];
?>
<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title><?= e($heads['fa']) ?> — <?= e($sd->v($sd->s('site', 'title'), 'BARANG')) ?></title><link rel="stylesheet" href="<?= h(asset('/assets/css/barang.css')) ?>"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F5F1E8;color:#172232;font:16px/2 Vazirmatn,Tahoma,sans-serif}main{max-width:560px;padding:40px 24px;text-align:center}img{height:56px;width:auto;margin:0 0 24px}h1{color:#0C286E;font-size:26px;margin:0 0 12px}h1 span{display:block}p{margin:0;color:#555B60}p+p{margin-top:10px;padding-top:10px;border-top:1px solid #E3DED2}</style></head><body><main><img alt="" src="<?= h(media_url($logo)) ?>"><h1><?php foreach ($heads as $l => $t): ?><span lang="<?= $l ?>" dir="<?= $l === 'fa' ? 'rtl' : 'ltr' ?>"><?= e($t) ?></span><?php endforeach; ?></h1><?php foreach ($lines as $t): ?><p><?= e(Sanitize::text($t)) ?></p><?php endforeach; ?></main></body></html>
