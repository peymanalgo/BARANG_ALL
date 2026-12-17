# به‌روزرسانی گیت‌وی موبایل روی سرور — رفع ۴۰۱ِ درخواست‌های عمومی

زنجیرهٔ nginx → گیت‌وی (`127.0.0.1:8090`) → Core روی این سرور بالا و سالم است. یک ایراد مانده که در کد گیت‌وی بود و اصلاح شده است:

- **نشانه:** `https://erp-barang.ir/api/v1/public/site/settings` با هدر `X-Company-ID` → ۴۰۱ با `security.authentication.required`. بدون هدر هم ۴۰۱ می‌شود، چون گیت‌ویِ فعلی خودش این هدر را به هر درخواست اضافه می‌کند.
- **علت:** Core در محیط Production هر درخواستِ بی‌توکنی که `X-Company-ID` دارد رد می‌کند (`CompanyContextMiddleware`). endpointهای عمومی شرکتِ عمومیِ استقرار (`Catalog:PublicCompanyId`) را خودشان پیدا می‌کنند و به این هدر نیاز ندارند.
- **اصلاح** (کد گیت‌وی در GitHub، پوشهٔ `03_MOB_APP/gateway`، commit با عنوان `fix(mobile): gateway passes X-Company-ID on only next to a session`): هدر `X-Company-ID` فقط وقتی همراه با `Authorization` باشد به Core می‌رود؛ در درخواست بی‌توکن هرگز فرستاده نمی‌شود. کد اپ موبایل و APK تغییری نمی‌خواهد.

نشانهٔ اینکه نسخهٔ درست را دارید: در `gateway\src\server.ts` این عبارت هست: `passed on only next to a session`.

## گام‌ها (PowerShell با دسترسی Administrator)

**۰) بکاپ:** از پوشهٔ `dist` نصب فعلی گیت‌وی یک کپی بگیرید.

**۱) گرفتن کد اصلاح‌شده — یکی از دو راه:**

- راه «الف» (پیشنهادی، بدون npm و build): فایل `barang-mobile-server-kit.zip` نسخهٔ جدید را روی سرور باز کنید. پوشهٔ `gateway\dist` آن از پیش ساخته شده است.
- راه «ب»: در مخزن `C:\BARANG_ALL` دستور `git pull origin main` را اجرا کنید و مطمئن شوید `03_MOB_APP\gateway\src\server.ts` عبارت نشانهٔ بالا را دارد.

**۲) جای‌گذاری در نصب فعلی** (سرویس `BarangMobileGateway` با همان ساختاری که قبلاً ساخته‌اید: `deploy\gateway-src` و Node پرتابل در `deploy\gateway-run\node`):

- راه «الف»: فقط محتوای پوشهٔ `dist` کیت را جای محتوای پوشهٔ `dist` نصب فعلی بگذارید (`server.js` و بقیهٔ فایل‌ها). فایل `run-service.js` اگر در نصب فعلی دارید دست نزنید.
- راه «ب»: پوشه‌های `src` و `test` را به `deploy\gateway-src` کپی کنید (جایگزینی کامل) و با Node پرتابل build کنید (`tsc`؛ `typescript` از devDependencyها لازم است).

**۳) تست‌ها (توصیه‌شده):** در پوشهٔ گیت‌وی (جایی که `test` هست):

```powershell
<node.exe پرتابل> --test test\server.test.mjs        # انتظار: 9 pass, 0 fail
```

**۴) راه‌اندازی مجدد سرویس:** `Restart-Service BarangMobileGateway` و چند ثانیه صبر.

**۵) تأیید — هر چهار مورد، هم از روی سرور و هم با آدرس عمومی:**

```powershell
# روی سرور (پورت 8090) و از اینترنت (https://erp-barang.ir)
curl.exe -s -o NUL -w "%{http_code}\n" -H "X-Company-ID: 42f0e459-6095-45bb-aa13-f38126d91d9c" https://erp-barang.ir/api/v1/public/site/settings
#   انتظار: 200      (این همان چیزی است که اپ می‌فرستد؛ تا قبل از اصلاح ۴۰۱ بود)
curl.exe -s -o NUL -w "%{http_code}\n" https://erp-barang.ir/api/v1/public/site/settings
#   انتظار: 200
curl.exe -s -o NUL -w "%{http_code}\n" https://erp-barang.ir/api/v1/auth/me
#   انتظار: 401      (بدون توکن باید ۴۰۱ بماند)
curl.exe -s -H "X-Company-ID: 42f0e459-6095-45bb-aa13-f38126d91d9c" "https://erp-barang.ir/api/v1/public/catalog?pageSize=1&culture=fa" |
  Select-String -Pattern 'https?://[^"]+/barang-public[^"]+' -AllMatches | ForEach-Object { $_.Matches.Value } | Select-Object -Unique -First 1
#   یک آدرس تصویر می‌دهد؛ همان آدرس را با curl.exe بگیرید: انتظار 200 و image/*
```

اگر کیت روی سرور هست، به جای پنج دستور بالا می‌توانید اجرا کنید: `powershell -ExecutionPolicy Bypass -File .\check-public-api.ps1` (در پوشهٔ `deploy` کیت)؛ انتظار: `RESULT: the app can work through https://erp-barang.ir.`

**۶) پیشنهاد (امنیت):** در پیکربندی سرویس (فایل xml مربوط به WinSW) متغیر محیطی `HOST` را با مقدار `127.0.0.1` اضافه کنید و سرویس را دوباره راه‌اندازی کنید، تا گیت‌وی فقط روی loopback گوش دهد. بعد از آن قانون Allow برنامه‌ایِ ویندوز برای Node بی‌اثر می‌شود و قانون Block 8090 می‌تواند بماند. پس از تغییر، پنج مورد گام ۵ را دوباره بگیرید (nginx باید همچنان به 8090 برسد).

## قواعد

- به nginx، Core، Backoffice، B2C، دیتابیس و MinIO دست نزنید؛ فقط `dist` (یا سورس و build) گیت‌وی و سرویس خودش عوض می‌شود.
- اگر هیچ‌کدام از دو راه ممکن نبود (مثلاً build شکست خورد و کیت هم نیست)، وضعیت را گزارش بدهید و چیزی را دستی «اصلاح» نکنید.

## گزارش

کدام راه (الف/ب)، خروجی تست‌های گام ۳ و پنج بررسی گام ۵ (روی سرور و از اینترنت)، وضعیت سرویس (`Get-Service BarangMobileGateway`)، و آیا `HOST` اعمال شد.
