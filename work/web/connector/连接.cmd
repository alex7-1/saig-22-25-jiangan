@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_OPTIONS="
set "NODE_PATH="
set "JIANGAN_QA="
set "JIANGAN_HOME="
"%~dp0node.exe" "%~dp0link.mjs"
pause
