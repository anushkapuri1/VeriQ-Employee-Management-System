# VeriQ One-Click Startup Script for VS Code / PowerShell
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "     Starting VeriQ Employee Management System" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Cyan

# 1. Start PostgreSQL if available
$PgBin = "C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_extracted\pgsql\bin\postgres.exe"
$PgData = "C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_data"
$PidFile = "$PgData\postmaster.pid"

$pgRunning = Get-Process -Name "postgres" -ErrorAction SilentlyContinue
if (-not $pgRunning -and (Test-Path $PidFile)) {
    Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
}

if (-not $pgRunning -and (Test-Path $PgBin)) {
    Write-Host "[1/3] Starting PostgreSQL Service..." -ForegroundColor Yellow
    Start-Process -FilePath $PgBin -ArgumentList "-D `"$PgData`"" -WindowStyle Minimized
    Start-Sleep -Seconds 2
} else {
    Write-Host "[1/3] PostgreSQL is already running." -ForegroundColor Green
}

# 2. Start Flask Backend
Write-Host "[2/3] Starting Flask Backend Server (Port 5000)..." -ForegroundColor Yellow
Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", "cd `"$Root\backend`"; .\venv\Scripts\python.exe run.py"

Start-Sleep -Seconds 2

# 3. Start Vite React Frontend
Write-Host "[3/3] Starting Vite React Frontend (Port 5173)..." -ForegroundColor Yellow
Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", "cd `"$Root\frontend`"; npm run dev"

Start-Sleep -Seconds 3

Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host "  VeriQ is running!" -ForegroundColor White
Write-Host "  Frontend:    http://localhost:5173" -ForegroundColor Cyan
Write-Host "  Backend API: http://localhost:5000" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Green

Start-Process "http://localhost:5173"
