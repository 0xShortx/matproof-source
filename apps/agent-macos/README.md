# Matproof Device Agent

Cross-platform device monitoring agent for security compliance.

## Overview

The Matproof Device Agent monitors device security compliance and reports to the Matproof backend API.

**Features:**
- Security compliance monitoring (firewall, encryption, updates, screen lock)
- Software inventory tracking
- Automatic reporting to Matproof backend
- Background daemon/service
- Support for macOS and Windows

## Download

| Platform | Download Link |
|----------|--------------|
| macOS | `https://downloads.matproof.com/agent/v1.0.0/matproof-agent-macos.dmg` |
| Windows | `https://downloads.matproof.com/agent/v1.0.0/matproof-agent-windows.exe` |

Or download from your Matproof dashboard under **People > Devices > Download Agent**.

## macOS Agent

### Prerequisites
- macOS 10.14+
- Xcode 15+
- Swift 5.9+

### Build Instructions

```bash
cd apps/agent-macos

# Compile the agent
swiftc MatproofAgent.swift -o matproof-agent

# Run in foreground (for testing)
./matproof-agent https://api.matproof.com

# Build as background daemon (requires code signing)
swift build -c release
```

### Install as Service

```bash
# Copy to system
sudo cp matproof-agent /usr/local/bin/

# Create launchd plist
sudo tee /Library/LaunchDaemons/com.matproof.agent.plist << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.matproof.agent</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/matproof-agent</string>
        <string>https://api.matproof.com</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/var/log/matproof-agent.log</string>
    <key>StandardErrorPath</key>
    <string>/var/log/matproof-agent.error.log</string>
</dict>
</plist>
EOF

# Load the service
sudo launchctl load /Library/LaunchDaemons/com.matproof.agent.plist
```

### Distribution

```bash
# Create DMG for distribution
hdiutil create -volname "Matproof Agent" -srcfolder matproof-agent -ov -format UDZO matproof-agent.dmg

# Sign the binary (requires Apple Developer account)
codesign --sign "Developer ID Application: Your Name" --force --options runtime matproof-agent

# Notarize (requires Apple Developer account)
xcrun altool --notarize-app --primary-bundle-id "com.matproof.agent" --username "your@email.com" --password "app-specific-password" --file matproof-agent.dmg
```

## Backend API

The agent reports to `/api/device/report` with the following data:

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
      "name": "Chrome",
      "path": "/Applications/Google Chrome.app",
      "version": "120.0.6099.129"
    }
  ],
  "osVersion": "14.2.1",
  "hostname": "macbook-pro"
}
```

## Windows Agent (Coming Soon)

Plan to use C#/.NET for Windows support.

## Security

- All API calls use HTTPS
- Device ID is unique per installation
- No sensitive data collected (only compliance status)
- Code signing required for distribution

## Next Steps

1. [ ] Build and test macOS agent
2. [ ] Create Windows agent
3. [ ] Add to CI/CD pipeline
4. [ ] Upload to S3 for distribution
5. [ ] Update portal download links
