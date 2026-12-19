# اپلیکیشن موبایل پی‌رنگ (اندروید + iOS + وب)

همان فروشگاه و حساب کاربری و ویزارد سفارشِ سایت B2C (`02_WebAPP_B2C/BARANG.B2C.Web`)، این بار به‌صورت یک اپ:
React Native + Expo (SDK 58)؛ یک کدبیس برای اندروید، iOS و نسخهٔ وب (PWA). اپ هیچ‌وقت مستقیم به PostgreSQL وصل
نمی‌شود؛ همه‌چیز از طریق Core API می‌گذرد، همان‌طور که CLAUDE.md الزام کرده است.

```
03_MOB_APP/
├─ mobile/      اپ (Expo Router)؛ app/ مسیرها، src/ کامپوننت‌ها و منطق
├─ gateway/     Mobile BFF (Node/Express): /api/* به Core، /media-proxy، /healthz
├─ deploy/      Dockerfile‌ها، compose، تنظیمات nginx
└─ tools/       بررسی‌های خودکار، استخراج ترجمه‌ها، فونت‌ها؛ بیلد APK و شبیه‌ساز (tools/android)
```

## فناوری

| موضوع | انتخاب |
|---|---|
| رابط کاربری | React Native 0.8x + Expo SDK 58، expo-router، TypeScript strict |
| اندروید / iOS | بیلد APK روی همین ماشین (`tools/build-android.mjs`) یا بیلد ابری EAS (`mobile/eas.json`: development / preview / production) |
| وب | `expo export` استاتیک + nginx (امکان نصب به‌عنوان PWA، پوستهٔ آفلاین با Service Worker) |
| زبان‌ها | ۹ زبان `fa en ar es de nl it fr pt`؛ `fa` و `ar` راست‌به‌چپ؛ تاریخ `fa` شمسی |
| ارتباط با سرور | در بیلد پروداکشن به‌ترتیب: `https://94.184.41.49`، `https://erp-barang.ir`، `http://94.184.41.49` (بخش «بیلد APK») |

### چگونه به Core وصل می‌شود

- **وب**: هم‌مبدأ با صفحه (`/api/...`) که nginx به کانتینر `gateway` می‌دهد.
- **اندروید/iOS**: مستقیم به `EXPO_PUBLIC_GATEWAY_URL` (در `eas.json`: `https://erp-barang.ir`؛ در بیلد محلی: `--gateway`)،
  و اگر جواب نگیرد روی `--primary` و بعد `--fallback-ip` (بخش «بیلد APK»).
- **گیت‌وی**: در حالت `auto` اول دامنهٔ VPS را می‌آزماید، بعد IP ثابت (با SNI دامنه)، بعد Core API محلی.
- **داخل اپ** (`src/api/http.ts`): اگر پاسخی نرسد، همان درخواست روی آدرس دوم تکرار می‌شود — فقط برای `GET` یا
  درخواست‌هایی که `Idempotency-Key` دارند؛ پس چیزی دو بار ثبت نمی‌شود.

## اجرا روی این ماشین (توسعه)

پیش‌نیاز: Docker Desktop، و Core API در حال اجرا (`01_CORE/dev-run.ps1`، پورت 8080 روی loopback).

```bash
cd D:/00_BARANG/03_MOB_APP/deploy
cp .env.example .env            # مقادیر پیش‌فرض برای همین ماشین درست است
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

باز کنید: <http://127.0.0.1:8088> — مشتری آزمایشی `09120000001`، کد ورود `1111`.

Docker Desktop در این ماشین `host.docker.internal` را به سرویس‌های همین ویندوز می‌رساند، پس گیت‌وی مستقیم
به `http://host.docker.internal:8080` می‌رود. اگر جایی این کار نکرد، `node tools/dev-core-bridge.mjs` را اجرا
کنید و `LOCAL_CORE_API_URL` را در `.env` روی آدرس چاپ‌شده بگذارید.

