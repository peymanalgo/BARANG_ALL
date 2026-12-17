# اتصال اپلیکیشن موبایل پی‌رنگ به سرور (erp-barang.ir / 94.184.41.49)

> این سند برای **نصب اولیه** روی یک سرور تازه است. اگر گیت‌وی از قبل روی سرور نصب شده و فقط باید به‌روز شود، به‌جای این سند از `deploy/VPS-UPDATE-GATEWAY-FA.md` استفاده کنید.

شما روی یک **VPS ویندوزی** (Windows Server) کار می‌کنید که روی آن سایت ERP «پی‌رنگ» (BARANG) با Core API بالاست. هدف این است که **اپلیکیشن اندروید/آی‌اواس پی‌رنگ از اینترنت بتواند به Core API برسد.** امروز نمی‌رسد، چون nginx سرور مسیر `/api/` را به هیچ جایی نمی‌فرستد.

هر مرحله را به ترتیب انجام بدهید، در پایان هر مرحله نتیجهٔ بررسی همان مرحله را ذکر کنید، و اگر به موردی رسیدید که با واقعیت سرور نمی‌خواند، مطابق «قواعد» عمل کنید (توقف و گزارش، نه تغییرات خارج از حدود این کار).

---

## ۰) آنچه از بیرون اندازه‌گیری شده (2026-12-17)

- `https://erp-barang.ir` و `https://www.erp-barang.ir` و `https://94.184.41.49` هر سه صفحهٔ ورود ERP را نشان می‌دهند (گواهی TLS فقط برای دو نام دامنه معتبر است؛ برای IP معتبر نیست، پس گوشی نمی‌تواند به `https://94.184.41.49` وصل شود).
- درخواست `https://erp-barang.ir/api/v1/public/site/settings` → **404 با صفحهٔ HTML از nginx** (`Server: nginx/1.27.4`). یعنی nginx این مسیر را به Core نمی‌فرستد. روی `www` و روی IP هم همین است.
- پورت ۸۰ همه‌چیز را با ۳۰۱ به https می‌فرستد.
- پورت‌های باز از اینترنت: 80، 443، 3389 (RDP)، 5986 (WinRM). دامنهٔ `erp-barang.ir` به `94.184.41.49` resolve می‌شود.
- طبق سند استقرار، Core API روی همین سرور در `http://127.0.0.1:8080` (کانتینر Docker) و MinIO در `127.0.0.1:9000` است. **این را در گام ۰ خودتان تأیید کنید.**

## ۱) هدف (تعریف «انجام شد»)

از اینترنت، با هر ابزاری، این چهار مورد برقرار باشد:

| درخواست | نتیجهٔ درست |
|---|---|
| `GET https://erp-barang.ir/api/v1/public/site/settings` با هدر `X-Company-ID: 42f0e459-6095-45bb-aa13-f38126d91d9c` | HTTP 200 و بدنهٔ JSON |
| `GET https://erp-barang.ir/api/v1/auth/me` (بدون توکن) | HTTP 401 |
| یک تصویر از پاسخ کاتالوگ که از طریق `https://erp-barang.ir/media-proxy?u=…` خوانده می‌شود | HTTP 200 با `Content-Type: image/*` |
| `https://erp-barang.ir/` (صفحهٔ ERP) | مثل قبل (redirect به `/login`) |

و در پایان اسکریپت `check-public-api.ps1` (داخل کیت) بنویسد: `RESULT: the app can work through https://erp-barang.ir.`

**مسیر درخواست در پایان کار:** گوشی → nginx (443) → «موبایل گیت‌وی» روی `127.0.0.1:8090` (جدید) → Core API روی `127.0.0.1:8080`.

> چرا گیت‌وی و نه proxy مستقیم nginx → Core؟ چون Core آدرس تصاویر را به شکل `http://127.0.0.1:9000/barang-public/…` برمی‌گرداند که از گوشی قابل خواندن نیست. گیت‌وی همین آدرس‌ها را به `/media-proxy` روی همان دامنه بازنویسی می‌کند و خودش فایل را از MinIO می‌گیرد. nginx را **نباید** `/api/` را مستقیم به 8080 بفرستد.

## ۲) فایل‌ها

فایل `barang-mobile-server-kit.zip` روی این سرور هست (روی دسکتاپ کاربری که با آن وارد شدید، یا مسیری که صاحب پروژه گفته). داخلش:

