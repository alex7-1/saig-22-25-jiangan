@echo off
setlocal
cd /d "%~dp0.."
set "NODE_OPTIONS="
set "NODE_PATH="
set "JIANGAN_QA="
set "JIANGAN_HOME="
powershell.exe -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source; $p=Start-Process -FilePath $node -WorkingDirectory (Get-Location).Path -ArgumentList 'work/web/desktop/panel.mjs','--serve' -WindowStyle Hidden -PassThru; & $node work/web/desktop/panel.mjs --enter; if($LASTEXITCODE -ne 0){exit 1}; Start-Process -FilePath (Resolve-Path -LiteralPath 'work/private/phone-desk/enter.html').Path"
if errorlevel 1 pause
endlocal
