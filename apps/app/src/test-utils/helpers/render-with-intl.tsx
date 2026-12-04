import { render, type RenderOptions } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement, ReactNode } from 'react';
import messages from '../../../messages/en.json';

/**
 * Renders a client component inside the next-intl provider.
 *
 * Any component calling `useTranslations` throws without a
 * `NextIntlClientProvider` above it, which surfaces as an opaque "context from
 * NextIntlClientProvider was not found" failure rather than an assertion error.
 *
 * Uses the real `messages/en.json` rather than a stub so tests assert the text
 * a user actually sees — a mocked `t` that echoes keys would make queries like
 * `getByRole('link', { name: /open full size/i })` fail even though the UI is
 * correct.
 */
export function renderWithIntl(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <NextIntlClientProvider locale="en" messages={messages}>
        {children}
      </NextIntlClientProvider>
    );
  }

  return render(ui, { wrapper: Wrapper, ...options });
}
