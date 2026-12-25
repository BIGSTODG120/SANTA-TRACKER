@echo off
setlocal
rem SANTA TRACKER home launcher. Double-click this file to show the built show
rem on this PC and on home Wi-Fi. No GitHub login and no internet needed.
cd /d "%~dp0\.."
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js was not found. Install Node.js from https://nodejs.org then double-click this file again.
  echo.
  pause
  exit /b 1
)
node scripts\serve-local.mjs %*
if errorlevel 1 (
  echo.
  echo SANTA TRACKER did not start. Read the message above.
  echo.
  pause
  exit /b 1
)
endlocal
