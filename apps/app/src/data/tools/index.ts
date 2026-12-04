import { getAuditTools } from './audit';
import { getComplianceTools } from './compliance';
import { getControlTools } from './controls';
import { getIncidentTools } from './incidents';
import { getNavigationTools } from './navigation';
import { getOrganizationTools } from './organization';
import { getPolicyTools } from './policies';
import { getRiskTools } from './risks-tool';
import { getTaskTools } from './tasks';
import { getUserTools } from './user';
import { getVendorTools } from './vendors';

export const tools = {
  ...getOrganizationTools(),
  ...getPolicyTools(),
  ...getRiskTools(),
  ...getUserTools(),
  ...getComplianceTools(),
  ...getTaskTools(),
  ...getControlTools(),
  ...getVendorTools(),
  ...getIncidentTools(),
  ...getAuditTools(),
  ...getNavigationTools(),
};