```
barang-mobile-server-kit\
  VPS-PROMPT-FA.md            همین متن
  KIT.txt                     نسخه و راهنمای کوتاه
  node\node.exe               Node.js قابل حمل — نیازی به نصب Node نیست
  gateway\                    گیت‌وی، از پیش ساخته‌شده، با وابستگی‌ها
  deploy\
    install-gateway-service.ps1     گیت‌وی را به صورت تسکی استارتاپ ویندوز نصب می‌کند (روی 127.0.0.1:8090)
    check-public-api.ps1            بررسی دسترسی از اینترنت
    nginx-gateway.snippet.conf      دو location که باید به nginx اضافه شود
    nginx-ip-http.snippet.conf      همان دو location برای بلوک پورت ۸۰ (اختیاری)
    docker-compose*.yml, .env.example   راه دوم (Docker) برای اجرای گیت‌وی
```

اگر zip روی سرور نبود، از GitHub بگیرید (ریپازیتوری عمومی است):

```powershell
git clone --depth 1 --filter=blob:none --sparse https://github.com/peymanalgo/BARANG_ALL.git C:\BARANG\src
git -C C:\BARANG\src sparse-checkout set 03_MOB_APP
# معادل پوشهٔ kit: C:\BARANG\src\03_MOB_APP    (اینجا node\node.exe نیست؛ Node.js 20+ و npm لازم است)
```

باز کردن کیت (PowerShell با دسترسی Administrator):

```powershell
$zip = "$env:USERPROFILE\Desktop\barang-mobile-server-kit.zip"      # مسیر واقعی را جایگزین کنید
# اگر نمی‌دانید کجاست:  Get-ChildItem C:\Users -Filter barang-mobile-server-kit.zip -Recurse -ErrorAction SilentlyContinue | Select-Object -First 3 FullName
New-Item -ItemType Directory -Force C:\BARANG | Out-Null
Expand-Archive -LiteralPath $zip -DestinationPath C:\BARANG -Force
#   (اگر Expand-Archive نبود:  C:\Windows\System32\tar.exe -xf $zip -C C:\BARANG   — با مسیر کامل؛ «tar» بدون مسیر در برخی محیط‌ها tar دیگری است)
Test-Path C:\BARANG\barang-mobile-server-kit\deploy\install-gateway-service.ps1     # باید True باشد
Set-Location C:\BARANG\barang-mobile-server-kit
```

از اینجا `<kit>` یعنی `C:\BARANG\barang-mobile-server-kit`.

## ۳) گام ۰ — شناخت سرور (فقط خواندنی؛ خروجی‌ها را در گزارش بیاورید)

```powershell
# Core API
curl.exe -s -m 5 http://127.0.0.1:8080/health
#   انتظار: Healthy     (خالی/خطا یعنی Core جای دیگری است -> جدول تصمیم)
curl.exe -s -m 10 "http://127.0.0.1:8080/api/v1/public/site/settings"
#   انتظار: JSON (با siteNameFa)     404 خالی از Kestrel یعنی Core سرور قدیمی‌تر از اپ است -> بخش ۹
#   (بدون هدر X-Company-ID بگیرید: Core در Production درخواست بی‌توکن با آن هدر را با 401 رد می‌کند؛ این طبیعی است)
curl.exe -s -m 15 "http://127.0.0.1:8080/api/v1/public/catalog?pageSize=1&culture=fa" |
  Select-String -Pattern 'https?://[^"]+/barang-public' -AllMatches | ForEach-Object { $_.Matches.Value } | Select-Object -Unique -First 3
#   میزبانِ آدرس تصاویری که Core برمی‌گرداند را یادداشت کنید (معمولاً 127.0.0.1:9000 یا localhost:9000)

# Docker
docker version --format "{{.Server.Version}}"
docker compose version
docker ps --format "{{.Names}} | {{.Image}} | {{.Ports}}"
docker network ls --format "{{.Name}}"

# nginx و پورت‌ها
Get-NetTCPConnection -State Listen -LocalPort 80,443,8090,8088 -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,OwningProcess
Get-Process nginx -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path
Get-CimInstance Win32_Service | Where-Object { $_.Name -match "nginx" -or $_.PathName -match "nginx" } | Select-Object Name,State,StartMode,PathName
```

فایل کانفیگ nginx را پیدا کنید و بلوک‌های `server` آن را بخوانید (در پوشهٔ nginx، معمولاً `conf\nginx.conf` یا `conf\*.conf`):

```powershell
Select-String -Path C:\nginx\conf\*.conf,C:\nginx\conf\*\*.conf -Pattern "listen|server_name|location|proxy_pass|return 301" | Select-Object Path,LineNumber,Line
```

**جدول تصمیم:**

