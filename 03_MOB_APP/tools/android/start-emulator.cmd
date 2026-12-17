@echo off
rem Boots the Android emulator with the newest APK of dist\ and opens the app (same as: node tools\android\start-emulator.mjs)
node "%~dp0start-emulator.mjs" %*
pause
