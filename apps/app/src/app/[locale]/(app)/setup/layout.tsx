/**
 * Setup has no layout-level guard any more.
 *
 * It used to redirect anyone who already had an organisation, unless a
 * request header `x-intent` said they were deliberately creating
 * another. Nothing ever set that header — layouts cannot read
 * searchParams in the App Router, and the middleware half of that
 * workaround was never written — so "Add organization" in the
 * organisation switcher silently bounced people back to their existing
 * organisation.
 *
 * The check now lives in [setupId]/page.tsx, which does receive
 * searchParams and can simply read ?intent=create-additional.
 */
export default function SetupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
