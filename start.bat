@echo off
chcp 65001 >nul
cd /d "%~dp0"

rem Проверяем, есть ли Python
where python >nul 2>nul
if %errorlevel%==0 (
  echo Запуск локального сервера через Python...
  start "" "http://localhost:8080/tarkov_map_customs.html"
  python -m http.server 8080
  goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
  echo Запуск локального сервера через py...
  start "" "http://localhost:8080/tarkov_map_customs.html"
  py -m http.server 8080
  goto :eof
)

rem Если Python нет — пробуем Node.js (npx serve)
where npx >nul 2>nul
if %errorlevel%==0 (
  echo Запуск локального сервера через npx serve...
  start "" "http://localhost:3000/tarkov_map_customs.html"
  npx --yes serve -l 3000
  goto :eof
)

echo Python и Node.js не найдены. Установите Python (python.org) или Node.js (nodejs.org).
pause