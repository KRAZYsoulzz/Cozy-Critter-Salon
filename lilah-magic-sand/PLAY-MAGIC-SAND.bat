@echo off
title Lilah's Magic Sand ^& Air Studio
cd /d "%~dp0"
echo Starting Lilah's Magic Sand ^& Air Studio on http://localhost:8090 ...
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8090"
node serve.mjs
pause
