/**
 * GitLab Dependency Scanning Check
 *
 * Verifies that projects have dependency scanning enabled
 * by checking recent pipeline jobs for dependency scanning stages.
 * DORA requires secure code practices including dependency management.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';

interface GitLabProject {
  id: number;
  name: string;
  path_with_namespace: string;
  web_url: string;
  archived: boolean;
}

interface GitLabPipeline {
  id: number;
  status: string;
  ref: string;
  sha: string;
  web_url: string;
  created_at: string;
  updated_at: string;
}

interface GitLabJob {
  id: number;
  name: string;
  stage: string;
  status: string;
  pipeline: { id: number };
  web_url: string;
  created_at: string;
}

export const dependencyScanningCheck: IntegrationCheck = {
  id: 'dependency_scanning',
  name: 'Dependency Scanning Enabled',
  description:
    'Verify that dependency scanning is enabled in GitLab CI/CD pipelines for secure code practices',
  taskMapping: TASK_TEMPLATES.secureCode,
  defaultSeverity: 'medium',

  run: async (ctx) => {
    const instanceUrl = ctx.credentials.instanceUrl || 'https://gitlab.com';
    const baseApiUrl = `${instanceUrl.replace(/\/$/, '')}/api/v4`;

    ctx.log('Starting GitLab dependency scanning check');

    // Fetch projects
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

    const activeProjects = projects.filter((p) => !p.archived);
    ctx.log(`Found ${activeProjects.length} active projects`);

    if (activeProjects.length === 0) {
      ctx.pass({
        title: 'No active projects found',
        description:
          'No active GitLab projects were found to check dependency scanning.',
        resourceType: 'organization',
        resourceId: 'gitlab',
        evidence: { totalProjects: projects.length, activeProjects: 0 },
      });
      return;
    }

    // Job names that indicate dependency scanning
    const scanningJobPatterns = [
      'dependency_scanning',
      'dependency-scanning',
      'gemnasium',
      'retire-js',
      'bundler-audit',
      'sast',
      'container_scanning',
      'container-scanning',
      'license_scanning',
      'license-scanning',
    ];

    for (const project of activeProjects) {
      // Fetch recent pipelines
      let pipelines: GitLabPipeline[];
      try {
        pipelines = await ctx.fetch<GitLabPipeline[]>(
          `${baseApiUrl}/projects/${project.id}/pipelines?per_page=5`,
        );
      } catch {
        ctx.warn(`Could not fetch pipelines for ${project.path_with_namespace}`);
        ctx.fail({
          title: `Cannot check pipelines for ${project.name}`,
          description: `Could not retrieve CI/CD pipelines for project "${project.path_with_namespace}".`,
          resourceType: 'repository',
          resourceId: project.path_with_namespace,
          severity: 'low',
          remediation:
            'Ensure the access token has read_api scope and the project has CI/CD pipelines configured.',
          evidence: { projectId: project.id },
        });
        continue;
      }

      if (pipelines.length === 0) {
        ctx.fail({
          title: `No CI/CD pipelines on ${project.name}`,
          description: `Project "${project.path_with_namespace}" has no recent CI/CD pipelines. Dependency scanning requires an active CI/CD configuration.`,
          resourceType: 'repository',
          resourceId: project.path_with_namespace,
          severity: 'medium',
          remediation: `1. Go to ${project.web_url}/-/ci/editor\n2. Create a .gitlab-ci.yml file\n3. Include the dependency scanning template:\n   include:\n     - template: Security/Dependency-Scanning.gitlab-ci.yml`,
          evidence: {
            projectId: project.id,
            pipelineCount: 0,
            checkedAt: new Date().toISOString(),
          },
        });
        continue;
      }

      // Check jobs in the most recent pipelines for dependency scanning
      let hasDependencyScanning = false;
      const scanningJobs: GitLabJob[] = [];

      for (const pipeline of pipelines) {
        let jobs: GitLabJob[];
        try {
          jobs = await ctx.fetch<GitLabJob[]>(
            `${baseApiUrl}/projects/${project.id}/pipelines/${pipeline.id}/jobs?per_page=100`,
          );
        } catch {
          ctx.warn(
            `Could not fetch jobs for pipeline ${pipeline.id} on ${project.path_with_namespace}`,
          );
          continue;
        }

        const matchingJobs = jobs.filter((job) =>
          scanningJobPatterns.some(
            (pattern) =>
              job.name.toLowerCase().includes(pattern) ||
              job.stage.toLowerCase().includes(pattern),
          ),
        );

        if (matchingJobs.length > 0) {
          hasDependencyScanning = true;
          scanningJobs.push(...matchingJobs);
          break; // Found in at least one pipeline, that's sufficient
        }
      }

      if (hasDependencyScanning) {
        ctx.pass({
          title: `Dependency scanning active on ${project.name}`,
          description: `Project "${project.path_with_namespace}" has dependency scanning jobs in its CI/CD pipeline.`,
          resourceType: 'repository',
          resourceId: project.path_with_namespace,
          evidence: {
            projectId: project.id,
            scanningJobs: scanningJobs.map((j) => ({
              name: j.name,
              stage: j.stage,
              status: j.status,
              pipelineId: j.pipeline.id,
              createdAt: j.created_at,
            })),
            pipelinesChecked: pipelines.length,
            checkedAt: new Date().toISOString(),
          },
        });
      } else {
        ctx.fail({
          title: `No dependency scanning on ${project.name}`,
          description: `Project "${project.path_with_namespace}" does not appear to have dependency scanning enabled in its CI/CD pipeline. DORA requires proactive vulnerability management.`,
          resourceType: 'repository',
          resourceId: project.path_with_namespace,
          severity: 'medium',
          remediation: `1. Go to ${project.web_url}/-/ci/editor\n2. Add the dependency scanning template to your .gitlab-ci.yml:\n   include:\n     - template: Security/Dependency-Scanning.gitlab-ci.yml\n3. Commit and push to trigger a pipeline\n4. Review scan results in Security & Compliance > Vulnerability Report`,
          evidence: {
            projectId: project.id,
            pipelinesChecked: pipelines.length,
            recentPipelines: pipelines.map((p) => ({
              id: p.id,
              status: p.status,
              ref: p.ref,
              createdAt: p.created_at,
            })),
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    ctx.log('GitLab dependency scanning check complete');
  },
};
