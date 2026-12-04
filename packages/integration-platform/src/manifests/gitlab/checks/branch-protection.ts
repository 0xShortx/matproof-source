/**
 * GitLab Branch Protection Check
 *
 * Verifies that projects have protected branches configured
 * to enforce merge request workflows and prevent direct pushes.
 * Maps to DORA code change management requirements.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';

interface GitLabProject {
  id: number;
  name: string;
  path_with_namespace: string;
  default_branch: string;
  web_url: string;
  archived: boolean;
}

interface GitLabProtectedBranch {
  id: number;
  name: string;
  push_access_levels: { access_level: number; access_level_description: string }[];
  merge_access_levels: { access_level: number; access_level_description: string }[];
  allow_force_push: boolean;
  code_owner_approval_required: boolean;
}

export const branchProtectionCheck: IntegrationCheck = {
  id: 'branch_protection',
  name: 'Branch Protection Enabled',
  description:
    'Verify that default branches have protection rules configured on GitLab projects',
  taskMapping: TASK_TEMPLATES.codeChanges,
  defaultSeverity: 'high',

  run: async (ctx) => {
    const instanceUrl = ctx.credentials.instanceUrl || 'https://gitlab.com';
    const baseApiUrl = `${instanceUrl.replace(/\/$/, '')}/api/v4`;

    ctx.log('Starting GitLab branch protection check');

    // Fetch projects the user is a member of
    let projects: GitLabProject[];
    try {
      projects = await ctx.fetch<GitLabProject[]>(
        `${baseApiUrl}/projects?membership=true&per_page=20`,
      );
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch GitLab projects',
        description: `Could not retrieve projects from GitLab: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'gitlab',
        severity: 'high',
        remediation:
          'Verify the Personal Access Token has the read_api scope and the instance URL is correct.',
        evidence: { error: errorMsg },
      });
      return;
    }

    // Filter out archived projects
    const activeProjects = projects.filter((p) => !p.archived);
    ctx.log(`Found ${projects.length} projects, ${activeProjects.length} active`);

    if (activeProjects.length === 0) {
      ctx.pass({
        title: 'No active projects found',
        description: 'No active GitLab projects were found to check branch protection.',
        resourceType: 'organization',
        resourceId: 'gitlab',
        evidence: { totalProjects: projects.length, activeProjects: 0 },
      });
      return;
    }

    // Check each project for protected branches
    for (const project of activeProjects) {
      const defaultBranch = project.default_branch;

      if (!defaultBranch) {
        ctx.warn(`Project ${project.path_with_namespace} has no default branch`);
        continue;
      }

      let protectedBranches: GitLabProtectedBranch[];
      try {
        protectedBranches = await ctx.fetch<GitLabProtectedBranch[]>(
          `${baseApiUrl}/projects/${project.id}/protected_branches`,
        );
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        ctx.warn(
          `Could not fetch protected branches for ${project.path_with_namespace}: ${errorMsg}`,
        );
        ctx.fail({
          title: `Cannot check branch protection on ${project.name}`,
          description: `Could not retrieve protected branches for project "${project.path_with_namespace}".`,
          resourceType: 'repository',
          resourceId: project.path_with_namespace,
          severity: 'medium',
          remediation:
            'Ensure the access token has Maintainer-level access to this project.',
          evidence: { projectId: project.id, error: errorMsg },
        });
        continue;
      }

      // Check if the default branch is protected
      const defaultBranchProtection = protectedBranches.find(
        (pb) => pb.name === defaultBranch || pb.name === '*',
      );

      if (defaultBranchProtection) {
        const allowsForce = defaultBranchProtection.allow_force_push;

        if (allowsForce) {
          ctx.fail({
            title: `Force push allowed on ${project.name}/${defaultBranch}`,
            description: `The default branch "${defaultBranch}" on "${project.path_with_namespace}" is protected but allows force push, which can bypass code review.`,
            resourceType: 'repository',
            resourceId: project.path_with_namespace,
            severity: 'high',
            remediation: `1. Go to ${project.web_url}/-/settings/repository\n2. Expand "Protected branches"\n3. Edit the protection for "${defaultBranch}"\n4. Disable "Allowed to force push"`,
            evidence: {
              projectId: project.id,
              defaultBranch,
              protectedBranch: defaultBranchProtection,
              allProtectedBranches: protectedBranches,
              checkedAt: new Date().toISOString(),
            },
          });
        } else {
          ctx.pass({
            title: `Branch protection enabled on ${project.name}`,
            description: `Default branch "${defaultBranch}" on "${project.path_with_namespace}" is protected.`,
            resourceType: 'repository',
            resourceId: project.path_with_namespace,
            evidence: {
              projectId: project.id,
              defaultBranch,
              protectedBranch: defaultBranchProtection,
              allProtectedBranches: protectedBranches,
              checkedAt: new Date().toISOString(),
            },
          });
        }
      } else {
        ctx.fail({
          title: `No branch protection on ${project.name}`,
          description: `Default branch "${defaultBranch}" on "${project.path_with_namespace}" has no protection rules. Direct pushes and force pushes are permitted.`,
          resourceType: 'repository',
          resourceId: project.path_with_namespace,
          severity: 'high',
          remediation: `1. Go to ${project.web_url}/-/settings/repository\n2. Expand "Protected branches"\n3. Add "${defaultBranch}" as a protected branch\n4. Set "Allowed to merge" to "Maintainers" or a specific role\n5. Set "Allowed to push" to "No one" to enforce merge requests`,
          evidence: {
            projectId: project.id,
            defaultBranch,
            protectedBranches: protectedBranches.map((pb) => ({
              name: pb.name,
              allow_force_push: pb.allow_force_push,
            })),
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    ctx.log('GitLab branch protection check complete');
  },
};
