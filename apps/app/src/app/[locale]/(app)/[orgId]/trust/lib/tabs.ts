/** Tabs of the trust page. `?tab=<id>` opens one directly (see page.tsx). */
export const TRUST_PAGE_TABS = ['access-requests', 'portal-settings', 'badges'] as const;
export type TrustPageTab = (typeof TRUST_PAGE_TABS)[number];

export function parseTrustPageTab(value: string | string[] | undefined): TrustPageTab {
  return TRUST_PAGE_TABS.includes(value as TrustPageTab) ? (value as TrustPageTab) : 'access-requests';
}
