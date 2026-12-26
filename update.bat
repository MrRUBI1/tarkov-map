@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Обновление карты Таркова

echo ============================================
echo   Отправка обновлений в GitHub и Render
echo ============================================

where git >nul 2>nul
if errorlevel 1 (
  echo [ОШИБКА] Git не найден. Установите Git: https://git-scm.com
  pause
  exit /b 1
)

rem Проверяем, что это git-репозиторий
if not exist ".git" (
  echo [ОШИБКА] В папке нет .git. Сначала выполните git init и привяжите remote.
  pause
  exit /b 1
)

echo.
echo Добавляю изменения...
git add .

set /p MSG="Введите сообщение коммита (или Enter для 'update'): "
if "%MSG%"=="" set MSG=update

git commit -m "%MSG%"

echo.
echo Отправляю на GitHub...
git push

if errorlevel 1 (
  echo.
  echo [ОШИБКА] Не удалось отправить изменения. Проверьте интернет и авторизацию GitHub.
  pause
  exit /b 1
)

echo.
echo Готово. Render автоматически пересоберёт сайт через 1-2 минуты.
echo Откройте сайт и обновите страницу (Ctrl+F5), чтобы увидеть изменения.
pause