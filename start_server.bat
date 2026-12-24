@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Tarkov Map Server

echo ============================================
echo   Запуск сервера карты Таркова
echo ============================================

where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo [ОШИБКА] Node.js не найден.
    echo Установите Node.js LTS: https://nodejs.org
    echo При установке отметьте "Add to PATH".
    echo.
    pause
    exit /b 1
)

echo Node найден:
node -v
echo.

if not exist node_modules\ws (
    echo Устанавливаю зависимость ws...
    call npm init -y
    call npm i ws
    if errorlevel 1 (
        echo [ОШИБКА] Не удалось установить ws.
        pause
        exit /b 1
    )
)

echo Запускаю сервер. Откройте в браузере:
echo http://localhost:8080/tarkov_map_customs.html
echo.
echo (Не закрывайте это окно, пока пользуетесь комнатами)
echo.

node server.js

echo.
echo Сервер остановлен.
pause