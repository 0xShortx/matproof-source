export type SupportedLocale = 'en' | 'de' | 'fr' | 'es' | 'nl' | 'it';

const LOCALE_INSTRUCTIONS: Record<SupportedLocale, string> = {
  en: 'Respond in English.',
  de: 'Antworte auf Deutsch. Alle Inhalte müssen in deutscher Sprache verfasst sein.',
  fr: 'Répondez en français. Tout le contenu doit être rédigé en français.',
  es: 'Responda en español. Todo el contenido debe estar escrito en español.',
  nl: 'Antwoord in het Nederlands. Alle inhoud moet in het Nederlands worden geschreven.',
  it: 'Rispondi in italiano. Tutti i contenuti devono essere scritti in italiano.',
};

const LOCALE_NAMES: Record<SupportedLocale, string> = {
  en: 'English',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  nl: 'Dutch',
  it: 'Italian',
};

export function getLocaleInstruction(locale: SupportedLocale): string {
  return LOCALE_INSTRUCTIONS[locale] || LOCALE_INSTRUCTIONS.en;
}

export function getLocaleName(locale: SupportedLocale): string {
  return LOCALE_NAMES[locale] || 'English';
}
