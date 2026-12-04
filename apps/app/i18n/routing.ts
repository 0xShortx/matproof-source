import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ['en', 'de', 'fr', 'es', 'nl', 'it'],
  // Used when no locale matches
  defaultLocale: 'en',
  // Always show locale in URL
  localePrefix: 'always',
});

export type Locale = (typeof routing.locales)[number];

// Language display names
export const languageNames: Record<Locale, string> = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Fran\u00e7ais',
  es: 'Espa\u00f1ol',
  nl: 'Nederlands',
  it: 'Italiano',
};
