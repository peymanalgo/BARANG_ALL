<?php
/**
 * Shown when the site is installed but the database cannot be reached (503).
 * @var string $hint @var array{host:string,name:string,user:string,error:string}|null $detail
 */
$detail ??= null;
?>
<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>خطای اتصال به پایگاه داده</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F5F1E8;color:#172232;font:16px/1.9 Vazirmatn,Tahoma,sans-serif}main{max-width:680px;padding:40px 24px}h1{color:#0C286E;font-size:26px;margin:0 0 12px}code,pre{font-family:Consolas,monospace;direction:ltr;display:inline-block;background:#fff;padding:2px 8px;border-radius:6px}pre{display:block;padding:12px;white-space:pre-wrap;margin:10px 0}.box{background:#fff;border:1px solid #DADDE3;border-radius:14px;padding:18px 22px;margin-top:16px}ol{padding-inline-start:20px;margin:8px 0}</style></head>
<body><main>
<h1>اتصال به پایگاه داده ممکن نیست</h1>
<p>سایت نصب شده ولی با اطلاعات فایل <code>.env</code> نمی‌تواند به MySQL وصل شود. محتوا آسیب ندیده است؛ فقط تنظیمات اتصال را درست کنید.</p>
<div class="box"><strong>علت احتمالی:</strong><p><?= e($hint) ?></p></div>
<?php if ($detail): ?>
<div class="box"><strong>مقادیر فعلی (APP_DEBUG روشن است):</strong>
<pre>DB_HOST=<?= e($detail['host']) ?>
DB_NAME=<?= e($detail['name']) ?>
DB_USER=<?= e($detail['user']) ?>
خطای سرور: <?= e($detail['error']) ?></pre>
<p style="font-size:13px;color:#555B60">بعد از رفع مشکل در <code>.env</code> مقدار <code>APP_DEBUG=false</code> را برگردانید.</p></div>
<?php else: ?>
<p style="font-size:14px;color:#555B60">برای دیدن جزئیات دقیق، موقتاً در <code>.env</code> مقدار <code>APP_DEBUG=true</code> بگذارید و صفحه را دوباره باز کنید؛ جزئیات در <code>storage/logs/app-*.log</code> هم ثبت می‌شود.</p>
<?php endif; ?>
<div class="box"><strong>چک‌لیست سریع:</strong><ol>
<li>در دایرکت‌ادمین → <b>MySQL Management</b> نام دقیق دیتابیس و نام کاربری را کپی کنید؛ هر دو پیشوند نام کاربری حساب را دارند (مثلاً <code>b2brngir_db</code>).</li>
<li>رمز دیتابیس را در همان صفحه Reset کنید و در <code>DB_PASS</code> بگذارید؛ اگر نویسه‌ی خاصی دارد کل مقدار را داخل <code>"…"</code> بگذارید.</li>
<li><b>Domain Setup → PHP Settings</b>: تیک <code>pdo_mysql</code> برای نسخه‌ی PHP انتخاب‌شده باشد.</li>
<li>فایل <code>.env</code> را ذخیره کنید و صفحه را رفرش کنید.</li>
</ol></div>
</main></body></html>