| یافته | تصمیم |
|---|---|
| `127.0.0.1:8080/health` = Healthy | همان آدرس پیش‌فرض درست است. |
| Core جای دیگری است (مثلاً فقط داخل شبکهٔ Docker با نام سرویس `api`) | پورت منتشرشده را پیدا کنید و در همهٔ دستورها با `-CoreApiUrl` (راه B) یا `LOCAL_CORE_API_URL` در `.env` (راه A) بدهید. اگر `docker network ls` شبکهٔ `barang-core_default` را دارد و Core روی میزبان در دسترس نیست، در راه A به جای `docker-compose.host.yml` از `docker-compose.vps.yml` استفاده کنید. |
| Docker در دسترس نیست یا کار نمی‌کند | راه B (بدون Docker). |
| Docker در دسترس است (`docker version` و `docker compose version` جواب می‌دهند) | راه B یا A. راه B پیشنهاد می‌شود (بدون build و بدون نیاز به دسترسی به registry/npm؛ روی همین زنجیره کامل تمرین شده). راه A اگر می‌خواهید گیت‌وی هم داخل Docker باشد؛ اگر build ایمیج شکست خورد، بروید سراغ راه B. |
| پورت `8090` روی 127.0.0.1 اشغال است | پورت آزادی مثل `8091` انتخاب کنید و در همهٔ جاها (اسکریپت/کامپوز/snippet) همان را به کار ببرید. |
| میزبان آدرس تصاویر در پاسخ Core چیزی غیر از `127.0.0.1` / `localhost` است (مثلاً `94.184.41.49:9000` یا یک دامنه) | آن میزبان را در `-MediaRewriteHosts` (راه B) یا `MEDIA_REWRITE_HOSTS` در `.env` (راه A) بگذارید. |

**قبل از هر تغییر در nginx** از پوشهٔ کانفیگ آن یک کپی بگیرید (مثلاً `conf.backup-2026-12-17`) و مسیرش را در گزارش بنویسید.

## ۴) گام ۱ — اجرای گیت‌وی روی `127.0.0.1:8090`

### راه B — بدون Docker، تسکی استارتاپ (پیشنهادی)

PowerShell **با دسترسی Administrator**:

```powershell
Set-Location <kit>\deploy
powershell -ExecutionPolicy Bypass -File .\install-gateway-service.ps1 -SkipBuild
```

پارامترها فقط وقتی لازم‌اند که جدول تصمیم گفته باشد:
`-CoreApiUrl http://127.0.0.1:8080`، `-PublicUrl https://erp-barang.ir`، `-Port 8090`، `-MediaSourceUrl http://127.0.0.1:9000` (فقط وقتی آدرس تصاویر از این سرور همان‌طور که نوشته شده قابل خواندن نیست)، `-MediaRewriteHosts <میزبان>`.

این اسکریپت یک Scheduled Task به نام `BARANG Mobile Gateway` می‌سازد که با SYSTEM در هر بوت اجرا می‌شود و گیت‌وی را زیر نظر دارد: اگر فرایند گیت‌وی تمام شود، چند ثانیه بعد دوباره راه‌اندازی می‌شود. گیت‌وی فقط روی `127.0.0.1` گوش می‌دهد. خروجی گیت‌وی در `<kit>\gateway\gateway-service.log` است. (تسک و لاگش فقط با PowerShell دسترسی Administrator دیده می‌شوند.)

### راه A — Docker (جایگزین؛ وقتی می‌خواهید گیت‌وی هم داخل Docker باشد)

```powershell
Set-Location <kit>\deploy
Copy-Item .env.example .env
notepad .env        # این خط را برابر کنید:  PUBLIC_GATEWAY_BASE_URL=https://erp-barang.ir
                    # (و در صورت نیاز:  MEDIA_REWRITE_HOSTS=<میزبان آدرس تصاویر>  یا  LOCAL_CORE_API_URL=http://host.docker.internal:<پورت Core>)
docker compose -f docker-compose.yml -f docker-compose.host.yml up -d --build
curl.exe -s http://127.0.0.1:8090/health
#   انتظار: JSON با "activeSource":"local-core"
```

(اگر Core فقط داخل شبکهٔ Docker است، به جای `docker-compose.host.yml` از `docker-compose.vps.yml` استفاده کنید.)

### بررسی گام ۱ (هر دو راه)

```powershell
curl.exe -s -o NUL -w "%{http_code} %{content_type}\n" -H "X-Company-ID: 42f0e459-6095-45bb-aa13-f38126d91d9c" http://127.0.0.1:8090/api/v1/public/site/settings
#   انتظار: 200 application/json
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8090/api/v1/auth/me
#   انتظار: 401
```

