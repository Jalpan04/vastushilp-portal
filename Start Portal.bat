@echo off
title Vastushilp Studio Portal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-portal.ps1"
if errorlevel 1 (
  echo.
  echo Failed to start portal.
  pause
  exit /b 1
)
