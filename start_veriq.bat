@echo off
title VeriQ Platform Launcher
echo ========================================================
echo               Starting VeriQ Platform
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Ensuring PostgreSQL Server is Running...
powershell -Command "if (Test-Path '..\pgsql_data\postmaster.pid') { $pidVal = Get-Content '..\pgsql_data\postmaster.pid' -First 1; if (-not (Get-Process -Id $pidVal -ErrorAction SilentlyContinue)) { Remove-Item '..\pgsql_data\postmaster.pid' -Force; Write-Host 'Cleared stale postmaster.pid' } }"

powershell -Command "$s = New-Object System.Net.Sockets.TcpClient; try { $s.Connect('127.0.0.1', 5432); Write-Host 'PostgreSQL is already running on port 5432.' } catch { Start-Process '..\pgsql_extracted\pgsql\bin\postgres.exe' -ArgumentList '-D', '..\pgsql_data' -WindowStyle Hidden; Start-Sleep -Seconds 2; Write-Host 'PostgreSQL started.' } finally { $s.Dispose() }"

echo [2/3] Starting Flask Backend Server (Port 5000)...
start "VeriQ Backend (Flask :5000)" cmd /k "cd /d "%~dp0backend" && if not defined DATABASE_URL set DATABASE_URL=postgresql://postgres@localhost:5432/veriq&& .\venv\Scripts\python.exe run.py"

echo [3/3] Starting Vite Frontend Server (Port 5173)...
start "VeriQ Frontend (Vite :5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev -- --host"

echo.
echo ========================================================
echo  VeriQ is launching!
echo  - Frontend: http://localhost:5173
echo  - Backend API: http://localhost:5000/api
echo ========================================================
timeout /t 5 >nul
start http://localhost:5173
