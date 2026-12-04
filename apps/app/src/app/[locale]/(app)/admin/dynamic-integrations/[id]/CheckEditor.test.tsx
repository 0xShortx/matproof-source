import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CheckEditor } from './CheckEditor';
import type { DynamicCheck, DynamicIntegration } from '../types';

const post = vi.fn();
const patch = vi.fn();
const get = vi.fn();
const del = vi.fn();

vi.mock('@/lib/api-client', () => ({
  api: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
    patch: (...args: unknown[]) => patch(...args),
    delete: (...args: unknown[]) => del(...args),
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const integration = {
  id: 'din_1',
  slug: 'acme-scanner',
  name: 'Acme Scanner',
  description: 'Scans things',
  category: 'Security',
  logoUrl: 'https://example.test/logo.png',
  docsUrl: null,
  baseUrl: 'https://api.example.test',
  authConfig: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
  capabilities: ['checks'],
  checks: [],
} as unknown as DynamicIntegration;

const check = {
  id: 'dck_1',
  checkSlug: 'mfa_enabled',
  name: 'MFA enabled',
  description: 'Every user has MFA',
  taskMapping: null,
  defaultSeverity: 'high',
  service: null,
  definition: { steps: [{ type: 'fetch', path: '/users', as: 'users' }] },
  variables: [],
  isEnabled: true,
  sortOrder: 0,
  updatedAt: '2026-08-10T00:00:00.000Z',
} as unknown as DynamicCheck;

function definitionBox() {
  // The DSL textarea is the only multi-line field in the editor.
  return document.querySelector('textarea') as HTMLTextAreaElement;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CheckEditor', () => {
  it('shows the check definition as formatted JSON', () => {
    render(<CheckEditor integration={integration} check={check} onChanged={vi.fn()} />);

    expect(definitionBox().value).toContain('"type": "fetch"');
    expect(definitionBox().value).toContain('"path": "/users"');
  });

  it('rejects malformed JSON before calling the API', async () => {
    render(<CheckEditor integration={integration} check={check} onChanged={vi.fn()} />);

    fireEvent.change(definitionBox(), { target: { value: '{ steps: [' } });
    fireEvent.click(screen.getByRole('button', { name: /validate/i }));

    await waitFor(() => expect(screen.getByText(/JSON is malformed/i)).toBeTruthy());
    expect(post).not.toHaveBeenCalled();
  });

  it('wraps the check in its integration when validating', async () => {
    post.mockResolvedValue({ data: { valid: true }, status: 200 });
    render(<CheckEditor integration={integration} check={check} onChanged={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /validate/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];

    expect(url).toBe('/v1/admin/dynamic-integrations/validate');
    expect(body.slug).toBe('acme-scanner');
    expect(body.authConfig).toEqual(integration.authConfig);
    expect((body.checks as unknown[]).length).toBe(1);
    expect((body.checks as Record<string, unknown>[])[0].checkSlug).toBe('mfa_enabled');
  });

  it('surfaces the errors the API reports', async () => {
    post.mockResolvedValue({
      data: { valid: false, errors: ['steps.0.type: invalid step type'] },
      status: 200,
    });
    render(<CheckEditor integration={integration} check={check} onChanged={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /validate/i }));

    await waitFor(() =>
      expect(screen.getByText('steps.0.type: invalid step type')).toBeTruthy(),
    );
  });

  it('sends the parsed definition and the change note on save', async () => {
    patch.mockResolvedValue({ data: {}, status: 200 });
    const onChanged = vi.fn();
    render(<CheckEditor integration={integration} check={check} onChanged={onChanged} />);

    fireEvent.change(definitionBox(), {
      target: { value: '{"steps":[{"type":"fetch","path":"/groups","as":"groups"}]}' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Why this changed/i), {
      target: { value: 'switch to groups endpoint' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    const [url, body] = patch.mock.calls[0] as [string, Record<string, unknown>];

    expect(url).toBe('/v1/admin/dynamic-integrations/din_1/checks/dck_1');
    expect(body.definition).toEqual({
      steps: [{ type: 'fetch', path: '/groups', as: 'groups' }],
    });
    expect(body.note).toBe('switch to groups endpoint');
    expect(body.source).toBe('manual');
    expect(onChanged).toHaveBeenCalled();
  });

  it('does not save malformed JSON', async () => {
    render(<CheckEditor integration={integration} check={check} onChanged={vi.fn()} />);

    fireEvent.change(definitionBox(), { target: { value: 'not json' } });
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() => expect(screen.getByText(/JSON is malformed/i)).toBeTruthy());
    expect(patch).not.toHaveBeenCalled();
  });

  it('lists version history and restores a version', async () => {
    // EXACTLY what GET .../versions returns: the array is wrapped in { versions }.
    // The first version of this fixture returned a bare array, so it passed
    // against a response the API never sends and the real History button crashed.
    get.mockResolvedValue({
      data: {
        versions: [
          {
            id: 'dckv_1',
            definition: {},
            variables: [],
            source: 'agent',
            note: 'self-heal fix',
            createdAt: '2026-08-09T10:00:00.000Z',
          },
        ],
      },
      status: 200,
    });
    post.mockResolvedValue({ data: {}, status: 200 });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<CheckEditor integration={integration} check={check} onChanged={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /history/i }));

    await waitFor(() => expect(screen.getByText('self-heal fix')).toBeTruthy());
    expect(get).toHaveBeenCalledWith(
      '/v1/admin/dynamic-integrations/din_1/checks/dck_1/versions',
    );

    fireEvent.click(screen.getByRole('button', { name: /restore/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/v1/admin/dynamic-integrations/din_1/checks/dck_1/restore/dckv_1',
      ),
    );
  });
});
