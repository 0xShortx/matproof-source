import { redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';

/**
 * `/evidence` is an alias for `/tasks`.
 *
 * The sidebar, the page title and the control tab all say "Evidence". The route
 * still says `tasks`, because renaming it would break every stored link and
 * every bookmark a customer already has. This alias closes the gap the other
 * way: both words reach the page, so a user who types the word they see in the
 * menu, or an assistant that guesses it, lands somewhere real instead of on a
 * 404. See docs/beta-feedback-2026-08/03-navigation-naming.md (F-004).
 */
export default async function EvidenceAliasPage({
  params,
}: {
  params: Promise<{ locale: Locale; orgId: string }>;
}) {
  const { locale, orgId } = await params;
  redirect({ href: `/${orgId}/tasks`, locale });
}
