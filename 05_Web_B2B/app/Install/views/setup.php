<?php
/** @var array $errors @var array $d @var array $requirements */
$ok = static fn (bool $v): string => $v ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>';
$allOk = !in_array(false, array_column($requirements, 'ok'), true);
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>نصب اولیه — BARANG B2B</title>
<link rel="stylesheet" href="<?= h(asset('/assets/css/fonts.css')) ?>">
<style>
*{box-sizing:border-box}body{margin:0;background:#F3EEE4;color:#172232;font:15px/1.9 Vazirmatn,Tahoma,sans-serif}
.wrap{max-width:860px;margin:48px auto;padding:0 20px}.card{background:#fff;border:1px solid #DADDE3;padding:28px 30px;margin-bottom:22px}
h1{color:#0C286E;font-size:26px;margin:0 0 6px}h2{color:#0C286E;font-size:17px;margin:0 0 14px}p.lead{margin:0 0 20px;color:#4C5662}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 18px}label{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:600}
input{border:1px solid #C9CED6;background:#fff;padding:10px 12px;font:inherit;border-radius:6px}input:focus{outline:2px solid #0C286E;outline-offset:1px}
.full{grid-column:1/-1}.req{list-style:none;padding:0;margin:0 0 10px}.req li{display:flex;gap:10px;align-items:center;padding:4px 0;font-size:14px}
.ok{color:#2E7D32;font-weight:700}.bad{color:#C62828;font-weight:700}.errors{background:#FDECEA;border:1px solid #F2B8B5;color:#8E1B14;padding:12px 16px;margin-bottom:16px;border-radius:8px}.errors li{list-style:none}
button{background:#0C286E;color:#fff;border:0;padding:13px 28px;font:inherit;font-weight:700;cursor:pointer;border-radius:8px}button:disabled{opacity:.5;cursor:not-allowed}
.note{font-size:12.5px;color:#4C5662;margin-top:14px}@media(max-width:640px){.grid{grid-template-columns:1fr}}
</style>
</head>
<body><div class="wrap">
<h1>نصب اولیه وب‌سایت برنگ</h1>
<p class="lead">این صفحه فقط یک بار نمایش داده می‌شود. اطلاعات دیتابیس MySQL و حساب مدیر کل را وارد کنید تا جداول، محتوای پیش‌فرض و کاربر مدیر ساخته شوند.</p>
<?php if ($errors): ?><ul class="errors"><?php foreach ($errors as $e): ?><li><?= e($e) ?></li><?php endforeach; ?></ul><?php endif; ?>
<form method="post" autocomplete="off">
<div class="card"><h2>بررسی نیازمندی‌ها</h2><ul class="req"><?php foreach ($requirements as $r): ?><li><?= $ok($r['ok']) ?> <?= e($r['message']) ?></li><?php endforeach; ?></ul></div>
<div class="card"><h2>پایگاه داده MySQL</h2><p class="note" style="margin:0 0 14px">در دایرکت‌ادمین از بخش «MySQL Management» یک دیتابیس و کاربر بسازید و اطلاعات آن را اینجا وارد کنید. اگر فایل <code>.env</code> را از قبل تنظیم کرده‌اید، همین مقادیر پیش‌فرض درست هستند.</p>
<div class="grid">
<label>میزبان (Host)<input name="db_host" value="<?= e($d['db_host']) ?>" required></label>
<label>پورت<input name="db_port" value="<?= e($d['db_port']) ?>" required inputmode="numeric"></label>
<label>نام دیتابیس<input name="db_name" value="<?= e($d['db_name']) ?>" required></label>
<label>نام کاربری دیتابیس<input name="db_user" value="<?= e($d['db_user']) ?>" required></label>
<label class="full">رمز عبور دیتابیس<input name="db_pass" type="password" value=""></label>
</div></div>
<div class="card"><h2>مدیر کل (ورود به /ADMIN)</h2>
<div class="grid">
<label>نام و نام خانوادگی<input name="admin_name" value="<?= e($d['admin_name']) ?>" required></label>
<label>نام کاربری<input name="admin_username" value="<?= e($d['admin_username']) ?>" required dir="ltr"></label>
<label>ایمیل<input name="admin_email" type="email" value="<?= e($d['admin_email']) ?>" required dir="ltr"></label>
<label>رمز عبور (حداقل ۸ کاراکتر)<input name="admin_password" type="password" minlength="8" required dir="ltr"></label>
</div></div>
<button type="submit" <?= $allOk ? '' : 'disabled' ?>>نصب و ساخت پایگاه داده</button>
</form>
</div></body></html>
