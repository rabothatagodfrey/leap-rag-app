@echo off
rem Starts the Leap API and web app in two windows, then opens the browser.
start "Leap API" powershell -NoExit -Command "Set-Location -LiteralPath '%~dp0api'; pnpm dev"
start "Leap web" powershell -NoExit -Command "Set-Location -LiteralPath '%~dp0web'; pnpm dev"
timeout /t 10 /nobreak >nul
start "" http://localhost:3000
