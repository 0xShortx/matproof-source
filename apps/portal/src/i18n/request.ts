import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  let messages = {};
  try {
    messages = (await import(`../../messages/${locale}.json`)).default;
  } catch {
    // Fallback to English during static generation when locale context
    // is unavailable (e.g. /_not-found prerender)
    try {
      messages = (await import('../../messages/en.json')).default;
    } catch {
      // Build-time: no messages available
    }
  }

  return {
    locale,
    messages,
  };
});
