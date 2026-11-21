@echo off
title 8 Ball Pool Master
cd /d "%~dp0"

echo ===================================================
echo           8 BALL POOL MASTER - ARCADE
echo ===================================================
echo.

where node >nul 2>nul
if %errorlevel% equ 0 (
    echo [i] Node.js detected. Launching game server...
    node server.js --open
    goto :end
)

where python >nul 2>nul
if %errorlevel% equ 0 (
    echo [i] Node.js not found. Launching via Python...
    start "" http://localhost:3000
    python -m http.server 3000
    goto :end
)

echo [!] Neither Node.js nor Python detected in PATH.
echo [i] Launching index.html directly in your default browser...
start "" "%~dp0index.html"

:end
