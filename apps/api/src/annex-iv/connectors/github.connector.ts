import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import type {
  AnnexIvConnector,
  ConnectorPatch,
  ConnectorResult,
} from './types';

export interface GithubConfig {
  /**
   * GitHub PAT or GitHub App installation token. Optional — public repos
   * work without auth (subject to the 60/hr unauthenticated rate limit).
   * Authenticated requests get 5000/hr.
   */
  token?: string;
}

/**
 * GitHub repository connector.
 *
 * Populates Annex IV source-code references + license + recent change log
 * from a GitHub repository. Entity ID format: "owner/repo"
 * (e.g. "anthropics/claude-code"). Default branch HEAD is used as the
 * pinned commit SHA — callers wanting a specific commit/tag should pass
 * "owner/repo@sha" (resolved as-is, not validated for existence).
 *
 * What we ingest:
 *   GET /repos/{owner}/{repo}             → description, default_branch,
 *                                            topics, language, license
 *   GET /repos/{owner}/{repo}/license     → LICENSE text + SPDX ID
 *   GET /repos/{owner}/{repo}/releases    → up to 10 most-recent releases →
 *                                            changesMade.changeLog
 *   GET /repos/{owner}/{repo}/commits/HEAD → pinned commit SHA (root field)
 *
 * Spec: https://docs.github.com/en/rest
 */
@Injectable()
export class GithubConnector implements AnnexIvConnector {
  readonly source = 'github' as const;
  private readonly logger = new Logger(GithubConnector.name);

  private static readonly BASE_URL = 'https://api.github.com';

  async fetchModelMetadata(
    entityId: string,
    config?: GithubConfig,
  ): Promise<ConnectorResult> {
    const { owner, repo, ref } = this.parseEntityId(entityId);

    const headers: Record<string, string> = {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'matproof-annex-iv-connector',
    };
    if (config?.token) {
      headers.authorization = `Bearer ${config.token}`;
    }

    const base = `${GithubConnector.BASE_URL}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

    // Run repo + license + releases + commit fetches in parallel.
    // License + commits may 404 (no LICENSE / empty repo) — tolerate.
    const [repoInfo, licenseInfo, releases, commit] = await Promise.all([
      this.fetchJson(base, headers, 'repository'),
      this.fetchJson(`${base}/license`, headers, 'license', /*tolerate404*/ true),
      this.fetchJson(`${base}/releases?per_page=10`, headers, 'releases', true),
      this.fetchJson(
        `${base}/commits/${encodeURIComponent(ref ?? 'HEAD')}`,
        headers,
        'commit',
        true,
      ),
    ]);

    const raw = { repo: repoInfo, license: licenseInfo, releases, commit };
    const patch = this.mapToAnnexIvPatch(raw, entityId);
    const rootFields = this.extractRootFields(raw);

    this.logger.log(
      `Fetched GitHub ${owner}/${repo}@${ref ?? 'HEAD'}: ${Object.keys(patch).length} sections + ${rootFields ? 'root fields' : 'no root fields'}`,
    );

    return {
      source: 'github',
      entityId,
      fetchedAt: new Date().toISOString(),
      patch,
      rootFields,
      raw,
    };
  }

  /** Exposed for testing. Pure function over the GitHub API shape. */
  mapToAnnexIvPatch(raw: Record<string, any>, _entityId: string): ConnectorPatch {
    const patch: ConnectorPatch = {};
    const repo = raw.repo ?? null;
    const license = raw.license ?? null;
    const releases = Array.isArray(raw.releases) ? raw.releases : [];

    // §1 — general description from repo description
    if (typeof repo?.description === 'string' && repo.description.trim()) {
      patch.generalDescription = {
        intendedPurpose: this.truncate(repo.description),
      };
    }

    // §2 — detailed description: language, topics
    const archParts: string[] = [];
    if (typeof repo?.language === 'string') {
      archParts.push(`primary language: ${repo.language}`);
    }
    if (Array.isArray(repo?.topics) && repo.topics.length > 0) {
      archParts.push(`topics: ${(repo.topics as string[]).join(', ')}`);
    }
    if (archParts.length > 0) {
      patch.detailedDescription = {
        systemArchitecture: archParts.join(' | '),
      };
    }

    // §6 — changes log from recent releases (most-recent first)
    if (releases.length > 0) {
      patch.changesMade = {
        changeLog: releases.slice(0, 10).map((r: any) => ({
          date: typeof r.published_at === 'string' ? r.published_at : new Date().toISOString(),
          version: r.tag_name ?? r.name ?? 'unknown',
          description: this.truncate(
            typeof r.body === 'string' && r.body.trim()
              ? r.body
              : r.name ?? `GitHub release ${r.tag_name ?? ''}`,
            500,
          ),
          approvedBy: r.author?.login ?? undefined,
        })),
      };
    }

    // §7 — standards / license. Prefer the SPDX ID from the license API
    // (more reliable than the inferred repo.license.spdx_id field).
    const spdx =
      license?.license?.spdx_id ??
      repo?.license?.spdx_id ??
      null;
    const licenseName =
      license?.license?.name ?? repo?.license?.name ?? null;
    if (spdx || licenseName) {
      patch.standardsApplied = {
        commonSpecifications: [
          `License: ${spdx ?? licenseName} (source: GitHub)`,
        ],
      };
    }

    return patch;
  }

  /** Exposed for testing. */
  extractRootFields(
    raw: Record<string, any>,
  ): ConnectorResult['rootFields'] | undefined {
    const repo = raw.repo ?? null;
    const commit = raw.commit ?? null;
    const fields: NonNullable<ConnectorResult['rootFields']> = {};
    if (typeof repo?.html_url === 'string') {
      fields.gitRepoUrl = repo.html_url;
    }
    if (typeof commit?.sha === 'string') {
      fields.gitCommitSha = commit.sha;
    }
    return Object.keys(fields).length > 0 ? fields : undefined;
  }

  private parseEntityId(
    entityId: string,
  ): { owner: string; repo: string; ref: string | null } {
    if (!entityId || /\s/.test(entityId)) {
      throw new BadRequestException(`Invalid GitHub entity ID: "${entityId}"`);
    }
    // "owner/repo" or "owner/repo@ref"
    const [path, ref] = entityId.split('@');
    const segments = path.split('/').filter(Boolean);
    if (segments.length !== 2) {
      throw new BadRequestException(
        `GitHub entity ID must be "owner/repo" (got "${entityId}")`,
      );
    }
    return { owner: segments[0], repo: segments[1], ref: ref ?? null };
  }

  private async fetchJson(
    url: string,
    headers: Record<string, string>,
    resourceLabel: string,
    tolerate404 = false,
  ): Promise<unknown> {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      if (res.status === 404 && tolerate404) {
        return null;
      }
      if (res.status === 404) {
        throw new BadRequestException(`GitHub ${resourceLabel} not found`);
      }
      if (res.status === 401 || res.status === 403) {
        const isRateLimit = res.headers.get('x-ratelimit-remaining') === '0';
        throw new BadRequestException(
          isRateLimit
            ? 'GitHub rate limit exceeded — provide a token in the sync request body.'
            : `GitHub ${resourceLabel} authentication failed (${res.status}). Provide a valid token.`,
        );
      }
      throw new BadRequestException(
        `GitHub API ${resourceLabel} returned ${res.status}: ${await res.text().catch(() => '')}`,
      );
    }
    return await res.json();
  }

  private truncate(s: string, max = 2000): string {
    if (typeof s !== 'string') return '';
    return s.length > max ? s.slice(0, max) + '...' : s;
  }
}
