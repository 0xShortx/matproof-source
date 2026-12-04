/**
 * Microsoft Entra ID Types
 */

export interface EntraIdUser {
  id: string;
  displayName: string;
  userPrincipalName: string;
  mail: string | null;
  accountEnabled: boolean;
  createdDateTime: string;
  lastSignInDateTime?: string;
  userType: 'Member' | 'Guest';
  assignedLicenses: { skuId: string }[];
  mfaDetail?: {
    authDetail: string;
    authMethod: string;
  };
}

export interface EntraIdConditionalAccessPolicy {
  id: string;
  displayName: string;
  state: 'enabled' | 'disabled' | 'enabledForReportingButNotEnforced';
  conditions: {
    users: {
      includeUsers: string[];
      excludeUsers: string[];
      includeGroups: string[];
      excludeGroups: string[];
    };
    applications: {
      includeApplications: string[];
      excludeApplications: string[];
    };
    locations?: {
      includeLocations: string[];
      excludeLocations: string[];
    };
  };
  grantControls: {
    operator: 'AND' | 'OR';
    builtInControls: string[];
  } | null;
  sessionControls: {
    signInFrequency?: {
      value: number;
      type: 'days' | 'hours';
      isEnabled: boolean;
    };
    persistentBrowser?: {
      mode: 'always' | 'never';
      isEnabled: boolean;
    };
  } | null;
  createdDateTime: string;
  modifiedDateTime: string;
}
