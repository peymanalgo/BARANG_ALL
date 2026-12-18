# =====================================================================
# restart-dev.ps1 — راه‌اندازی استاندارد محیط توسعهٔ BARANG
# ریشهٔ خرابی‌های مکرر استایل/DI: بیلدهای قطع‌شده روی قفل فایل، باقی گذاشتن
# bin کهنه و manifest ناهمگونِ static-assets. این اسکریپت همیشه ترتیب
# درست را اجرا می‌کند و در صورت شکست بیلد، اصلاً سرویس را بالا نمی‌آورد.
# استفاده:  powershell -File D:\00_BARANG\restart-dev.ps1   [-ApiOnly]
# =====================================================================
param([switch]$ApiOnly)

$ErrorActionPreference = 'Continue'
$root = 'D:\00_BARANG'

Write-Host '== 1/5 توقف پروسه‌ها ==' -ForegroundColor Cyan
Get-Process | Where-Object { $_.ProcessName -like 'BARANG*' } | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Disable-ScheduledTask -TaskName 'BARANG Dev Watchdog' -ErrorAction SilentlyContinue | Out-Null
Get-Process | Where-Object { $_.ProcessName -like 'BARANG*' } | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1

Write-Host '== 2/5 پاک‌سازی دارایی‌های استاتیک ناهمگون (ریشهٔ به‌هم‌ریختگی استایل) ==' -ForegroundColor Cyan
$paths = @(
  "$root\01_CORE\src\BARANG.Backoffice\obj\Debug\net10.0\compressed",
  "$root\01_CORE\src\BARANG.Backoffice\obj\Debug\net10.0\staticwebassets",
  "$root\01_CORE\src\BARANG.Core.Api\obj\Debug\net10.0\staticwebassets",
  "$root\02_WebAPP_B2C\BARANG.B2C.Web\obj\Debug\net10.0\staticwebassets"
)
foreach ($p in $paths) {
  if (Test-Path $p) { Remove-Item -Recurse -Force $p -ErrorAction SilentlyContinue }
}
foreach ($f in @(
  "$root\01_CORE\src\BARANG.Backoffice\bin\Debug\net10.0\BARANG.Backoffice.staticwebassets.endpoints.json",
  "$root\01_CORE\src\BARANG.Backoffice\bin\Debug\net10.0\BARANG.Backoffice.staticwebassets.runtime.json"
)) { if (Test-Path $f) { Remove-Item -Force $f -ErrorAction SilentlyContinue } }
# لمس CSSها تا بیلد، فشرده‌سازی را دوباره بسازد
Get-ChildItem "$root\01_CORE\src\BARANG.Backoffice\wwwroot\*.css" -ErrorAction SilentlyContinue | ForEach-Object { (Get-Item $_).LastWriteTime = Get-Date }

Write-Host '== 3/5 بیلد با تشخیص قطعی خطا ==' -ForegroundColor Cyan
$projects = @(
  "$root\01_CORE\src\BARANG.Core.Api\BARANG.Core.Api.csproj",
  "$root\01_CORE\src\BARANG.Backoffice\BARANG.Backoffice.csproj",
  "$root\02_WebAPP_B2C\BARANG.B2C.Web\BARANG.B2C.Web.csproj"
)
if ($ApiOnly) { $projects = $projects[0..1] }
foreach ($proj in $projects) {
  $out = dotnet build $proj -c Debug --nologo 2>&1
  $failed = ($out | Select-String -Pattern 'Build FAILED|error CS|error MSB' | Measure-Object).Count
  if ($failed -gt 0) {
    Write-Host "بیلد شکست خورد: $proj — سرویس‌ها بالا نمی‌آیند (bin کهنه = منشأ خرابی استایل/DI). خطاها:" -ForegroundColor Red
    $out | Select-String -Pattern 'error' | Select-Object -First 6 | ForEach-Object { Write-Host $_ -ForegroundColor Red }
    exit 1
  }
  Write-Host "OK: $(Split-Path $proj -Leaf)" -ForegroundColor Green
}

Write-Host '== 4/5 اجرای سرویس‌ها ==' -ForegroundColor Cyan
$env:ASPNETCORE_ENVIRONMENT = 'Development'
Start-Process -FilePath "$root\01_CORE\src\BARANG.Core.Api\bin\Debug\net10.0\BARANG.Core.Api.exe" -ArgumentList '--urls http://localhost:8080' -WorkingDirectory "$root\01_CORE\src\BARANG.Core.Api\bin\Debug\net10.0" -WindowStyle Hidden -RedirectStandardOutput "$env:TEMP\barang-api.log" -RedirectStandardError "$env:TEMP\barang-api.err.log"
Start-Process -FilePath "$root\01_CORE\src\BARANG.Backoffice\bin\Debug\net10.0\BARANG.Backoffice.exe" -ArgumentList '--urls http://localhost:5100' -WorkingDirectory "$root\01_CORE\src\BARANG.Backoffice\bin\Debug\net10.0" -WindowStyle Hidden -RedirectStandardOutput "$env:TEMP\barang-bo.log" -RedirectStandardError "$env:TEMP\barang-bo.err.log"
if (-not $ApiOnly) {
  Start-Process -FilePath "$root\02_WebAPP_B2C\BARANG.B2C.Web\bin\Debug\net10.0\BARANG.B2C.Web.exe" -ArgumentList '--urls http://localhost:5170' -WorkingDirectory "$root\02_WebAPP_B2C\BARANG.B2C.Web\bin\Debug\net10.0" -WindowStyle Hidden -RedirectStandardOutput "$env:TEMP\barang-b2c.log" -RedirectStandardError "$env:TEMP\barang-b2c.err.log"
}

Write-Host '== 5/5 صحت‌سنجی ==' -ForegroundColor Cyan
Start-Sleep -Seconds 14
$checks = @(
  @{ Url = 'http://localhost:8080/health'; Name = 'Core API' },
  @{ Url = 'http://localhost:5100/login';  Name = 'Backoffice' },
  @{ Url = 'http://localhost:5170/';       Name = 'B2C' }
)
$bad = $false
foreach ($c in $checks) {
  if ($ApiOnly -and $c.Name -eq 'B2C') { continue }
  try {
    $r = Invoke-WebRequest -Uri $c.Url -UseBasicParsing -TimeoutSec 20
    Write-Host "OK  $($c.Name) → $($r.StatusCode)" -ForegroundColor Green
  } catch {
    Write-Host "FAIL $($c.Name) → $($_.Exception.Message)" -ForegroundColor Red
    $bad = $true
  }
}
# صحت CSS لاگین: پاسخ خالی = صفحه بدون استایل
try {
  $css = Invoke-WebRequest -Uri 'http://localhost:5100/login.css' -UseBasicParsing -TimeoutSec 20
  if ($css.RawContentLength -lt 5000) { Write-Host "FAIL CSS لاگین خالی است ($($css.RawContentLength) بایت)" -ForegroundColor Red; $bad = $true }
  else { Write-Host "OK  CSS لاگین → $($css.RawContentLength) بایت" -ForegroundColor Green }
} catch { Write-Host "FAIL CSS لاگین در دسترس نیست" -ForegroundColor Red; $bad = $true }

Enable-ScheduledTask -TaskName 'BARANG Dev Watchdog' -ErrorAction SilentlyContinue | Out-Null
if ($bad) { Write-Host 'نتیجه: ناسالم — لاگ‌ها در %TEMP%\barang-*.log' -ForegroundColor Red; exit 1 }
Write-Host 'نتیجه: همهٔ سرویس‌ها و استایل سالم‌اند ✓' -ForegroundColor Green
