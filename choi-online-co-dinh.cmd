@echo off
rem Bam dup de mo game qua internet bang link co dinh cua Tailscale.
cd /d "%~dp0"
title Chess Mayhem - online (link co dinh)

rem Tailscale Funnel can quyen Administrator: tu xin quyen roi chay lai chinh file nay.
net session >nul 2>&1
if not errorlevel 1 goto admin
powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
exit /b

:admin

docker info >nul 2>&1
if not errorlevel 1 goto run
echo Dang mo Docker Desktop...
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
set /a tries=0
:wait
timeout /t 5 /nobreak >nul
docker info >nul 2>&1
if not errorlevel 1 goto run
set /a tries+=1
if %tries% lss 36 goto wait
echo Docker chua chay sau 3 phut. Mo Docker Desktop bang tay roi thu lai.
pause
exit /b 1

:run
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0play-online.ps1" -Via tailscale
pause
