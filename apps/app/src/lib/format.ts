export function formatDate(
  date: Date | string | number | undefined,
  opts: Intl.DateTimeFormatOptions & { locale?: string } = {},
) {
  if (!date) return '';

  const { locale, ...formatOpts } = opts;

  try {
    return new Intl.DateTimeFormat(locale ?? 'en', {
      month: formatOpts.month ?? 'long',
      day: formatOpts.day ?? 'numeric',
      year: formatOpts.year ?? 'numeric',
      ...formatOpts,
    }).format(new Date(date));
  } catch (_err) {
    return '';
  }
}
