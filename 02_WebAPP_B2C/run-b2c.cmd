@echo off
rem نگه‌دارندهٔ سایت پی‌رنگ — هر وقت اکس خارج شد ظرف ۲ ثانیه دوباره استارت می‌شود
set ASPNETCORE_ENVIRONMENT=Development
set EXE=D:\00_BARANG\02_WebAPP_B2C\BARANG.B2C.Web\bin\Debug\net10.0\BARANG.B2C.Web.exe
set WORK=D:\00_BARANG\02_WebAPP_B2C\BARANG.B2C.Web
:loop
rem اگر پورت در حال گوش دادن است (نمونهٔ دیگری فعال است) صبر کن
netstat -ano | findstr /c:":5170 " | findstr LISTENING >nul
if errorlevel 1 (
  cd /d %WORK%
  echo [%date% %time%] starting B2C >> D:\00_BARANG\01_CORE\artifacts\b2c-keepalive.log
  "%EXE%" --urls http://0.0.0.0:5170 >> D:\00_BARANG\01_CORE\artifacts\b2c-keepalive.log 2>&1
)
timeout /t 2 /nobreak >nul
goto loop