اگر `install-gateway-service.ps1` در پایان دربارهٔ تصاویر WARNING داد، با توجه به جدول تصمیم `-MediaRewriteHosts` / `-MediaSourceUrl` را بدهید و دوباره اجرا کنید (اجرای دوباره جایگزین تسکی قبلی می‌شود).

مدیریت (راه B، با PowerShell دسترسی Administrator): `Stop-ScheduledTask -TaskName "BARANG Mobile Gateway"` (کل گیت‌وی را متوقف می‌کند)، `Start-ScheduledTask -TaskName "BARANG Mobile Gateway"`، `(Get-ScheduledTask -TaskName "BARANG Mobile Gateway").State` (انتظار: Running)، حذف: `Unregister-ScheduledTask -TaskName "BARANG Mobile Gateway" -Confirm:$false`.
مدیریت (راه A): `docker compose -f docker-compose.yml -f docker-compose.host.yml logs --tail 50 gateway` و `… down`.

## ۵) گام ۲ — nginx

این دو location را **داخل بلوک `server { … }` موجودِ HTTPS** (همان که `listen 443` و `server_name … erp-barang.ir …` دارد) اضافه کنید؛ هیچ‌چیز دیگری در آن بلوک تغییر نکند. اگر دامنه و `www` و IP در بلوک‌های جدا هستند، به هر بلوکی که برای erp-barang.ir جواب می‌دهد اضافه کنید. متن داخل `<kit>\deploy\nginx-gateway.snippet.conf` هست:

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8090;
    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-Host  $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_read_timeout 60s;
    client_max_body_size 25m;
}

