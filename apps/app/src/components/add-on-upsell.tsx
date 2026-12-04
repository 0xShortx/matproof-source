import { Lock, Mail } from 'lucide-react';

/**
 * Consistent in-page upsell for premium ADD-ON modules (cloud-posture,
 * shadow-ai, threat-led, …). Add-ons are sales-assisted (admin-activated, no
 * self-serve checkout yet), so the CTA is "Contact us to enable" — NOT the
 * compliance/pentest plan picker. Shown when an org lacks the module entitlement.
 */
export function AddOnUpsell({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const mailto = `mailto:support@matproof.com?subject=${encodeURIComponent(
    `Enable ${title}`,
  )}&body=${encodeURIComponent(
    `Hi — we'd like to enable the ${title} add-on for our workspace.`,
  )}`;

  return (
    <section className="rounded-lg border border-primary/30 bg-primary/5 p-10 text-center">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
        <Lock className="size-3" /> Premium add-on
      </span>
      <h3 className="mt-3 text-base font-semibold">{title}</h3>
      <p className="mx-auto mt-2 max-w-prose text-sm text-muted-foreground">{description}</p>
      <div className="mt-6">
        <a
          href={mailto}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Mail className="size-4" /> Contact us to enable
        </a>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        or email{' '}
        <a href="mailto:support@matproof.com" className="text-primary underline">
          support@matproof.com
        </a>
      </p>
    </section>
  );
}
