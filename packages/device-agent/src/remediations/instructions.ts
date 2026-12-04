import type { DeviceCheckType, DevicePlatform } from '../shared/types';

/**
 * Per-check, per-platform guided instructions for users when
 * auto-remediation is not available or as supplementary guidance.
 */

interface InstructionSet {
  description: string;
  steps: string[];
}

/**
 * The installed_apps check is an inventory pulse — there is no per-device
 * remediation. Vulnerability remediation happens per (app, CVE) and is
 * surfaced in the dashboard, not in the tray UI.
 */
const INSTALLED_APPS_INSTRUCTIONS: InstructionSet = {
  description: 'Inventory of installed applications',
  steps: [
    'This check is informational — the agent reports your installed apps to the matproof dashboard',
    'The server matches each app against known CVEs (NVD) and surfaces vulnerable apps in the dashboard',
    'Remediation: keep your installed apps up to date through their normal update flow (Mac App Store, Sparkle auto-update, vendor updaters)',
  ],
};

const MACOS_INSTRUCTIONS: Record<DeviceCheckType, InstructionSet> = {
  screen_lock: {
    description: 'Enable screen lock with a 15-minute timeout',
    steps: [
      'Open System Settings',
      'Go to Lock Screen',
      'Set "Start Screen Saver when inactive" to 15 minutes or less',
      'Set "Require password after screen saver begins or display is turned off" to Immediately',
    ],
  },
  password_policy: {
    description: 'Set a minimum password length of 8 characters',
    steps: [
      'An administrator password will be required to apply this setting',
      'Click "Fix" to set the policy, or apply it manually:',
      'Open Terminal',
      'Run: sudo pwpolicy -setglobalpolicy "minChars=8"',
      'Enter your administrator password when prompted',
    ],
  },
  disk_encryption: {
    description: 'Enable FileVault disk encryption',
    steps: [
      'Open System Settings',
      'Go to Privacy & Security',
      'Scroll down to FileVault',
      'Click "Turn On…"',
      'Choose a recovery method (iCloud account or recovery key)',
      'Your Mac will begin encrypting in the background',
    ],
  },
  antivirus: {
    description: 'Ensure antivirus protection is active',
    steps: [
      'macOS includes XProtect, which is built-in and always active',
      'If this check is failing, ensure your macOS is up to date:',
      'Open System Settings > General > Software Update',
      'Install any available updates',
      'Alternatively, install a third-party antivirus (e.g. CrowdStrike, SentinelOne)',
    ],
  },
  firewall: {
    description: 'Enable the built-in macOS application firewall',
    steps: [
      'Open System Settings',
      'Go to Network > Firewall',
      'Turn the firewall on',
      'Optionally enable "Block all incoming connections" for stricter posture',
    ],
  },
  os_patch_freshness: {
    description: 'Install the latest macOS security updates',
    steps: [
      'Open System Settings > General > Software Update',
      'Install any pending updates (the badge counter is updates available)',
      'Enable "Automatic updates" so future security patches install on their own',
      'A restart is typically required after major updates',
    ],
  },
  av_signature_freshness: {
    description: 'Refresh XProtect (Apple antivirus) definitions',
    steps: [
      'Apple ships XProtect updates automatically — staleness usually means automatic updates are off or the device has been offline',
      'Open System Settings > General > Software Update > "Automatically keep my Mac up to date"',
      'Ensure "Install Security Responses and system files" is enabled',
      'Or trigger a refresh manually in Terminal: sudo softwareupdate --background',
    ],
  },
  backup: {
    description: 'Configure Time Machine backups',
    steps: [
      'Open System Settings > General > Time Machine',
      'Click "Add Backup Disk…" and choose an external drive or Time Capsule',
      'Time Machine will run hourly in the background once a destination is set',
      'For HIPAA / PCI workloads, prefer an encrypted backup destination',
    ],
  },
  mdm_enrollment: {
    description: 'Enrol in your organisation\'s MDM',
    steps: [
      'MDM enrolment is typically set up by your IT administrator',
      'On macOS, an enrolment profile is delivered through Apple Business Manager (DEP/ABM) or via Settings > General > Device Management',
      'Open System Settings > Privacy & Security > Profiles to confirm the profile installed',
      'If your organisation does not use MDM, this check is informational and the framework UI hides it for non-applicable controls',
    ],
  },
  idle_lock_verified: {
    description: 'Tighten the idle-lock policy',
    steps: [
      'Open System Settings > Lock Screen',
      'Set "Start Screen Saver when inactive" to 5 minutes or less',
      'Set "Require password after screen saver begins or display is turned off" to "Immediately"',
      'A policy that requires a password "after 5 seconds" still passes the basic Screen Lock check but fails this stricter behavioural check',
    ],
  },
  installed_apps: INSTALLED_APPS_INSTRUCTIONS,
};

