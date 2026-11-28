@echo off
setlocal enabledelayedexpansion
title AhBi_OS_Install_Date - GitHub Clean Core Exporter ^& Staging Pipeline

echo =======================================================
echo [*] AhBi_OS_Install_Date - GitHub Clean Core Staging Pipeline
echo =======================================================

:: 1. Sync SSoT Version
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  echo [*] Step 1/2: Synchronizing SSoT Version...
  node scripts/sync_version.js
) else (
  echo [!] Node.js not found. Skipping version sync step.
)

:: 2. Export Clean Core
echo.
echo [*] Step 2/2: Exporting Clean Core to github_core/...
node scripts/export_github_core.js

echo.
echo [COMPLETE] GitHub Clean Core Staging Finished!
pause
