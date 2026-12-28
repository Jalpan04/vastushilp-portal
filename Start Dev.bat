@echo off
title Vastushilp Studio Portal - Dev (Live Reload)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-dev.ps1"
if errorlevel 1 pause