const LINUX_INSTRUCTIONS: Record<DeviceCheckType, InstructionSet> = {
  screen_lock: {
    description: 'Enable screen lock with a 15-minute timeout',
    steps: [
      'GNOME: Open Settings > Privacy > Screen Lock',
      'Set "Blank Screen Delay" to 15 minutes or less',
      'Enable "Automatic Screen Lock"',
      'Set "Automatic Screen Lock Delay" to immediately',
      'KDE: Open System Settings > Workspace Behavior > Screen Locking',
      'Set "Lock screen automatically after" to 15 minutes or less',
    ],
  },
  password_policy: {
    description: 'Set a minimum password length of 8 characters',
    steps: [
      'An administrator password will be required to apply this setting',
      'Click "Fix" to set the policy, or apply it manually:',
      'Open a terminal',
      'Run: sudo sed -i "s/^PASS_MIN_LEN.*/PASS_MIN_LEN\\t8/" /etc/login.defs',
      'Optionally install pam_pwquality: sudo apt install libpam-pwquality',
      'Configure minlen=8 in /etc/security/pwquality.conf',
    ],
  },
  disk_encryption: {
    description: 'Enable LUKS disk encryption',
    steps: [
      'LUKS encryption must be set up during OS installation',
      'Back up all important data before proceeding',
      'Reinstall your Linux distribution and select "Encrypt the new installation" during setup',
      'Choose a strong passphrase for the encryption',
      'Store the recovery key in a safe location',
      'Note: It is not possible to encrypt an existing root partition without reinstalling',
    ],
  },
  antivirus: {
    description: 'Install antivirus or security software',
    steps: [
      'Install ClamAV: sudo apt install clamav clamav-daemon (Debian/Ubuntu)',
      'Or: sudo dnf install clamav clamd (Fedora/RHEL)',
      'Start the service: sudo systemctl enable --now clamav-daemon',
      'Update virus definitions: sudo freshclam',
      'Alternatively, ensure AppArmor or SELinux is in enforcing mode:',
      'AppArmor: sudo aa-enforce /etc/apparmor.d/*',
      'SELinux: sudo setenforce 1',
    ],
  },
  firewall: {
    description: 'Enable a host firewall (ufw / firewalld)',
    steps: [
      'Debian/Ubuntu: sudo ufw enable',
      'Fedora/RHEL: sudo systemctl enable --now firewalld',
      'Set a default-deny policy: sudo ufw default deny incoming',
      'Allow only the ports you actually need (e.g. sudo ufw allow ssh)',
    ],
  },
  os_patch_freshness: {
    description: 'Install pending package security updates',
    steps: [
      'Debian/Ubuntu: sudo apt update && sudo apt upgrade -y',
      'Fedora/RHEL: sudo dnf upgrade --refresh -y',
      'Enable unattended-upgrades on Debian/Ubuntu for automatic security patches',
      'Reboot if the kernel was updated',
    ],
  },
  av_signature_freshness: {
    description: 'Refresh antivirus signatures',
    steps: [
      'ClamAV: sudo freshclam',
      'Ensure clamav-freshclam is enabled: sudo systemctl enable --now clamav-freshclam',
      'For SELinux/AppArmor, no signature concept applies — this check is informational on those systems',
    ],
  },
  backup: {
    description: 'Configure regular system backups',
    steps: [
      'Choose a backup tool (restic, borgbackup, Timeshift, Deja Dup)',
      'Schedule it via systemd timer or cron',
      'Verify a backup completes successfully at least once a week',
      'Encrypt the backup destination — most tools have this built in (restic, borg)',
    ],
  },
  mdm_enrollment: {
    description: 'Linux MDM enrolment is org-specific',
    steps: [
      'Most Linux fleets are managed via configuration tools (Ansible, Salt, Puppet) rather than Apple-style MDM',
      'Check with your IT administrator whether your distribution has an enrolment expectation',
      'For frameworks that mandate "managed device", document the configuration management approach in policy',
    ],
  },
  idle_lock_verified: {
    description: 'Tighten the idle-lock policy',
    steps: [
      'GNOME: Settings > Privacy > Screen Lock — set delay to 5 minutes or less, "Automatic Screen Lock" on',
      'KDE: System Settings > Workspace Behavior > Screen Locking — same idea',
      'Verify the lock is required immediately, not after a grace period',
    ],
  },
  installed_apps: INSTALLED_APPS_INSTRUCTIONS,
};

