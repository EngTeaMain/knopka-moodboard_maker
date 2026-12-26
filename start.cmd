@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if not errorlevel 1 (
  node server.mjs --open
  exit /b
)

where python >nul 2>nul
if not errorlevel 1 (
  echo Кнопка: запускаю локальный сервер на http://localhost:4173/
  echo Остановить сервер: Ctrl+C или закрыть это окно.
  start "" /b python -m http.server 4173 --bind 127.0.0.1
  timeout /t 1 /nobreak >nul
  start "" "http://localhost:4173/"
  echo Сервер работает в этом окне. Не закрывайте его, пока работаете с Кнопкой.
  pause >nul
  exit /b
)

echo Node.js и Python не найдены. Открываю index.html напрямую.
echo Офлайн-режим и установка как приложение в этом случае недоступны.
start "" "%~dp0index.html"
