@echo off
cd /d %~dp0
title TipsRepo Server
echo ========================================
echo   Iniciando TipsRepo - Bitacora
echo   URL: http://localhost:3000
echo ========================================
echo.
start http://localhost:3000
node server.js
pause