نکتهٔ Git Bash: برای build با مقدار `/mobile`، متغیرها را با `MSYS_NO_PATHCONV=1` بدهید وگرنه `/mobile` به
`C:/Program Files/Git/mobile` تبدیل می‌شود.

## بررسی‌های خودکار

```bash
cd 03_MOB_APP
cd mobile && npx tsc --noEmit && cd ..          # تایپ‌ها
cd gateway && npm test && cd ..                # گیت‌وی: بازنویسی آدرس تصاویر، media-proxy، هدرها (۷ تست)
node tools/check-i18n-keys.mjs                 # همهٔ متن‌ها در ۹ زبان (خروجی ۱ = کمبود دارد)
node tools/check-raw-text.mjs                   # متنِ بدون ترجمه داخل کد
node tools/test-utils.mjs                      # توابع کمکی (تاریخ، پول، …)
node tools/e2e-api.mjs                         # سناریوی API از بیرون، به ترتیب صفحه‌ها (پیش‌فرض: پشت Docker)
node tools/e2e-api.mjs --full                  # + سفارش‌های واقعی و بازخورد (داده باقی می‌گذارد)
node tools/e2e-api.mjs --keep-draft             # یک پیش‌نویس در سبد می‌گذارد تا در اپ ببینید
powershell -File deploy/check-public-api.ps1    # آیا اپ از اینترنت به سرور می‌رسد (پروداکشن؛ خروجی ۱ = نه)
```

`--base http://localhost:8080` یعنی مستقیم روی Core، `--base https://erp-barang.ir` یعنی روی VPS.

## انتقال به VPS

```bash
# روی VPS، جایی که Core با 01_CORE/compose.yaml بالا است (پروژهٔ docker با نام barang-core)
cd 03_MOB_APP/deploy
cp .env.example .env
#   PUBLIC_GATEWAY_BASE_URL=https://erp-barang.ir
docker compose -f docker-compose.yml -f docker-compose.vps.yml up -d --build
curl http://127.0.0.1:8090/health             # {"status":"healthy",...}
```

در این حالت فقط گیت‌وی بالا می‌آید (اپ اندروید/iOS چیز دیگری نمی‌خواهد) و روی `127.0.0.1:8090` می‌نشیند. گیت‌وی مستقیم با
کانتینر Core (`http://api:8080`) و MinIO (`http://minio:9000`) حرف می‌زند و آدرس تصاویر را به `/media-proxy` بازنویسی
می‌کند. نسخهٔ وب اپ اختیاری است: `up -d --build --profile web` (روی `127.0.0.1:8088`).

بعد دو `location` فایل `deploy/nginx-gateway.snippet.conf` را داخل بلوک `server` (HTTPS) همین دامنه در nginx خود VPS
بگذارید و `nginx -t && systemctl reload nginx`. نتیجه:

| آدرس | چیست |
|---|---|
| `https://erp-barang.ir/api/...` | Core API از طریق گیت‌وی — همان که اندروید/iOS استفاده می‌کند |
| `https://erp-barang.ir/media-proxy` | تصاویر Core |
| `https://erp-barang.ir/mobile/` | نسخهٔ وب اپ — فقط با `--profile web` و دو location دیگرِ `deploy/nginx-vps.snippet.conf` (پورت 8088) |

که باید بدانید:

- با این کار `/api/` از اینترنت قابل دسترسی می‌شود (هر اپ موبایلی این را لازم دارد). endpointهای مشتری توکن
  می‌خواهند؛ عمومی‌ها هیچ (در Production هدر `X-Company-ID` بدون توکن با ۴۰۱ رد می‌شود).
- اگر Core آدرس تصاویر را روی میزبانی غیر از `127.0.0.1`/`localhost` می‌نویسد (`FileStorage:PublicEndpoint`)، آن میزبان
  را در `.env` بدهید: `MEDIA_REWRITE_HOSTS=<میزبان>`.