location = /media-proxy {
    proxy_pass http://127.0.0.1:8090;
    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_read_timeout 60s;
}
```

**اختیاری ولی توصیه‌شده — بلوک پورت ۸۰:** همان دو location را به بلوک `listen 80` هم اضافه کنید، به شرطی که redirect در آن به شکل `location / { return 301 https://$host$request_uri; }` باشد (اگر `return 301` بیرون از هر location و در سطح server نوشته شده، اول اجرا می‌شود و این دو مسیر را هم redirect می‌کند؛ باید داخل `location /` برود). نتیجه: `http://94.184.41.49/api/...` هم جواب می‌دهد — مسیر آخرِ اپ برای وقتی دامنه یا گواهی در دسترس نیست (ترافیک این مسیر رمز نیست؛ فقط آخرین گزینهٔ اپ است). متن کامل در `nginx-ip-http.snippet.conf`.

تست و reload (در پوشهٔ nginx؛ اگر nginx داخل Docker است: `docker exec <نام> nginx -t` و `docker exec <نام> nginx -s reload`):

```powershell
cd C:\nginx           # پوشهٔ واقعی nginx
.\nginx.exe -t        # باید بنویسد: syntax is ok / test is successful
.\nginx.exe -s reload
```

اگر `-t` خطا داد، کانفیگ را از backup برگردانید و گزارش بدهید؛ reload نکنید.

برگرداندن (rollback) در صورت هر مشکل: فایل‌های backup را به جای کانفیگ برگردانید و `nginx -s reload`.

## ۶) گام ۳ — تأیید

روی سرور:

```powershell
Set-Location <kit>\deploy
powershell -ExecutionPolicy Bypass -File .\check-public-api.ps1
```

خروجی درست: `[PASS] API over https on the domain`، `[PASS] Sign-in endpoints reach Core`، `[PASS] Images through the gateway` و `RESULT: the app can work through https://erp-barang.ir.` (خط‌های `[INFO]` مربوط به IP اختیاری‌اند.) اسکریپت برای هر خطا دلیل و راه بعدی را می‌نویسد.

همچنین: `curl.exe -s -o NUL -w "%{http_code} %{redirect_url}\n" https://erp-barang.ir/` باید مثل قبل به `/login` redirect کند (۳۰۱/۳۰۲)، و `https://erp-barang.ir/login` صفحهٔ ورود ERP را بدهد (۲۰۰).

## ۷) گام ۴ — اختیاری: گواهی شامل IP

فقط بعد از موفقیت گام‌های قبل. اگر روی این سرور ACME clientی هست که گواهی برای IP هم صادر و **به طور خودکار تمدید** می‌کند (گواهی‌های IP کوتاه‌عمرند)، آن را برای `94.184.41.49` هم فعال کنید تا `https://94.184.41.49/api/...` هم کار کند؛ اپ بدون بیلد جدید از آن استفاده می‌کند (`check-public-api.ps1` خط `API by the static IP over HTTPS` را PASS نشان می‌دهد). اگر چنین ابزاری مطمئن روی سرور نیست، **این گام را رها کنید** — اپ بدون آن هم از طریق دامنه کار می‌کند.

## ۸) قواعد

- پورت جدیدی در فایروال باز نکنید. گیت‌وی فقط روی `127.0.0.1:8090` گوش می‌دهد و فقط nginx به آن دسترسی دارد؛ آن را به `0.0.0.0` یا IP عمومی نبندید و پورت 8090 را در Docker به جز `127.0.0.1` منتشر نکنید.
- به سرویس‌های Core، Backoffice، B2C، دیتابیس، MinIO و داده‌ها دست نزنید (فقط خواندن برای شناخت).
- کد اپ موبایل را تغییر ندهید؛ نسخهٔ APK 1.0.1 آماده است و بعد از این کارها بدون تغییر کار می‌کند.
- TLS verification را خاموش نکنید؛ گواهی موجود را جایگزین یا حذف نکنید.
- اگر واقعیت سرور با بخش ۰ تفاوت اساسی دارد (مثلاً nginx جلوی سایت نیست، یا Core در 8080 نیست و پورتش هم پیدا نمی‌شود، یا ویندوز قدیمی است و `node.exe` کیت اجرا نمی‌شود و نصب Node 20+ هم ممکن نیست) و راه‌حل خارج از محدودهٔ این دستور است: **توقف کنید و گزارش بدهید**، چیز دیگری را «اصلاح» نکنید.
- هر تغییر را اول با `nginx -t` تست کنید؛ backup کانفیگ nginx را نگه دارید.

## ۹) گزارش پایان کار

۱. خروجی‌های گام ۰ (Core، Docker، nginx، پورت‌ها، میزبان آدرس تصاویر).
۲. کدام راه اجرا شد (A یا B) و با چه پارامترهایی؛ وضعیت تسک/کانتینر.
۳. دقیقاً چه چیزی به nginx اضافه شد (مسیر فایل، بلوک‌ها، و اگر بلوک پورت ۸۰ هم تغییر کرد، شکل نهایی آن) و مسیر backup.
۴. خروجی کامل `check-public-api.ps1`.
۵. اگر Core روی این سرور برای مسیرهای اپ ۴۰۴ خالی می‌دهد (از Kestrel، نه nginx)، یعنی Core پروداکشن قدیمی‌تر از اپ است: فقط گزارش بدهید «Core باید از ریپازیتوری به‌روز شود» — آن را خودتان تغییر ندهید.
۶. کارهای انجام‌نشده یا اختیاری (گام ۴).

---

### پیوست — نکته‌ها برای عیب‌یابی

- **۴۰۴ صفحهٔ HTML از nginx** = location اضافه نشده یا reload نشده. **۴۰۴ خالی از Kestrel** = درخواست به Core رسیده ولی این مسیر را ندارد (Core قدیمی). **۴۰۱ با `security.authentication.required` روی مسیر عمومی** = درخواست بی‌توکن با هدر `X-Company-ID` به Core رسیده (گیت‌وی قدیمی؛ اصلاحش در `VPS-UPDATE-GATEWAY-FA.md`). **۵۰۲ صفحهٔ HTML** = nginx به 8090 می‌فرستد ولی گیت‌وی بالا نیست (تسک/کانتینر) یا پورت `proxy_pass` فرق دارد. **۵۰۲ JSON با `gateway.upstream_unreachable`** = گیت‌وی بالا است ولی به Core نمی‌رسد (`-CoreApiUrl`/`LOCAL_CORE_API_URL`).
- **۴۲۹** = محدودیت نرخ Core (`RateLimits:*PerMinute` در محیط Core؛ بین همهٔ کاربران مشترک است). اگر دیدید، فقط گزارش بدهید.
- مسیرهایی که اپ (بدون لاگین) صدا می‌زند و باید روی Core موجود باشند: `/api/v1/public/site/settings`، `/api/v1/public/site/menu`، `/api/v1/public/site/footer`، `/api/v1/public/site/blog`، `/api/v1/public/catalog`، `/api/v1/public/catalog/categories`، `/api/v1/public/wizard/config`، `/api/v1/public/features/store`؛ با لاگین: `/api/v1/auth/*`، `/api/v1/client/*`، `/api/v1/notifications/*`.
- تصاویر: اگر در پاسخ کاتالوگ آدرس تصویر `/media-proxy?u=` نبود و به جای آن `http://127.0.0.1:9000/...` یا آدرس میزبان دیگری بود، یعنی بازنویسی انجام نشده: `-MediaRewriteHosts` (راه B) یا `MEDIA_REWRITE_HOSTS` در `.env` (راه A) را با میزبان همان آدرس تنظیم کنید و گیت‌وی را دوباره نصب/راه‌اندازی کنید.
