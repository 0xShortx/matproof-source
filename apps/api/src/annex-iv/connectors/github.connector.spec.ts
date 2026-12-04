import { BadRequestException } from '@nestjs/common';
import { GithubConnector } from './github.connector';

describe('GithubConnector', () => {
  let connector: GithubConnector;

  beforeEach(() => {
    connector = new GithubConnector();
    jest.restoreAllMocks();
  });

  // ---------- entity ID ----------

  describe('parseEntityId (via fetchModelMetadata)', () => {
    it('rejects empty / whitespace IDs', async () => {
      await expect(connector.fetchModelMetadata('')).rejects.toThrow(
        BadRequestException,
      );
      await expect(connector.fetchModelMetadata('a b')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects IDs that are not "owner/repo"', async () => {
      await expect(connector.fetchModelMetadata('just-a-name')).rejects.toThrow(
        /owner\/repo/,
      );
      await expect(connector.fetchModelMetadata('a/b/c')).rejects.toThrow(
        /owner\/repo/,
      );
    });
  });

  // ---------- pure mappers ----------

  describe('mapToAnnexIvPatch', () => {
    it('extracts description, language, topics, and recent releases', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          repo: {
            description: 'CLI for Claude',
            language: 'TypeScript',
            topics: ['cli', 'claude', 'agent'],
          },
          license: { license: { spdx_id: 'Apache-2.0' } },
          releases: [
            {
              tag_name: 'v2.0.10',
              name: 'Release 2.0.10',
              body: 'Adds slash command support.',
              published_at: '2026-04-01T00:00:00Z',
              author: { login: 'alice' },
            },
            {
              tag_name: 'v2.0.9',
              name: 'Release 2.0.9',
              body: 'Fixes timeline bug.',
              published_at: '2026-03-25T00:00:00Z',
              author: { login: 'bob' },
            },
          ],
        },
        'anthropics/claude-code',
      );

      expect(patch.generalDescription?.intendedPurpose).toBe('CLI for Claude');
      expect(patch.detailedDescription?.systemArchitecture).toContain(
        'primary language: TypeScript',
      );
      expect(patch.detailedDescription?.systemArchitecture).toContain(
        'cli, claude, agent',
      );
      expect(patch.standardsApplied?.commonSpecifications?.[0]).toContain(
        'Apache-2.0',
      );
      expect(patch.changesMade?.changeLog).toHaveLength(2);
      expect(patch.changesMade?.changeLog?.[0]).toMatchObject({
        version: 'v2.0.10',
        approvedBy: 'alice',
      });
      expect(patch.changesMade?.changeLog?.[0].description).toBe(
        'Adds slash command support.',
      );
    });

    it('falls back to repo.license.spdx_id when the license endpoint 404d', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          repo: { license: { spdx_id: 'MIT' } },
          license: null,
          releases: [],
        },
        'x/y',
      );
      expect(patch.standardsApplied?.commonSpecifications?.[0]).toContain('MIT');
    });

    it('caps the changeLog at 10 releases', () => {
      const releases = Array.from({ length: 25 }, (_, i) => ({
        tag_name: `v${i}`,
        name: `Release ${i}`,
        body: `notes ${i}`,
        published_at: '2026-01-01T00:00:00Z',
      }));
      const patch = connector.mapToAnnexIvPatch(
        { repo: {}, license: null, releases },
        'x/y',
      );
      expect(patch.changesMade?.changeLog).toHaveLength(10);
    });

    it('truncates very long release notes to ~500 chars', () => {
      const releases = [
        {
          tag_name: 'v1',
          body: 'X'.repeat(2000),
          published_at: '2026-01-01T00:00:00Z',
        },
      ];
      const patch = connector.mapToAnnexIvPatch(
        { repo: {}, license: null, releases },
        'x/y',
      );
      const desc = patch.changesMade?.changeLog?.[0].description ?? '';
      expect(desc.length).toBeLessThanOrEqual(503);
      expect(desc.endsWith('...')).toBe(true);
    });

    it('returns an empty patch for an empty raw payload', () => {
      const patch = connector.mapToAnnexIvPatch(
        { repo: null, license: null, releases: [] },
        'x/y',
      );
      expect(patch).toEqual({});
    });
  });

  describe('extractRootFields', () => {
    it('extracts repo URL + commit SHA', () => {
      const fields = connector.extractRootFields({
        repo: { html_url: 'https://github.com/x/y' },
        commit: { sha: 'abc123' },
      });
      expect(fields).toEqual({
        gitRepoUrl: 'https://github.com/x/y',
        gitCommitSha: 'abc123',
      });
    });

    it('returns undefined when neither field is available', () => {
      expect(connector.extractRootFields({ repo: null, commit: null })).toBeUndefined();
    });

    it('returns only the fields that ARE available', () => {
      expect(
        connector.extractRootFields({
          repo: { html_url: 'https://github.com/x/y' },
          commit: null,
        }),
      ).toEqual({ gitRepoUrl: 'https://github.com/x/y' });
    });
  });

  // ---------- fetchModelMetadata (HTTP) ----------

  describe('fetchModelMetadata', () => {
    function mockGithubResponses() {
      jest.spyOn(global, 'fetch').mockImplementation((url) => {
        const u = String(url);
        if (u.endsWith('/repos/anthropics/claude-code')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              description: 'CLI for Claude',
              html_url: 'https://github.com/anthropics/claude-code',
              language: 'TypeScript',
              topics: ['cli'],
              license: { spdx_id: 'Apache-2.0' },
            }),
          } as unknown as Response);
        }
        if (u.endsWith('/license')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ license: { spdx_id: 'Apache-2.0', name: 'Apache License 2.0' } }),
          } as unknown as Response);
        }
        if (u.includes('/releases')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => [],
          } as unknown as Response);
        }
        if (u.includes('/commits/')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ sha: 'def456' }),
          } as unknown as Response);
        }
        return Promise.reject(new Error(`unexpected url: ${u}`));
      });
    }

    it('sets gitRepoUrl + gitCommitSha root fields on success', async () => {
      mockGithubResponses();
      const result = await connector.fetchModelMetadata('anthropics/claude-code');
      expect(result.rootFields).toEqual({
        gitRepoUrl: 'https://github.com/anthropics/claude-code',
        gitCommitSha: 'def456',
      });
    });

    it('sends Authorization header when token provided', async () => {
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      });
      jest.spyOn(global, 'fetch').mockImplementation(fetchSpy);

      await connector.fetchModelMetadata('a/b', { token: 'ghp_secret' });

      expect(fetchSpy).toHaveBeenCalled();
      const headers = fetchSpy.mock.calls[0][1].headers;
      expect(headers.authorization).toBe('Bearer ghp_secret');
    });

    it('tolerates 404 on license / releases / commit fetches', async () => {
      jest.spyOn(global, 'fetch').mockImplementation((url) => {
        const u = String(url);
        if (u.endsWith('/repos/x/y')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ description: 'd', html_url: 'https://github.com/x/y' }),
          } as unknown as Response);
        }
        // Everything else 404s
        return Promise.resolve({
          ok: false,
          status: 404,
          text: async () => '',
        } as unknown as Response);
      });

      const result = await connector.fetchModelMetadata('x/y');
      expect(result.patch.generalDescription?.intendedPurpose).toBe('d');
      expect(result.rootFields).toEqual({
        gitRepoUrl: 'https://github.com/x/y',
      });
    });

    it('maps 403 with no rate-limit remaining to a clear rate-limit message', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: false,
        status: 403,
        headers: new Headers({ 'x-ratelimit-remaining': '0' }),
        text: async () => '',
      } as unknown as Response);

      await expect(
        connector.fetchModelMetadata('rate/limited'),
      ).rejects.toThrow(/rate limit/);
    });
  });
});
