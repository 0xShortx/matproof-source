/**
 * Microsoft 365 Types
 */

export interface M365DeviceCompliancePolicy {
  id: string;
  displayName: string;
  description: string | null;
  createdDateTime: string;
  lastModifiedDateTime: string;
  version: number;
  platformType:
    | 'android'
    | 'androidForWork'
    | 'iOS'
    | 'macOS'
    | 'windows10'
    | 'windowsPhone81';
  passwordRequired: boolean;
  passwordMinimumLength: number | null;
  storageRequireEncryption: boolean;
  firewallEnabled: boolean;
  bitLockerEnabled: boolean;
  secureBootEnabled: boolean;
  deviceThreatProtectionEnabled: boolean;
  deviceThreatProtectionRequiredSecurityLevel:
    | 'unavailable'
    | 'secured'
    | 'low'
    | 'medium'
    | 'high'
    | 'notSet';
  scheduledActionsForRule: {
    ruleName: string;
    scheduledActionConfigurations: {
      actionType: 'noAction' | 'notification' | 'block' | 'retire' | 'wipe';
      gracePeriodHours: number;
    }[];
  }[];
}

export interface M365SecurityEvent {
  id: string;
  activityGroupName: string | null;
  assignedTo: string | null;
  category: string;
  closedDateTime: string | null;
  createdDateTime: string;
  description: string | null;
  eventDateTime: string;
  lastModifiedDateTime: string;
  severity: 'unknown' | 'informational' | 'low' | 'medium' | 'high';
  status: 'unknown' | 'newAlert' | 'inProgress' | 'resolved' | 'dismissed';
  title: string;
  vendorInformation: {
    provider: string;
    vendor: string;
    providerVersion: string | null;
    subProvider: string | null;
  };
  userStates: {
    accountName: string | null;
    emailRole: 'unknown' | 'sender' | 'recipient';
    userPrincipalName: string | null;
    riskScore: string | null;
  }[];
  hostStates: {
    fqdn: string | null;
    netBiosName: string | null;
    os: string | null;
    privateIpAddress: string | null;
    publicIpAddress: string | null;
    riskScore: string | null;
  }[];
}
