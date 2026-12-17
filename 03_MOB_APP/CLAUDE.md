# دانش مرجع سامانه برنگ (Core API، ERP و B2C پی‌رنگ) برای توسعهٔ اپلیکیشن موبایل

این فایل به‌طور خودکار در سشن‌های جدید مسیر `D:\00_BARANG\03_MOB_APP` بارگذاری می‌شود تا تمام دانش فنی، APIها و قواعد ثابت سامانهٔ برنگ از ابتدا در دسترس باشد.

## ۱. محیط لوکال و سرویس‌ها
- **مخزن واحد**: `D:\00_BARANG` (`peymanalgo/BARANG_ALL`، شاخهٔ `main`)
  - `01_CORE`: Core API (`http://localhost:8080`, Health: `/health`) و ERP Backoffice (`http://localhost:5100`)
  - `02_WebAPP_B2C`: فروشگاه وب B2C پی‌رنگ (`http://localhost:5170`)
  - `03_MOB_APP`: اپلیکیشن موبایل پی‌رنگ (همین پروژه)
- **راه‌اندازی سرویس‌ها**: `D:\00_BARANG\01_CORE\dev-run.ps1` (اجرای مخفی با WMI+wscript؛ نیازمند Docker Desktop با کانتینرهای `barang-core-postgres-1`, `barang-core-redis-1`, `barang-core-minio-1`).
- **شرکت فعال پیش‌فرض (`X-Company-ID`)**: `42f0e459-6095-45bb-aa13-f38126d91d9c` (برنگ ایران)
- **حساب‌های تست**:
  - مشتری B2C/موبایل: شماره `09120000001` | کد OTP تست: `1111` (ورود دوروشه: OTP و رمز عبور)
  - ادمین ERP: `admin` / `BarangDev@2026`

## ۲. قواعد ثابت و غیرقابل‌تخطی کاربر
1. **پشتیبانی کامل ۹ زبان (`fa`, `en`, `ar`, `es`, `de`, `nl`, `it`, `fr`, `pt`)**:
   - الگوی «زبان پیش‌فرض + ترجمهٔ ماشینی» (`jsonb` + `TranslationWorker`) — هرگز فیلد ثابت چندزبانه نسازید.
   - جهت خودکار: `fa`/`ar` → `RTL`، هفت زبان دیگر → `LTR`.
   - **نام برند «پی‌رنگ»** و **نام فونت‌ها** اسم خاص‌اند و هرگز ترجمه نشوند. (تفاوت برند «پی‌رنگ» با شخصیت دستیار هوشمند «پی‌رنگ خان»).
2. **هیچ پیام خطای مبهمی مجاز نیست**: هر خطای API بر اساس problem code به پیام دقیق و شفاف به زبان کاربر نگاشت شود (مثل `customer.duplicate_identifier`، `security.login.invalid_credentials`، `wallet.insufficient_balance`).
3. **قواعد ثابت فروشگاه و استودیو طراحی**:
   - جستجوی مفهومی یکپارچه (بدون آیکون جستجوی جداگانه).
   - استودیو طراحی v3.1: کادر سفید ثابت + تصویر تیشرت مقیاس‌شونده بدون کادر دوتایی؛ طرح همیشه در مرکز ناحیهٔ چاپ (`kx/ky`)؛ تایپوگرافی فقط در **۳ موقعیت مجاز** (بالای طرح، روی طرح، پایین طرح) با فاصلهٔ ۲ سانتی‌متری متناسب با `A3/A4/A5` و بدون درگ آزاد؛ سلکتور **۴۰ فونت واقعی** (۲۰ فارسی + ۲۰ انگلیسی)؛ پنل محصول مینیمال (نوار سایز + تعداد قابل تایپ)؛ چاپ جلو و پشت مستقل.
4. **تقویم**: جلالی در فارسی، میلادی در سایر زبان‌ها.

## ۳. APIهای کلیدی Core API (`http://localhost:8080`)
- **احراز هویت**: ورود دوروشه OTP (`09120000001`/`1111`) و رمز عبور (`POST /api/v1/auth/login`)؛ پروفایل `GET /api/v1/client/customers/by-code/{code}`.
- **فیچرها و CMS**: `GET /api/v1/public/features/store` (برای خاموش/روشن کردن `ai.design`, `referral`, `blog`, `concept.search`, `wizard.upload`, `wizard.text`, `wizard.gift`, `favorites`, `custom.designs`, `notifications`, `feedback`).
- **کاتالوگ و بانک طرح (۲۲٬۱۰۰ طرح در MinIO)**:
  - `GET /api/v1/public/catalog?page=1&pageSize=12&categoryCode=...&culture=fa`
  - `GET /api/v1/public/catalog/categories?culture=fa` (۸۲۵ دسته، ۱۲ برچسب)
  - `GET /api/v1/public/catalog/concept-search?query=...&culture=fa`
  - علاقه‌مندی‌ها: `GET/PUT/DELETE /api/v1/client/customers/{customerId}/favorites/{artworkId}`
- **ویزارد سفارش، ممیزی طرح و AI**:
  - `GET /api/v1/public/wizard/config` (محصول `PIRANG-TEE-STD` با واریانت‌های `S..XXL`، سایز چاپ `A3/A4/A5`، بسته‌بندی `DEFAULT/GIFT`، رنگ `BLACK/WHITE`)
  - `POST /api/v1/public/wizard/quote` (محاسبهٔ زندهٔ قیمت: خام + چاپ + بسته‌بندی + ارسال)
  - `POST /api/v1/public/design-audit/evaluate` (ممیزی ۹زبانهٔ DPI/حاشیه/کنتراست — در چک‌اوت اجباری است)
  - `POST /api/v1/client/ai/design` (تولید طرح با AI، سهمیه ۵ پرامپت در ۲۴ ساعت)
- **سبد خرید، پرداخت، کیف پول و دعوت از دوستان**:
  - سبد خرید = درفت‌های سفارش (`POST /api/v1/client/orders/drafts`)
  - پرداخت تکی: `POST /api/v1/client/orders/{id}/checkout-wallet` و `checkout-gateway-mock`
  - **پرداخت یکجای اتمیک (PayAll)**: `POST /api/v1/client/customers/{customerId}/orders/pay-all`
  - کیف پول: `GET /api/v1/client/orders/{id}/wallet-payment`، شارژ `POST /api/v1/client/customers/{customerId}/wallet/topups`
  - دعوت از دوستان: `GET /api/v1/client/customers/{customerId}/referral` و `POST .../referrals/attach` (پاداش ۲۰۰٬۰۰۰ تومان پس از اولین خرید)
  - فاکتور رسمی: `GET /api/v1/client/customers/{customerId}/orders/{orderId}/invoice`
- **گردش کار سفارش**: ۱۱ مرحله (`ADMIN → FINANCE → PRODUCTION → DESIGN → WAREHOUSE → PRINT → PRESS → IRON → QC → PACKAGING → SHIPPING`) با رهگیری زنده، کاسکید کامل لغو و مرجوعی.
