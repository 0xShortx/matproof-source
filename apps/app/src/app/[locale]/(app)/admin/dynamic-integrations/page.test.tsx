import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DynamicIntegrationsPage from './page';
import { normaliseUrl } from './page';
import { validateIntegrationDefinition } from '@matproof/integration-platform';

const get = vi.fn();
const post = vi.fn();
const del = vi.fn();

vi.mock('@/lib/api-client', () => ({
  api: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
    delete: (...args: unknown[]) => del(...args),
  },
}));

const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: (...args: unknown[]) => toastError(...args) },
}));

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// EXACTLY what GET /v1/admin/dynamic-integrations returns: a summary with
// `checksCount`, and no `checks` array. The first version of this fixture
// invented a `checks` array, so the test passed while the real page crashed on
// the first row it ever rendered. Fixtures must mirror the endpoint, not the
// shape the component happens to want.
const integrations = [
  {
    id: 'din_1',
    slug: 'acme-scanner',
    name: 'Acme Scanner',
    description: 'Scans things',
    category: 'Security',
    isActive: true,
    checksCount: 1,
    createdAt: '2026-08-10T00:00:00.000Z',
    updatedAt: '2026-08-10T00:00:00.000Z',
  },
  {
    id: 'din_2',
    slug: 'beta-vault',
    name: 'Beta Vault',
    description: 'Holds secrets',
    category: 'Cloud',
    isActive: false,
    checksCount: 0,
    createdAt: '2026-08-10T00:00:00.000Z',
    updatedAt: '2026-08-10T00:00:00.000Z',
  },
];

// Fresh SWR cache per test, otherwise the first fetch leaks into the next one.
function renderPage() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DynamicIntegrationsPage />
    </SWRConfig>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ data: integrations, status: 200 });
});

describe('DynamicIntegrationsPage', () => {
  it('lists the integrations with their state and check counts', async () => {
    renderPage();

    await waitFor(() => expect(screen.getByText('Acme Scanner')).toBeTruthy());
    expect(screen.getByText('acme-scanner')).toBeTruthy();
    expect(screen.getByText(/1 check ·/)).toBeTruthy();
    expect(screen.getByText(/0 checks ·/)).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('filters by slug', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Acme Scanner')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText(/Search by slug/i), {
      target: { value: 'beta' },
    });

    expect(screen.queryByText('Acme Scanner')).toBeNull();
    expect(screen.getByText('Beta Vault')).toBeTruthy();
  });

  it('refuses to create without a slug and a name', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /new integration/i }));
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Slug and name are required'));
    expect(post).not.toHaveBeenCalled();
  });

  it('creates an integration inactive, so nobody can connect it untested', async () => {
    post.mockResolvedValue({ data: {}, status: 201 });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /new integration/i }));
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'New Vendor' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New Vendor' } });
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];

    expect(url).toBe('/v1/admin/dynamic-integrations');
    // Spaces become hyphens: the API rejects a slug that is not [a-z0-9-].
    expect(body.slug).toBe('new-vendor');
    expect(body.isActive).toBe(false);
  });

  // The form shipped sending a payload the API could never accept: `checks` is
  // required by the schema and was missing, so Create failed for every input
  // with an error that named no field. Asserting against the real schema is the
  // only version of this test that would have caught it.
  it('sends a payload the API schema actually accepts', async () => {
    post.mockResolvedValue({ data: {}, status: 201 });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /new integration/i }));
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'test-vendor' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test Vendor' } });
    // A bare host, exactly as a person types it.
    fireEvent.change(screen.getByLabelText('API base URL'), {
      target: { value: 'test.acme.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [, body] = post.mock.calls[0] as [string, Record<string, unknown>];

    const result = validateIntegrationDefinition(body);
    if (!result.success) {
      throw new Error(
        `Create payload is rejected by the API schema: ${result.errors
          ?.map((e) => `${e.path}: ${e.message}`)
          .join(', ')}`,
      );
    }
    expect(result.success).toBe(true);
    expect(body.baseUrl).toBe('https://test.acme.com');
  });

  it('shows which field the API rejected, not just the summary', async () => {
    post.mockResolvedValue({
      error: 'Invalid integration definition',
      errors: [{ path: 'baseUrl', message: 'Invalid url' }],
      status: 400,
    });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /new integration/i }));
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0][0]).toContain('baseUrl: Invalid url');
  });

  it('calls deactivate for an active integration and activate for an inactive one', async () => {
    post.mockResolvedValue({ data: {}, status: 200 });
    renderPage();
    await waitFor(() => expect(screen.getByText('Acme Scanner')).toBeTruthy());

    const powerButtons = screen
      .getAllByRole('button')
      .filter((b) => b.querySelector('svg.lucide-power, svg.lucide-power-off'));

    fireEvent.click(powerButtons[0]!);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/admin/dynamic-integrations/din_1/deactivate'),
    );

    fireEvent.click(powerButtons[1]!);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/admin/dynamic-integrations/din_2/activate'),
    );
  });
});
