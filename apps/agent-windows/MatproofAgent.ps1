# Matproof Device Agent for Windows
# Monitors device compliance and reports to backend

param (
    [Parameter(Mandatory=$true)]
    [string]$ApiBaseUrl,

    [Parameter(Mandatory=$false)]
    [string]$DeviceId = [guid]::NewGuid().ToString(),

    [Parameter(Mandatory=$false)]
    [string]$ApiKey = ""
)

$ErrorActionPreference = "Stop"
$CheckIntervalSeconds = 300  # 5 minutes

# ============================================
# Security Compliance Checks
# ============================================

function Test-Firewall {
    try {
        $profiles = Get-NetFirewallProfile -All
        $allEnabled = $true
        foreach ($profile in $profiles) {
            if ($profile.Enabled -eq $false) {
                $allEnabled = $false
                break
            }
        }
        return $allEnabled
    } catch {
        Write-Warning "Failed to check firewall: $_"
        return $false
    }
}

function Test-DiskEncryption {
    try {
        # Check BitLocker status
        $volumes = Get-BitLockerVolume -ErrorAction SilentlyContinue
        if ($null -eq $volumes) {
            return $false
        }

        foreach ($volume in $volumes) {
            if ($volume.MountPoint -eq "C:" -and $volume.ProtectionStatus -eq "On") {
                return $true
            }
        }
        return $false
    } catch {
        Write-Warning "Failed to check disk encryption: $_"
        return $false
    }
}

function Test-AutomaticUpdates {
    try {
        $auSettings = (New-Object -ComObject Microsoft.Update.AutoUpdate).EnableService
        return $auSettings
    } catch {
        # Alternative method using registry
        try {
            $regPath = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update"
            $auValue = Get-ItemProperty -Path $regPath -Name "AUOptions" -ErrorAction SilentlyContinue
            return ($auValue.AUOptions -ge 3)  # 3 = auto download, 4 = auto install
        } catch {
            Write-Warning "Failed to check automatic updates: $_"
            return $false
        }
    }
}

function Test-ScreenLock {
    try {
        # Check if screen saver password is required
        $regPath = "HKCU:\Control Panel\Desktop"
        $screenSaverActive = Get-ItemProperty -Path $regPath -Name "ScreenSaveActive" -ErrorAction SilentlyContinue
        $screenSaverSecure = Get-ItemProperty -Path $regPath -Name "ScreenSaverIsSecure" -ErrorAction SilentlyContinue

        $active = $screenSaverActive.ScreenSaveActive -eq "1"
        $secure = $screenSaverSecure.ScreenSaverIsSecure -eq "1"

        return ($active -and $secure)
    } catch {
        Write-Warning "Failed to check screen lock: $_"
        return $false
    }
}

function Get-SecurityStatus {
    return @{
        firewallEnabled = Test-Firewall
        diskEncryption = Test-DiskEncryption
        automaticUpdates = Test-AutomaticUpdates
        screenLock = Test-ScreenLock
    }
}

# ============================================
# Software Inventory
# ============================================

function Get-InstalledApps {
    $apps = @()

    # Get apps from registry
    $registryPaths = @(
        "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\SOFTWARE\Wow6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*"
    )

    foreach ($path in $registryPaths) {
        try {
            $items = Get-ItemProperty -Path $path -ErrorAction SilentlyContinue |
                Where-Object { $_.DisplayName -and $_.DisplayName -ne "" }

            foreach ($item in $items) {
                $apps += @{
                    name = $item.DisplayName
                    path = if ($item.InstallLocation) { $item.InstallLocation } else { "" }
                    version = if ($item.DisplayVersion) { $item.DisplayVersion } else { "Unknown" }
                }
            }
        } catch {
            # Continue with next path
        }
    }

    # Remove duplicates based on name
    $uniqueApps = $apps | Group-Object -Property { $_.name } | ForEach-Object { $_.Group[0] }

    return $uniqueApps
}

# ============================================
# System Information
# ============================================

function Get-OSVersion {
    try {
        $os = Get-CimInstance -ClassName Win32_OperatingSystem
        return "$($os.Caption) $($os.Version)"
    } catch {
        return "Windows Unknown"
    }
}

function Get-Hostname {
    return $env:COMPUTERNAME
}

# ============================================
# API Reporting
# ============================================

function Send-Report {
    param (
        [hashtable]$Report
    )

    $url = "$ApiBaseUrl/v1/device-agent/report"

    try {
        $jsonBody = $Report | ConvertTo-Json -Depth 10

        $headers = @{ "Content-Type" = "application/json" }
        if ($ApiKey -ne "") {
            $headers["Authorization"] = "Bearer $ApiKey"
        }

        $response = Invoke-RestMethod -Uri $url -Method Post -Body $jsonBody -Headers $headers
        Write-Host "Report sent successfully. Compliance: $($response.complianceScore)%"
        return $true
    } catch {
        Write-Warning "Failed to send report: $_"
        return $false
    }
}

function Send-DeviceReport {
    $securityStatus = Get-SecurityStatus
    $installedApps = Get-InstalledApps

    $report = @{
        deviceId = $DeviceId
        timestamp = (Get-Date).ToUniversalTime().ToString("o")
        securityStatus = $securityStatus
        installedApps = $installedApps
        osVersion = Get-OSVersion
        hostname = Get-Hostname
    }

    Send-Report -Report $report
}

# ============================================
# Main Loop
# ============================================

function Start-Monitoring {
    Write-Host "======================================"
    Write-Host "Matproof Device Agent for Windows"
    Write-Host "======================================"
    Write-Host "Device ID: $DeviceId"
    Write-Host "API URL: $ApiBaseUrl"
    Write-Host "Check interval: $CheckIntervalSeconds seconds"
    Write-Host "======================================"
    Write-Host ""

    # Initial report
    Write-Host "Sending initial compliance report..."
    Send-DeviceReport

    # Continuous monitoring loop
    while ($true) {
        Start-Sleep -Seconds $CheckIntervalSeconds
        Write-Host "[$(Get-Date)] Sending scheduled compliance report..."
        Send-DeviceReport
    }
}

# ============================================
# Entry Point
# ============================================

Write-Host "Starting Matproof Agent..."
Start-Monitoring
