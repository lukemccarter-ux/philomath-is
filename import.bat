@echo off
rem Import everything waiting in the inbox folder, then commit and push.
rem Set PHILOMATH_INBOX to the inbox folder path once (setx PHILOMATH_INBOX "C:\path\to\inbox").
rem Dry run first so you can see what will happen; press a key to apply.
setlocal
if not defined PHILOMATH_INBOX (
  echo PHILOMATH_INBOX is not set. Run: setx PHILOMATH_INBOX "C:\path\to\inbox" and open a new window.
  goto end
)
set "INBOX=%PHILOMATH_INBOX%"
cd /d "%~dp0"
echo.
echo === Sync with GitHub first (more than one working copy exists) ===
git pull --ff-only origin main
if errorlevel 1 (
  echo This copy has diverged from GitHub. Run "git pull" by hand and resolve before importing.
  goto end
)
echo.
echo === Dry run ===
python tools\import_media.py "%INBOX%"
if errorlevel 1 goto end
echo.
set /p GO=Apply, commit and push? [y/N]
if /i not "%GO%"=="y" goto end
python tools\import_media.py "%INBOX%" --write --push
:end
echo.
pause