const WINDOWS_INSTRUCTIONS: Record<DeviceCheckType, InstructionSet> = {
  screen_lock: {
    description: 'Enable screen lock with a 15-minute timeout',
    steps: [
      'Open Settings (Win + I)',
      'Go to System > Power & battery (or Power)',
      'Under "Screen and sleep", set "When plugged in, turn off my screen after" to 15 minutes or less',
      'Then go to Accounts > Sign-in options',
      'Under "If you\'ve been away, when should Windows require you to sign in again?", select "When PC wakes up from sleep"',
    ],
  },
  password_policy: {
    description: 'Set a minimum password length of 8 characters',
    steps: [
      'A UAC (admin) prompt will appear to apply this setting',
      'Click "Fix (Admin)" to set the policy, or apply it manually:',
      'Press Win + X and select "Terminal (Admin)"',
      'Run: net accounts /minpwlen:8',
      'The policy will take effect immediately',
    ],
  },
  disk_encryption: {
    description: 'Enable device encryption',
    steps: [
      'Open Settings (Win + I) and search for "Device encryption"',
      'If found: turn on "Device encryption" and follow the prompts',
      'If not found: your device may need Windows 11 Pro for BitLocker, or your hardware may not support encryption (TPM 2.0 + Secure Boot required)',
      'To check: go to Settings > System > About and verify your Windows edition',
      'Windows 11 Pro: search for "Manage BitLocker" in the Start menu, then click "Turn on BitLocker" for the C: drive',
      'To enable TPM/Secure Boot: restart your PC, enter BIOS/UEFI settings (usually Del or F2 at boot), and enable TPM and Secure Boot',
    ],
  },
  antivirus: {
    description: 'Ensure antivirus protection is active',
    steps: [
      'Open Settings (Win + I)',
      'Go to Privacy & security > Windows Security',
      'Click "Open Windows Security"',
      'Go to "Virus & threat protection"',
      'Ensure "Real-time protection" is turned on',
      'If a third-party antivirus is installed, ensure it is active and up to date',
    ],
  },
  firewall: {
    description: 'Enable Windows Defender Firewall',
    steps: [
      'Open Settings (Win + I) > Privacy & security > Windows Security',
      'Click "Firewall & network protection"',
      'Ensure the firewall is on for Domain, Private, and Public networks',
      'Click each profile and turn the firewall on if it is off',
    ],
  },
  os_patch_freshness: {
    description: 'Install pending Windows Updates',
    steps: [
      'Open Settings (Win + I) > Windows Update',
      'Click "Check for updates"',
      'Install any pending security and quality updates',
      'Restart when prompted',
    ],
  },
  av_signature_freshness: {
    description: 'Refresh Windows Defender signatures',
    steps: [
      'Open Windows Security > Virus & threat protection',
      'Under "Virus & threat protection updates", click "Check for updates"',
      'Or in PowerShell (admin): Update-MpSignature',
      'Confirm "Last update" is recent under "Virus & threat protection updates"',
    ],
  },
  backup: {
    description: 'Configure Windows Backup or File History',
    steps: [
      'Open Settings (Win + I) > Accounts > Windows Backup',
      'Turn on Folder backup (OneDrive) for Documents, Pictures, Desktop',
      'For full system backup, use Control Panel > Backup and Restore (Windows 7) → set up backup',
      'Verify the backup completes weekly',
    ],
  },
  mdm_enrollment: {
    description: 'Enrol the device in Intune / Azure AD',
    steps: [
      'Open Settings (Win + I) > Accounts > Access work or school',
      'Click "Connect" and sign in with your work account to enrol',
      'In PowerShell, confirm enrolment with: dsregcmd /status',
      'If your organisation does not use MDM, this check is informational',
    ],
  },
  idle_lock_verified: {
    description: 'Tighten the idle-lock policy',
    steps: [
      'Open Settings (Win + I) > Personalization > Lock screen > Screen saver settings',
      'Set wait time to 5 minutes or less and tick "On resume, display logon screen"',
      'Then Settings > Accounts > Sign-in options — set "If you have been away" to "When PC wakes up"',
    ],
  },
  installed_apps: INSTALLED_APPS_INSTRUCTIONS,
};

/**
 * Returns the guided instructions for a specific check on a specific platform.
 */
export function getInstructions(
  platform: DevicePlatform,
  checkType: DeviceCheckType,
): InstructionSet {
  const platformMap: Record<DevicePlatform, Record<DeviceCheckType, InstructionSet>> = {
    macos: MACOS_INSTRUCTIONS,
    linux: LINUX_INSTRUCTIONS,
    windows: WINDOWS_INSTRUCTIONS,
  };
  return platformMap[platform][checkType];
}
