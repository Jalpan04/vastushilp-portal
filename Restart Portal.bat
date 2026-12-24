@echo off
title Vastushilp Studio Portal - Restart
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0restart-portal.ps1"
if errorlevel 1 pause
