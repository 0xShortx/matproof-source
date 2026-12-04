@echo off
setlocal EnableDelayedExpansion

:: Matproof Agent Uninstaller for Windows
:: Run this script as Administrator

echo ==========================================
echo Matproof Device Agent Uninstaller
echo ==========================================
echo.

:: Check for admin privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ERROR: This uninstaller must be run as Administrator.
    echo Right-click the uninstaller and select "Run as administrator"
    pause
    exit /b 1
)

set INSTALL_DIR=%ProgramFiles%\Matproof

:: Stop running agent processes
echo Stopping Matproof Agent...
taskkill /f /im powershell.exe /fi "WINDOWTITLE eq Matproof*" >nul 2>&1

:: Remove scheduled task
echo Removing scheduled task...
schtasks /delete /tn "MatproofAgent" /f >nul 2>&1

:: Remove installation directory
if exist "%INSTALL_DIR%" (
    echo Removing installation files...
    rmdir /s /q "%INSTALL_DIR%"
)

echo.
echo ==========================================
echo Uninstallation Complete!
echo ==========================================
echo.
echo The Matproof Agent has been removed from your system.
echo.
pause
