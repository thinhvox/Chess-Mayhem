@echo off
rem Bam dup de mo game tren may nay: http://localhost:8080
cd /d "%~dp0"
title Chess Mayhem

docker info >nul 2>&1
if not errorlevel 1 goto build
echo Dang mo Docker Desktop...
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
set /a tries=0
:wait
timeout /t 5 /nobreak >nul
docker info >nul 2>&1
if not errorlevel 1 goto build
set /a tries+=1
if %tries% lss 36 goto wait
echo Docker chua chay sau 3 phut. Mo Docker Desktop bang tay roi thu lai.
pause
exit /b 1

:build
echo Dang build va khoi dong game (co the mat vai phut)...
docker compose up -d --build
if errorlevel 1 goto fail

echo Dang doi server san sang...
set /a tries=0
:ready
curl.exe -s -f -o nul http://localhost:8080/api/v1/healthz
if not errorlevel 1 goto open
set /a tries+=1
if %tries% geq 30 goto fail
timeout /t 2 /nobreak >nul
goto ready

:open
start "" http://localhost:8080
echo.
echo Xong. Game o http://localhost:8080
echo Tat game: docker compose down
pause
exit /b 0

:fail
echo.
echo Co loi. Chup man hinh nay gui Claude.
docker compose ps
docker compose logs --tail 20 server
pause
exit /b 1
