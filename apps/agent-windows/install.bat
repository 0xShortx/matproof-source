@echo off
setlocal EnableDelayedExpansion

:: Matproof Agent Installer for Windows
:: Run this script as Administrator

echo ==========================================
echo Matproof Device Agent Installer
echo ==========================================
echo.

:: Check for admin privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ERROR: This installer must be run as Administrator.
    echo Right-click the installer and select "Run as administrator"
    pause
    exit /b 1
)

:: Set variables
set INSTALL_DIR=%ProgramFiles%\Matproof
set AGENT_SCRIPT=MatproofAgent.ps1
set SERVICE_NAME=MatproofAgent
set API_URL=https://api.matproof.com

:: Prompt for API URL (or use default)
echo.
echo Enter the API URL (press Enter for default: %API_URL%):
set /p INPUT_URL=
if not "%INPUT_URL%"=="" set API_URL=%INPUT_URL%

:: Generate device ID
for /f "delims=" %%i in ('powershell -Command "[guid]::NewGuid().ToString()"') do set DEVICE_ID=%%i

echo.
echo Installing with:
echo   - API URL: %API_URL%
echo   - Device ID: %DEVICE_ID%
echo   - Install Path: %INSTALL_DIR%
echo.

:: Create installation directory
if not exist "%INSTALL_DIR%" (
    mkdir "%INSTALL_DIR%"
)

:: Copy agent script
copy /Y "%~dp0%AGENT_SCRIPT%" "%INSTALL_DIR%\%AGENT_SCRIPT%"
if %errorLevel% neq 0 (
    echo ERROR: Failed to copy agent script.
    pause
    exit /b 1
)

:: Create configuration file
echo API_URL=%API_URL%> "%INSTALL_DIR%\config.txt"
echo DEVICE_ID=%DEVICE_ID%>> "%INSTALL_DIR%\config.txt"

:: Create run script
echo @echo off> "%INSTALL_DIR%\run-agent.bat"
echo powershell -ExecutionPolicy Bypass -File "%INSTALL_DIR%\%AGENT_SCRIPT%" -ApiBaseUrl "%API_URL%" -DeviceId "%DEVICE_ID%">> "%INSTALL_DIR%\run-agent.bat"

:: Create Windows Task Scheduler task for startup
echo.
echo Creating scheduled task for automatic startup...
schtasks /delete /tn "MatproofAgent" /f >nul 2>&1
schtasks /create /tn "MatproofAgent" /tr "\"%INSTALL_DIR%\run-agent.bat\"" /sc onlogon /rl highest /f
if %errorLevel% neq 0 (
    echo WARNING: Failed to create scheduled task. Agent won't start automatically.
) else (
    echo Scheduled task created successfully.
)

:: Start the agent now
echo.
echo Starting Matproof Agent...
start "" "%INSTALL_DIR%\run-agent.bat"

echo.
echo ==========================================
echo Installation Complete!
echo ==========================================
echo.
echo The Matproof Agent is now running and will start automatically at login.
echo.
echo Configuration saved to: %INSTALL_DIR%\config.txt
echo Device ID: %DEVICE_ID%
echo.
echo To uninstall, run uninstall.bat as Administrator.
echo.
pause
