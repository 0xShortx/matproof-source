/**
 * Jira Project Permissions Check
 *
 * Verifies that project permission schemes are not overly permissive
 * by checking for security levels on projects. DORA requires
 * role-based access controls across ICT systems.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';

interface JiraProject {
  id: string;
  key: string;
  name: string;
  projectTypeKey: string;
  isPrivate: boolean;
  self: string;
}

interface JiraProjectSearchResponse {
  values: JiraProject[];
  maxResults: number;
  total: number;
  isLast: boolean;
}

interface JiraSecurityLevel {
  id: string;
  name: string;
  description: string;
  self: string;
}

interface JiraSecurityLevelsResponse {
  levels: JiraSecurityLevel[];
}

export const projectPermissionsCheck: IntegrationCheck = {
  id: 'project_permissions',
  name: 'Project Permission Review',
  description:
    'Check Jira project permission schemes for overly permissive access configurations',
  taskMapping: TASK_TEMPLATES.rolebasedAccessControls,
  defaultSeverity: 'medium',

  run: async (ctx) => {
    const instanceUrl = ctx.credentials.instanceUrl;
    const email = ctx.credentials.email;
    const apiToken = ctx.credentials.apiToken;

    if (!instanceUrl || !email || !apiToken) {
      ctx.fail({
        title: 'Jira credentials not configured',
        description:
          'Instance URL, email, or API token is missing for the Jira integration.',
        resourceType: 'integration',
        resourceId: 'jira',
        severity: 'high',
        remediation:
          'Open the integration settings and provide your Jira instance URL, email, and API token.',
      });
      return;
    }

    ctx.log('Starting Jira project permissions check');

    const authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`;
    const headers = {
      Authorization: authHeader,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };

    // Fetch projects
    let projects: JiraProject[];
    try {
      const response = await ctx.fetch<JiraProjectSearchResponse>(
        `${instanceUrl}/rest/api/3/project/search?maxResults=50`,
        { headers },
      );
      projects = response.values || [];
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch Jira projects',
        description: `Could not retrieve projects from Jira: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'jira',
        severity: 'high',
        remediation:
          'Verify the Jira instance URL is correct and the API token has the "Browse projects" permission.',
        evidence: { error: errorMsg },
      });
      return;
    }

    ctx.log(`Found ${projects.length} projects`);

    if (projects.length === 0) {
      ctx.pass({
        title: 'No projects found',
        description: 'No projects were found in Jira to check permissions.',
        resourceType: 'organization',
        resourceId: 'jira',
        evidence: { projectCount: 0 },
      });
      return;
    }

    // Check security levels for each project
    for (const project of projects) {
      let securityLevels: JiraSecurityLevel[];
      try {
        const response = await ctx.fetch<JiraSecurityLevelsResponse>(
          `${instanceUrl}/rest/api/3/project/${project.key}/securitylevel`,
          { headers },
        );
        securityLevels = response.levels || [];
      } catch {
        // 404 means no security scheme configured
        securityLevels = [];
      }

      if (securityLevels.length > 0) {
        ctx.pass({
          title: `Security levels configured for ${project.name}`,
          description: `Project "${project.name}" (${project.key}) has ${securityLevels.length} security level(s) configured, providing granular access control.`,
          resourceType: 'project',
          resourceId: project.key,
          evidence: {
            projectId: project.id,
            projectKey: project.key,
            projectName: project.name,
            isPrivate: project.isPrivate,
            securityLevels: securityLevels.map((sl) => ({
              id: sl.id,
              name: sl.name,
              description: sl.description,
            })),
            checkedAt: new Date().toISOString(),
          },
        });
      } else {
        ctx.fail({
          title: `No security levels on ${project.name}`,
          description: `Project "${project.name}" (${project.key}) has no issue security levels configured. Without security levels, all project members can see all issues, which may violate least-privilege access requirements under DORA.`,
          resourceType: 'project',
          resourceId: project.key,
          severity: project.isPrivate ? 'low' : 'medium',
          remediation: `1. Go to Jira > Project Settings > ${project.name} > Issue security\n2. Configure a security scheme with appropriate levels\n3. Assign security levels to sensitive issues\n4. Review the project permission scheme to ensure least-privilege access`,
          evidence: {
            projectId: project.id,
            projectKey: project.key,
            projectName: project.name,
            isPrivate: project.isPrivate,
            projectType: project.projectTypeKey,
            securityLevels: [],
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    ctx.log('Jira project permissions check complete');
  },
};
