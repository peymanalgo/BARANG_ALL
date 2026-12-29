<?php
/** Standalone 503 page shown while maintenance mode is on. @var App\Site\SiteData $sd @var string $message */
$logo = (string) $sd->s('header', 'logo', '/media/seed/brand/logo.webp');
$text = trim($message) !== '' ? $message : 'سایت در حال به‌روزرسانی است و به‌زودی بازمی‌گردد. لطفاً کمی بعد دوباره سر بزنید.';
?>
<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>در حال به‌روزرسانی — <?= e($sd->v($sd->s('site', 'title'), 'BARANG')) ?></title><link rel="stylesheet" href="<?= h(asset('/assets/css/barang.css')) ?>"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F5F1E8;color:#172232;font:16px/2 Vazirmatn,Tahoma,sans-serif}main{max-width:560px;padding:40px 24px;text-align:center}img{height:56px;width:auto;margin:0 0 24px}h1{color:#0C286E;font-size:26px;margin:0 0 12px}p{margin:0;color:#555B60}</style></head><body><main><img alt="" src="<?= h(media_url($logo)) ?>"><h1>در حال به‌روزرسانی</h1><p><?= e($text) ?></p></main></body></html>
