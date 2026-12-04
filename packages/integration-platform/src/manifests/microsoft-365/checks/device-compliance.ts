/**
 * Microsoft 365 Device Compliance Check
 *
 * Verifies that Intune device compliance policies exist to ensure
 * managed devices meet security requirements. DORA requires
 * secure device management for ICT systems.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';
import type { M365DeviceCompliancePolicy } from '../types';

interface CompliancePoliciesResponse {
  value: M365DeviceCompliancePolicy[];
  '@odata.nextLink'?: string;
}

export const deviceComplianceCheck: IntegrationCheck = {
  id: 'device_compliance',
  name: 'Device Compliance Policies',
  description:
    'Verify that Intune device compliance policies are configured for secure device management',
  taskMapping: TASK_TEMPLATES.secureDevices,
  defaultSeverity: 'high',

  run: async (ctx) => {
    ctx.log('Starting Microsoft 365 device compliance check');

    // Fetch device compliance policies
    let policies: M365DeviceCompliancePolicy[];
    try {
      const response = await ctx.fetch<CompliancePoliciesResponse>(
        '/deviceManagement/deviceCompliancePolicies',
      );
      policies = response.value || [];
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch device compliance policies',
        description: `Could not retrieve device compliance policies from Microsoft Graph: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'microsoft-365',
        severity: 'high',
        remediation:
          'Verify the OAuth connection has DeviceManagementConfiguration.Read.All permissions and that Microsoft Intune is configured for your tenant.',
        evidence: { error: errorMsg },
      });
      return;
    }

    ctx.log(`Found ${policies.length} device compliance policies`);

    if (policies.length === 0) {
      ctx.fail({
        title: 'No device compliance policies configured',
        description:
          'No Intune device compliance policies exist. DORA requires organizations to ensure ICT devices meet minimum security standards.',
        resourceType: 'organization',
        resourceId: 'microsoft-365',
        severity: 'high',
        remediation:
          '1. Go to Microsoft Intune admin center (https://intune.microsoft.com)\n2. Navigate to Devices > Compliance policies\n3. Create policies for each platform (Windows, macOS, iOS, Android)\n4. Configure requirements such as encryption, password complexity, and firewall\n5. Assign policies to user/device groups',
        evidence: {
          policyCount: 0,
          checkedAt: new Date().toISOString(),
        },
      });
      return;
    }

    // Analyze each policy
    for (const policy of policies) {
      const securityFeatures: string[] = [];
      if (policy.passwordRequired) securityFeatures.push('password required');
      if (policy.storageRequireEncryption) securityFeatures.push('storage encryption');
      if (policy.firewallEnabled) securityFeatures.push('firewall');
      if (policy.bitLockerEnabled) securityFeatures.push('BitLocker');
      if (policy.secureBootEnabled) securityFeatures.push('secure boot');
      if (policy.deviceThreatProtectionEnabled)
        securityFeatures.push('threat protection');

      const hasStrongRequirements = securityFeatures.length >= 2;

      if (hasStrongRequirements) {
        ctx.pass({
          title: `Compliance policy active: ${policy.displayName}`,
          description: `Device compliance policy "${policy.displayName}" (${policy.platformType}) enforces: ${securityFeatures.join(', ')}.`,
          resourceType: 'policy',
          resourceId: policy.id,
          evidence: {
            policyId: policy.id,
            displayName: policy.displayName,
            description: policy.description,
            platformType: policy.platformType,
            version: policy.version,
            securityFeatures,
            passwordRequired: policy.passwordRequired,
            passwordMinimumLength: policy.passwordMinimumLength,
            storageRequireEncryption: policy.storageRequireEncryption,
            firewallEnabled: policy.firewallEnabled,
            bitLockerEnabled: policy.bitLockerEnabled,
            secureBootEnabled: policy.secureBootEnabled,
            deviceThreatProtectionEnabled: policy.deviceThreatProtectionEnabled,
            deviceThreatProtectionRequiredSecurityLevel:
              policy.deviceThreatProtectionRequiredSecurityLevel,
            createdDateTime: policy.createdDateTime,
            lastModifiedDateTime: policy.lastModifiedDateTime,
            checkedAt: new Date().toISOString(),
          },
        });
      } else {
        ctx.fail({
          title: `Weak compliance policy: ${policy.displayName}`,
          description: `Device compliance policy "${policy.displayName}" (${policy.platformType}) has limited security requirements (${securityFeatures.length > 0 ? securityFeatures.join(', ') : 'none'}). Consider enabling additional security features.`,
          resourceType: 'policy',
          resourceId: policy.id,
          severity: 'medium',
          remediation: `1. Go to Microsoft Intune admin center > Devices > Compliance policies\n2. Edit policy "${policy.displayName}"\n3. Enable additional requirements such as:\n   - Require a password with minimum length\n   - Require storage encryption\n   - Enable firewall\n   - Enable BitLocker (Windows) or FileVault (macOS)\n   - Enable device threat protection`,
          evidence: {
            policyId: policy.id,
            displayName: policy.displayName,
            platformType: policy.platformType,
            currentFeatures: securityFeatures,
            passwordRequired: policy.passwordRequired,
            storageRequireEncryption: policy.storageRequireEncryption,
            firewallEnabled: policy.firewallEnabled,
            bitLockerEnabled: policy.bitLockerEnabled,
            secureBootEnabled: policy.secureBootEnabled,
            deviceThreatProtectionEnabled: policy.deviceThreatProtectionEnabled,
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    // Check platform coverage
    const platforms = [...new Set(policies.map((p) => p.platformType))];
    const allPlatforms = ['windows10', 'macOS', 'iOS', 'android'];
    const missingPlatforms = allPlatforms.filter((p) => !platforms.includes(p as M365DeviceCompliancePolicy['platformType']));

    ctx.pass({
      title: 'Device compliance policy coverage summary',
      description: `${policies.length} compliance policy(ies) covering platforms: ${platforms.join(', ')}${missingPlatforms.length > 0 ? `. Missing coverage for: ${missingPlatforms.join(', ')}` : '.'}`,
      resourceType: 'organization',
      resourceId: 'microsoft-365',
      evidence: {
        totalPolicies: policies.length,
        coveredPlatforms: platforms,
        missingPlatforms,
        policies: policies.map((p) => ({
          id: p.id,
          displayName: p.displayName,
          platformType: p.platformType,
          version: p.version,
        })),
        checkedAt: new Date().toISOString(),
      },
    });

    ctx.log('Microsoft 365 device compliance check complete');
  },
};
