# اجرای dev هر سه سرویس — API 8080 / ERP 5100 / B2C 5170
# هر سرویس اگر از قبل روی پورتش گوش دهد، دوباره اجرا نمی‌شود (برای Startup ویندوز و واچ‌داگ دقیقه‌ای امن است).
# پیش‌نیاز: postgres/redis/minio از compose بالا باشند (docker compose up -d postgres redis minio)
# پروسه‌ها با WMI ساخته می‌شوند (فرزند WMI سرویس، نه شل جاری) — با بسته‌شدن سشن ترمینال زنده می‌مانند.
# پنجره‌ها کاملاً مخفی: cmd سرویس از طریق hidden-launch.vbs (wscript، subsystem GUI) اجرا می‌شود —
# دیگر هیچ پنجرهٔ سیاه cmd باز نمی‌شود؛ بستنشان هم از تسک‌منیجر ممکن است نه با کلیک.
$ErrorActionPreference = 'Stop'
$artifacts = 'D:\00_BARANG\01_CORE\artifacts'
$vbs = Join-Path $artifacts 'hidden-launch.vbs'
$services = @(
  @{ Port = 8080; Exe = 'D:\00_BARANG\01_CORE\src\BARANG.Core.Api\bin\Debug\net10.0\BARANG.Core.Api.exe'; Work = 'D:\00_BARANG\01_CORE\src\BARANG.Core.Api\bin\Debug\net10.0'; Args = '--urls http://localhost:8080' },
  @{ Port = 5100; Exe = 'D:\00_BARANG\01_CORE\src\BARANG.Backoffice\bin\Debug\net10.0\BARANG.Backoffice.exe'; Work = 'D:\00_BARANG\01_CORE\src\BARANG.Backoffice\bin\Debug\net10.0'; Args = '--urls http://localhost:5100' },
  @{ Port = 5170; Exe = 'D:\00_BARANG\02_WebAPP_B2C\BARANG.B2C.Web\bin\Debug\net10.0\BARANG.B2C.Web.exe'; Work = 'D:\00_BARANG\02_WebAPP_B2C\BARANG.B2C.Web'; Args = '--urls http://0.0.0.0:5170' }
)
New-Item -ItemType Directory -Force -Path $artifacts | Out-Null
foreach ($s in $services) {
  if (Get-NetTCPConnection -LocalPort $s.Port -State Listen -ErrorAction SilentlyContinue) { Write-Host "port $($s.Port) is already listening - skip"; continue }
  if (-not (Test-Path $s.Exe)) { throw "exe not found: $($s.Exe) (run 'dotnet build' first)" }
  # فایل cmd اختصاصی هر سرویس — ورودی hidden-launch.vbs (بدون درگیری کوتیشن)
  $runner = Join-Path $artifacts ("dev-service-$($s.Port).cmd")
  "@echo off`r`nset ASPNETCORE_ENVIRONMENT=Development`r`ncd /d `"$($s.Work)`"`r`n`"$($s.Exe)`" $($s.Args) >> `"$artifacts\dev-run-$($s.Port).log`" 2>&1" | Set-Content -Path $runner -Encoding ASCII
  $wcmd = "wscript.exe `"$vbs`" `"$runner`""
  $sc = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $wcmd; CurrentDirectory = $s.Work }
  if ($sc.ReturnValue -ne 0) { throw "WMI create failed for port $($s.Port): $($sc.ReturnValue)" }
  Write-Host "started port $($s.Port) (Development, hidden via WMI+wscript)"
}
