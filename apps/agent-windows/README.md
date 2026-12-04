# Matproof Device Agent for Windows

PowerShell-based device monitoring agent for Windows compliance tracking.

## Overview

The Matproof Device Agent monitors Windows device security compliance and reports to the Matproof backend API.

**Features:**
- Firewall status monitoring
- BitLocker disk encryption check
- Windows Update settings verification
- Screen lock/screensaver security check
- Installed software inventory
- Automatic reporting to Matproof backend

## Requirements

- Windows 10/11 or Windows Server 2016+
- PowerShell 5.1+ (built-in)
- Administrator privileges for installation
- Network access to api.matproof.com

## Quick Install

1. Download `matproof-agent-windows.exe` from the Matproof dashboard
2. Right-click and select "Run as administrator"
3. Follow the installation prompts
4. The agent will start automatically

## Manual Installation

### Run Directly (for testing)

```powershell
# Open PowerShell as Administrator
powershell -ExecutionPolicy Bypass -File MatproofAgent.ps1 -ApiBaseUrl "https://api.matproof.com"
```

### Install as Scheduled Task

1. Run `install.bat` as Administrator
2. Enter your organization's API URL (or press Enter for default)
3. The agent will be configured to start at login

### Uninstall

Run `uninstall.bat` as Administrator

## Configuration

After installation, configuration is stored in:
- `C:\Program Files\Matproof\config.txt`

Settings:
- `API_URL` - Backend API endpoint
- `DEVICE_ID` - Unique device identifier (auto-generated)

## Security Checks

| Check | Method | Windows API |
|-------|--------|-------------|
| Firewall | `Get-NetFirewallProfile` | Windows Firewall |
| Disk Encryption | `Get-BitLockerVolume` | BitLocker |
| Auto Updates | Registry/COM | Windows Update |
| Screen Lock | Registry | Screensaver settings |

## API Report Format

The agent sends reports to `/v1/device-agent/report`:

```json
{
  "deviceId": "uuid",
  "timestamp": "2024-01-15T10:30:00Z",
  "securityStatus": {
    "firewallEnabled": true,
    "diskEncryption": true,
    "automaticUpdates": true,
    "screenLock": true
  },
  "installedApps": [
    {
      "name": "Microsoft Office",
      "path": "C:\\Program Files\\Microsoft Office",
      "version": "16.0.14326.20238"
    }
  ],
  "osVersion": "Microsoft Windows 11 Pro 10.0.22631",
  "hostname": "DESKTOP-ABC123"
}
```

## Troubleshooting

### Agent not starting
- Ensure PowerShell execution policy allows scripts
- Run as Administrator
- Check Windows Event Log for errors

### Reports not sending
- Verify network connectivity to api.matproof.com
- Check firewall allows HTTPS outbound
- Review `%INSTALL_DIR%\config.txt` for correct API URL

### BitLocker not detected
- Ensure BitLocker is actually enabled on C: drive
- Run as Administrator (required for BitLocker queries)

## Creating Distribution Package

### Using IEXPRESS (built-in)

1. Run `iexpress.exe`
2. Create new Self Extraction Directive file
3. Add: `MatproofAgent.ps1`, `install.bat`, `uninstall.bat`
4. Set `install.bat` as install program
5. Export as `matproof-agent-windows.exe`

### Using PowerShell

```powershell
# Create self-extracting archive
Compress-Archive -Path MatproofAgent.ps1, install.bat, uninstall.bat -DestinationPath matproof-agent.zip

# Or use ps2exe to convert to .exe
Install-Module ps2exe
ps2exe .\install.bat .\matproof-agent-windows.exe
```

## Security Notes

- All API calls use HTTPS
- No credentials stored on disk
- Device ID is randomly generated UUID
- Only compliance status collected (no sensitive data)
- Requires Administrator for security checks

## Support

For issues, contact support@matproof.com or visit https://matproof.com