- برای ساختن نسخهٔ زیرپیشوند و نسخهٔ ریشه با هم روی یک ماشین، تگ ایمیج وب را جدا کنید
  (`WEB_IMAGE_TAG=mobile`)، وگرنه یکی جای دیگری می‌نشیند.

### VPS ویندوزی (پروداکشن فعلی)

روی این سرور (ویندوز، nginx 1.27، RDP) سایت ERP روی `/` نشسته است. در ۲۰۲۶-۱۲-۱۷ گیت‌وی و مسیرهای nginx روی آن نصب شدند
(سرویس WinSW به نام `BarangMobileGateway` روی پورت 8090؛ `/api/` و `/media-proxy` در nginx به آن می‌روند). همه‌چیز برای نصب
اولیه یا تکرار آن در یک «کیت سرور» آماده است:

```bash
node tools/build-server-kit.mjs       # خروجی: dist/barang-mobile-server-kit.zip (حدود ۳۴ مگابایت)
```

داخل کیت: گیت‌ویِ از پیش ساخته‌شده با وابستگی‌هایش، `node.exe` قابل حمل (روی سرور چیزی نباید نصب شود)، فایل‌های compose و
nginx، اسکریپت‌ها و پرامپت. فایل zip را روی سرور ببرید و متن `deploy/VPS-PROMPT-FA.md` را به عامل هوشمندِ روی سرور بدهید.
پرامپت این کارها را مرحله‌به‌مرحله انجام می‌دهد:

1. **گیت‌وی روی `127.0.0.1:8090`** — بدون Docker: `deploy\install-gateway-service.ps1 -SkipBuild` (PowerShell دسترسی‌دار؛ یک
   تسک استارتاپ با SYSTEM می‌سازد؛ یک سوپروایزور کوچک گیت‌وی را چند ثانیه بعد از هر پایان دوباره بالا می‌آورد، چون
   Task Scheduler تسکی را که برنامه‌اش تمام شده دوباره اجرا نمی‌کند؛ لاگ در `gateway\gateway-service.log`). یا با Docker:
   `docker compose -f docker-compose.yml -f docker-compose.host.yml up -d --build` (وقتی Core و MinIO روی پورت‌های میزبان
   هستند) یا `docker-compose.vps.yml` (وقتی Core داخل شبکهٔ Dockerِ `01_CORE/compose.yaml` است).
2. **nginx:** دو `location` از `deploy/nginx-gateway.snippet.conf` داخل بلوک ۴۴۳؛ اختیاری همان دو تا از
   `deploy/nginx-ip-http.snippet.conf` داخل بلوک ۸۰ — با ریدایرکت داخل `location / { … }` و نه تنها در سطح `server`
   (در حالت دوم nginx همه‌چیز، حتی `/api/`، را ریدایرکت می‌کند).
3. **بررسی:** `check-public-api.ps1` روی سرور و از هر ماشین دیگری؛ برای هر خطا دلیلش را می‌نویسد (۴۰۴ صفحهٔ HTML از nginx =
   location اضافه نشده؛ ۴۰۴ خالی از Kestrel = Core سرور قدیمی‌تر از اپ؛ ۵۰۲ = گیت‌وی پایین یا به Core نمی‌رسد).

که باید بدانید:

- گیت‌وی فقط روی loopback گوش می‌دهد (`HOST=127.0.0.1`) و پورت جدیدی در فایروال باز نمی‌شود؛ فقط nginx به آن می‌رسد.
- **قرارداد شرکت در Production:** Core در محیط Production هر درخواستِ بی‌توکنی که `X-Company-ID` دارد با ۴۰۱
  (`security.authentication.required`) رد می‌کند؛ endpointهای عمومی شرکتِ عمومیِ استقرار (`Catalog:PublicCompanyId`) را خودشان
  پیدا می‌کنند. گیت‌وی این هدر را فقط همراه با `Authorization` عبور می‌دهد. (نسخهٔ اول گیت‌وی آن را به همهٔ درخواست‌ها اضافه
  می‌کرد و روی پروداکشن همهٔ صفحه‌های عمومی ۴۰۱ می‌گرفتند — ۲۰۲۶-۱۲-۱۷.) برای به‌روزرسانی گیت‌ویِ نصب‌شده روی سرور:
  `deploy/VPS-UPDATE-GATEWAY-FA.md`.
