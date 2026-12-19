@echo off
chcp 65001 >nul
cd /d "%~dp0"
title JiangAn Studio
if exist "runtime\node.exe" (
  "runtime\node.exe" --disable-warning=ExperimentalWarning server.mjs --open
) else (
  node --disable-warning=ExperimentalWarning server.mjs --open
)
if errorlevel 1 pause
