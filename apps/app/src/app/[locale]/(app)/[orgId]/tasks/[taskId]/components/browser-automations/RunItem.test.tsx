import { screen, fireEvent } from '@testing-library/react';
import { renderWithIntl } from '@/test-utils/helpers/render-with-intl';
import { describe, it, expect } from 'vitest';
import { RunItem } from './RunItem';
import type { BrowserAutomationRun } from '../../hooks/types';

const baseRun: BrowserAutomationRun = {
  id: 'bar_123',
  status: 'completed',
  createdAt: new Date().toISOString(),
  completedAt: new Date().toISOString(),
  screenshotUrl: 'https://s3.example.com/signed?sig=abc',
  evaluationStatus: 'pass',
  evaluationReason: 'All good',
  error: null,
} as unknown as BrowserAutomationRun;

describe('RunItem', () => {
  it('Open full size anchor points at the stable redirect endpoint, not the signed URL', () => {
    renderWithIntl(<RunItem run={baseRun} isLatest={true} />);
    const link = screen.getByRole('link', { name: /open full size/i });
    expect(link.getAttribute('href')).toContain('/v1/browserbase/runs/bar_123/screenshot');
    expect(link.getAttribute('href')).not.toContain('s3.example.com');
  });

  it('Try direct link fallback also points at the stable redirect endpoint', () => {
    renderWithIntl(<RunItem run={baseRun} isLatest={true} />);
    const img = screen.getByAltText('Automation screenshot');
    fireEvent.error(img);
    // Matched loosely on purpose: this test is about where the fallback link
    // points, not its wording. The en copy is "Try using a direct link".
    const fallback = screen.getByRole('link', { name: /direct link/i });
    expect(fallback.getAttribute('href')).toContain('/v1/browserbase/runs/bar_123/screenshot');
  });

  it('renders the inline thumbnail using the presigned URL from the run payload', () => {
    renderWithIntl(<RunItem run={baseRun} isLatest={true} />);
    const img = screen.getByAltText('Automation screenshot') as HTMLImageElement;
    expect(img.src).toContain('s3.example.com');
  });

  it('Download anchor points at the redirect endpoint with ?download=true', () => {
    renderWithIntl(<RunItem run={baseRun} isLatest={true} />);
    const link = screen.getByRole('link', { name: /download/i });
    expect(link.getAttribute('href')).toContain(
      '/v1/browserbase/runs/bar_123/screenshot?download=true',
    );
  });

  it('does not render the evaluation block when evaluationStatus is null', () => {
    const unevaluatedRun = {
      ...baseRun,
      evaluationStatus: null,
      evaluationReason: 'Navigation completed. Screenshot captured.',
    } as unknown as BrowserAutomationRun;

    renderWithIntl(<RunItem run={unevaluatedRun} isLatest={true} />);
    expect(screen.queryByText(/evaluation failed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/evaluation passed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/issues found/i)).not.toBeInTheDocument();
  });
});