- اگر Core آدرس تصاویر را روی میزبان دیگری می‌نویسد: `-MediaRewriteHosts <میزبان>` (اسکریپت) یا `MEDIA_REWRITE_HOSTS`
  در `.env` (Docker). اسکریپت نصب، خودش یک تصویر را از میان `/media-proxy` می‌خواند و اگر نشد هشدار می‌دهد.
- تمرین کل زنجیره روی همین ماشین (nginx با همان snippetها → کانتینر گیت‌وی → Core و MinIO همین ماشین):
  `tools/rehearsal-vps-chain/compose.yml`؛ بعد `check-public-api.ps1 -PlainHttp -Domain 127.0.0.1:8484 -IpAddress 127.0.0.1:8481`
  باید همهٔ بررسی‌های لازم را PASS بدهد.

بررسی از بیرون (روی هر ماشین دیگری):

```powershell
powershell -File deploy\check-public-api.ps1
```

**دربارهٔ IP ثابت:** سرت سرور (Let's Encrypt) فقط برای `erp-barang.ir` و `www.erp-barang.ir` است، پس هیچ گوشی‌ای نمی‌تواند
با `https://94.184.41.49` وصل شود؛ گیت‌وی خودِ سرور می‌تواند (SNI دامنه)، گوشی نه. برای اینکه مسیر HTTPS روی IP هم کار کند
باید سرت، IP را هم پوشش دهد (Let's Encrypt به IP هم سرت می‌دهد؛ ۶ روز اعتبار با تمدید خودکار). تا آن‌جا که سرت عوض نشده،
بیلد پروداکشن از دامنه (امن) و در آخر از IP با HTTP استفاده می‌کند.

### بیلد اندروید و iOS

```bash
cd mobile
npx eas build -p android --profile preview      # APK برای تست
npx eas build -p android --profile production   # AAB برای فروشگاه
npx eas build -p ios     --profile preview
npx eas build -p ios     --profile production
```

آدرس‌ها و `X-Company-ID` در `eas.json` آمده است.

### بیلد APK روی همین ماشین (بدون EAS و اکانت)

```bash
cd 03_MOB_APP
node tools/build-android.mjs --gateway http://192.168.100.34:8088     # برای دیدن روی گوشیِ همان شبکه (گیت‌وی همین ماشین)
node tools/build-android.mjs --production                             # نسخهٔ پروداکشن برای گوشی مشتری‌ها
# خروجی: dist/Peyrang-<version>.apk (+ فایل .json با sha256 و آدرس‌های سرور)
```

**نسخهٔ پروداکشن (`--production`)** هر درخواست را به‌ترتیب روی این سه آدرس می‌فرستد و آدرسی که جواب داد را یک دقیقه
نگه می‌دارد (`src/api/http.ts`):

| ترتیب | آدرس | وضعیت |
|---|---|---|
| ۱ | `https://94.184.41.49` | از گوشی ممکن نیست، چون سرت سرور IP را پوشش نمی‌دهد. همین‌روز که سرت IP را بگیرد، همین APK بدون بیلد دوباره از این مسیر (امن) استفاده می‌کند. |
| ۲ | `https://erp-barang.ir` | مسیر امن و اصلی؛ همان سرور است. |
| ۳ | `http://94.184.41.49` | فقط وقتی دامنه جواب ندهد؛ رمزگذاری‌شده نیست و `deploy/nginx-ip-http.snippet.conf` را روی سرور می‌خواهد. |

هیچ‌کدام تا وقتی `/api/` روی سرور باز نشود کار نمی‌کند (بخش «VPS ویندوزی»).

- پروژهٔ اندروید هر بار از `app.config.ts` ساخته می‌شود (`expo prebuild`)، با Gradle بیلد (release، هر چهار
  معماری `armeabi-v7a, arm64-v8a, x86, x86_64`، پس هم روی گوشی اجرا می‌شود هم روی شبیه‌ساز) و با کلید خود پروژه امضا.
- **`--gateway`** آدرسی است که اپ اندروید با آن حرف می‌زند و داخل APK پخته می‌شود. مقدار پیش‌فرض `https://erp-barang.ir`
  است، ولی تا وقتی `/api/` روی VPS راه نیفتاده (بخش «VPS ویندوزی») با آن کار نمی‌کند؛ فعلاً باید آدرس گیت‌وی همین
  ماشین در شبکهٔ محلی باشد: در `deploy/.env` مقدار `MOBILE_WEB_BIND=0.0.0.0` (روی این ماشین گذاشته شده)، گوشی و
  کامپیوتر روی یک شبکه، و IP کامپیوتر (`ipconfig`) در `--gateway`. اگر IP عوض شد، APK را دوباره با آدرس جدید بسازید.
  برای آدرس‌های `http://` (غیر HTTPS) اپ به‌صورت خودکار `usesCleartextTraffic` را روشن می‌کند.
- **کلید امضا** بار اول در `keystores/peyrang-release.jks` ساخته می‌شود و پسوردش در
  `keystores/peyrang-release.properties`؛ هیچ‌کدام در git نیستند. از این دو فایل **پشتیبان خصوصی** بگیرید: هر APK
  بعدی فقط با همین کلید روی نسخهٔ قبلی نصب می‌شود (فروشگاه هم همان را می‌خواهد). اگر گم شود، اپ روی گوشی‌هایی که
  نسخهٔ قبلی را دارند فقط با حذف و نصب دوباره نصب می‌شود.
- پیش‌نیاز: JDK 17 یا 21 (`JAVA_HOME`) و Android SDK (`ANDROID_HOME`، پیش‌فرض `%LOCALAPPDATA%\Android\Sdk`) با
  `platform-tools`، `platforms;android-37.0`، `build-tools;37.0.0`، `ndk;27.1.12297006`، `cmake;3.22.1` (نسخه‌ها از
  `mobile/node_modules/react-native/gradle/libs.versions.toml`). بیلد اول با دانلود کتابخانه‌ها حدود ۱۰–۲۰ دقیقه.
- گزینه‌های دیگر: `--out <مسیر>`، `--primary` و `--fallback-ip` (آدرس‌های دوم و سوم)، و `--variant debug` که فقط کنار
  Metro (`npx expo start`) کار می‌کند و اپ مستقل نیست.
- اسکریپت قبل از Gradle، daemonهای بیلد قبلی را می‌بندد و اگر Gradle روی ویندوز با `Unable to delete file …` ایستاد، یک بار
  دیگر تلاش می‌کند. اگر باز هم ایستاد، یک پروسهٔ دیگر (مثل Android Studio یا بیلد دیگری در حال اجرا) فایل را گرفته است.

**جایی که `dl.google.com` فیلتر است (این ماشین):**

- SDK را از mirror بگیرید. `sdkmanager` نسخهٔ ۱۹ لازم است (نسخهٔ جدیدتر اول `android-cli.exe` را از
  `dl.google.com` می‌گیرد و کار نمی‌کند):
  `https://mirrors.cloud.tencent.com/AndroidSDK/commandlinetools-win-13114758_latest.zip` را باز کنید و پوشهٔ
  `cmdline-tools` را در `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest` بگذارید. سپس (در cmd):
  ```bat
  set SDK_TEST_BASE_URL=https://mirrors.cloud.tencent.com/AndroidSDK/
  sdkmanager "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
  ```
  (اسلش انتهای آدرس الزامی است؛ نام پکیج `platforms;android-37.0` است، نه `android-37`.)
- کتابخانه‌های Maven خودکار از mirror علی‌بابا می‌آیند: اسکریپت اول `dl.google.com` را می‌آزماید و اگر جواب نگرفت
  `tools/android/maven-mirror.init.gradle` را به Gradle می‌دهد. در همان حالت هر ماژول با جدیدترین Build Tools نصب‌شده
  بیلد می‌شود، چون Gradle خودش نمی‌تواند نسخهٔ کم‌شده را دانلود کند.
- مسیرهای طولانی ویندوز: منابع `react-native-reanimated` و کدِ تولیدشدهٔ React Native با نام مسیر کاملشان بیلد
  می‌شوند و از حد ۲۶۰ نویسهٔ ویندوز رد می‌کنند؛ `tools/android/windows-object-paths.init.gradle` (روی ویندوز همیشه
  اضافه می‌شود) CMake را وادار می‌کند ابتدای این مسیرها را هش کند. با مسیر فعلی پروژه (`D:\00_BARANG\03_MOB_APP\mobile`)
  بلندترین مسیر ۲۵۶ نویسه می‌شود (حد ویندوز ۲۵۹): پروژه را به مسیر عمیق‌تری کپی نکنید؛ اگر روزی بیلد با همین خطا
  ایستاد، پوشه را به مسیر کوتاه‌تری منتقل کنید.

### شبیه‌ساز اندروید همین ماشین

```bash
node tools/android/install-emulator.mjs     # یک بار: emulator + Android 16 (system-images;android-36;default;x86_64)
node tools/android/start-emulator.mjs       # شبیه‌ساز را بالا می‌آورد، newest APK در dist/ را نصب و اپ را باز می‌کند
```

- `install-emulator.mjs` هم بدون `dl.google.com` کار می‌کند: دو پکیج را از همان mirror و با چک‌سامِ فهرست رسمی
  می‌گیرد (در چند بخش هم‌زمان، چون اتصال‌های طولانی mirror قطع می‌شود) و همان‌جا که `sdkmanager` می‌گذاشت می‌گذارد.
- گوشی مجازی (AVD) با نام `peyrang_pixel_6` بار اول ساخته می‌شود و بین اجراها می‌ماند؛ دادهٔ اپ (ورود، سبد) هم می‌ماند.
- شتاب سخت‌افزاری لازم است: `emulator -accel-check`. در ویندوز «Windows Hypervisor Platform» لازم است که با
  Hyper-V روشن، از طریق `Enable-WindowsOptionalFeature -Online -FeatureName HypervisorPlatform -All` (PowerShell مدیر و
  یک ری‌استارت) فعال می‌شود؛ روی این ماشین از قبل قابل استفاده بود.
- شبیه‌ساز به گیت‌وی کامپیوتر با همان آدرس شبکهٔ محلی می‌رسد، پس APK باید با همان `--gateway` بالا ساخته شده باشد.
- گزینه‌ها: `--no-install`، `--apk <فایل>`، `--screenshot <فایل>`، `--avd <نام>`، `--timeout <ثانیه>`. برای بستن، پنجرهٔ
  شبیه‌ساز را ببندید. دوبار کلیک روی `tools/android/start-emulator.cmd` هم همان کار را می‌کند.

## نکات مهم پیاده‌سازی

- **ترجمه**: متن انگلیسی کلید است (`tk("…")`)؛ ترجمهٔ `fa/ar/es` از سایت B2C استخراج شده
  (`tools/extract-translations.mjs`)، پنج زبان دیگر از `Translations/*.json` همان پروژه. چیزی که در هیچ‌کدام نبود
  در `mobile/src/i18n/overlay.json` دستی ترجمه شده. نام برند «پی‌رنگ» و نام فونت‌ها هرگز ترجمه نمی‌شوند.
- **پیام خطا**: هر کد problem‌ِ Core که سمت مشتری می‌تواند دیده شود در `src/i18n/errorMessages.ts` به پیام دقیق
  همان زبان نگاشت شده؛ کد ناشناخته با ذکر کد نمایش داده می‌شود.
- **حساب کاربری**: توکن در حافظهٔ امن device ذخیره می‌شود؛ روی وب در `localStorage`.
- **فونت‌ها**: وب از `public/fonts/wizard-fonts.css` (۷۰ @font-face)؛ اندروید/iOS از TTF باندل‌شده
  (`tools/fetch-native-fonts.mjs`).
- **استودیو**: کد اندازهٔ چاپ بدون توجه به بزرگی/کوچکی حروف خوانده می‌شود (پروداکشن `a4` می‌فرستد، اینجا `A4`).
  «جهت ناحیه چاپ» فقط عرض و ارتفاع ناحیه را جابه‌جا می‌کند؛ متن سرراست و هم‌اندازه می‌ماند (اندازهٔ متن با ضلع
  کوتاه سنجیده می‌شود) و در سفارش `width/height` جابه‌جا ثبت می‌شوند. در چیدمان راست‌به‌چپِ اندروید، `left` برای
  عنصر absolute از سمت راست سنجیده می‌شود؛ چیزی که باید سمت فیزیکی مشخصی بماند با `right` یا یک wrapper انعطاف‌پذیر
  جای‌گذاری شده (سطل حذف طرح، دکمهٔ دستیار).

- **مسیر درخواست‌ها**: در بیلد پروداکشن درخواست اول به `https://94.184.41.49` می‌رود که گواهی TLS آن فقط برای
  `erp-barang.ir` صادر شده و روی گوشی تمام نمی‌شود؛ خواندن‌ها به آدرس بعدی می‌روند ولی درخواستِ تکرارنشدنی
  (بدون `Idempotency-Key`، مثل گرفتن کد ورود) دیگر امتحان نمی‌شد و «خطای اتصال» می‌داد. حالا پیش از چنین درخواستی
  یک GET روی همان مسیر، آدرسِ جواب‌دهنده را پیدا می‌کند و ۵ دقیقه روی آن می‌ماند (`src/api/http.ts`). آدرس
  `http://94.184.41.49` روی VPS به https ریدایرکت می‌شود و دیگر مسیر جایگزینِ قابل‌استفاده‌ای نیست؛ کارکرد دائمی
  به گواهی‌ای نیاز دارد که IP را هم پوشش دهد.
- **پنجره‌ها**: همهٔ پنجره‌ها (منوی فروشگاه، زبان، سبد، تأییدها، فرم نشانی، پنل‌های استودیو، دستیار، درگاه) وسط
  صفحه باز می‌شوند و بالای صفحه‌کلید جابه‌جا می‌شوند. بدنهٔ پنجره با `dialogBodyMax` سقف دارد (۸۸٪ فضای آزاد منهای
  عنوان و پاورقی) و ارتفاعش دقیق است: کارتی که فقط `maxHeight` دارد روی اندروید محتوایش را هم‌قدِ خودش می‌سنجد و
  اسکرول نمی‌شود. دکمهٔ اصلیِ فرم‌های بلند در پاورقی پنجره است تا برای فرستادن فرم اسکرول لازم نباشد. محدودیت
  شناخته‌شدهٔ react-native روی اندروید: داخل `Modal` کشیدنی که روی فیلد متن یا چیپِ سایه‌دار شروع شود اسکرول
  نمی‌کند؛ کشیدن از روی برچسب‌ها و فاصله‌ها و ردیف‌های بدون سایه (فهرست فونت) اسکرول می‌کند.
- **حلقهٔ تست با بیلد دیباگ + Metro**: `CI=1` مترا را به حالت CI می‌برد و watcher فایل را خاموش می‌کند؛ بعد از
  آن هر ویرایش بی‌اثر است و کد قدیمی سرو می‌شود. اپ دیباگ هم باندل را در `files/BridgelessReactNativeDevBundle.js`
  نگه می‌دارد و در شروع سرد دوباره نمی‌گیرد؛ برای دیدن کد تازه آن فایل را پاک کنید
  (`adb shell run-as ir.barang.peyrang.mobile rm files/BridgelessReactNativeDevBundle.js`) و اپ را دوباره باز کنید.

## اشکال‌های Core/B2C که در حین کار پیدا شد (خارج از این پروژه)

این‌ها را تغییر ندادم؛ هر دو (B2C و اپ) به یک شکل درگیرشان هستند:

1. **ذخیرهٔ نشانی جدید در Core رد می‌شود** (`400 customer.invalid_reference`) حتی با همان payload دقیق B2C —
   `ResolveAddress` کد نوع نشانی را lower-case می‌کند ولی در دیتابیس `HOME/SHIPPING/WORK` ذخیره شده؛
   endpoint فهرست هم غلط است (`customer.address.type` به‌جای `address.type` → 404). نتیجه: در B2C و اپ،
   سفارش با «نشانی جدید» در مرحلهٔ ۳ متوقف می‌شود (اپ پیام دقیق نشان می‌دهد). پیش‌نویس‌های بدون نشانی ذخیره‌شده
   کار می‌کنند.
2. **قیمت ویزارد با قیمت سفارش یکی نیست**: quote ویزارد برای همان پیکربندی `۷۰۴٬۰۰۰` می‌دهد و preview سفارش
   `۱٬۲۶۸٬۰۰۰` (محصول ۲۵۰٬۰۰۰ + چاپ ۲۵۰٬۰۰۰ در هر عدد، در برابر ۳۱۰٬۰۰۰ + ۴۲٬۰۰۰). تنظیمات تعرفه‌ها.
3. **محدودیت نرخ در Core سراسری است**: `client-read` ۳۰۰ درخواست/دقیقه، `client-mutation` ۱۲۰، `submit`/`login`/
   `upload` ۳۰ — بدون پارتیشن؛ یعنی همهٔ مشتریان B2C و اپ یک سهمیه دارند. زیر بار، پاسخ 429 می‌شود.
   (پیشنهاد: پارتیشن بر اساس IP یا customerId.)
4. **`composite` پیش‌نمایش روی تیشرت 500 می‌دهد** برای همهٔ سفارش‌ها (`core.unexpected`). اپ طرح خام را نشان می‌دهد.
5. **در B2C و اپ**: اگر موجودی کیف پول کافی نباشد، پرداخت از درگاه **ماک** ادامه می‌یابد (همیشه موفق) —
   برای محیط آزمایشی است؛ قبل از اتصال درگاه واقعی باید مسیر درگاه واقعی جایگزین شود.
6. `printMethodCode` با اندازهٔ چاپ (`A4`) در Core رد می‌شود (lookup `print.method` با حروف بزرگ است)؛ اپ
   اندازه را در `width/height` می‌فرستد و در صورت خطا بدون کد روش تکرار می‌کند.
7. invoice با 404 (`order.not_found`) برمی‌گردد؛ `branchId` خالی `order.invalid_customer` می‌دهد.
8. **این ماشین**: Core بعد از چند ثانیه بی‌کاری، اولین burst هم‌زمان را ۲ یا ۴ ثانیه عقب می‌اندازد (با curl
   مستقیم روی Core هم بازتولید شد؛ لاگ Core نشان می‌دهد درخواست‌ها دیر وارد middleware شده‌اند). روی VPS بررسی شود.

## داده‌های آزمایشی که در Core این ماشین باقی مانده

برای مشتری `09120000001`: سفارش‌های ثبت‌شده `ORD-2026-0000000119` تا `0124` (از دو اجرای `--full` و دو سفارش
از مرورگر: `0123` مبلغ ۱٬۲۶۸٬۰۰۰ و `0124` مبلغ ۶۱۴٬۰۰۰، هر دو از درگاه ماک)، موجودی کیف پول ۲٬۰۰۰ تومان،
شارژهای `WTU-…-0010` (۱٬۰۰۰٬۰۰۰) و `WTU-…-0011` (۲۳۰٬۰۰۰)، چند ردیف بازخورد با عنوان E2E.
