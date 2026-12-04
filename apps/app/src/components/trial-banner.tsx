import { BillingActions } from '@/app/[locale]/(app)/[orgId]/settings/billing/billing-actions';
import { db } from '@db/server';
import { Link } from '@/i18n/navigation';
import { stripe } from '@/lib/stripe';
import { getLocale, getTranslations } from 'next-intl/server';
import { unstable_cache } from 'next/cache';
import { TRIAL_BANNER_REVALIDATE_SECONDS, trialBannerTag } from '@/lib/trial-banner-cache';

/**
 * Amount (EUR, incl. discounts) of the first charge after a card trial, and
 * whether the subscription is set to cancel. Read from Stripe and cached so the
 * banner does not call Stripe on every page load. Null when unknown.
 *
 * Freshness does NOT rely on the Stripe webhook (21.11.2026: a portal cancel
 * sent no customer.subscription.updated to the API, so the old 1 h cache kept
 * saying "We charge ..."). Instead:
 *   - the cache lives 60 s (only orgs in a card trial reach this lookup), and
 *   - it is tagged per org; BillingReturnRefresher busts the tag when the user
 *     comes back from the billing portal (?billing=return).
 * `billingVersion` (OrganizationBilling.updatedAt) stays in the key, so a
 * webhook that does arrive still busts it at once.
 */
const getFirstChargeAmountRaw = async (
  subscriptionId: string,
): Promise<{ amount: number; cancelAtPeriodEnd: boolean } | null> => {
  if (!stripe) return null;
  try {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    if (sub.status !== 'trialing') return null;
    const item = sub.items.data[0];
    const unit = item?.price.unit_amount ?? null;
    if (unit === null) return null;
    let amount = (unit * (item?.quantity ?? 1)) / 100;
    const coupon = sub.discounts
      .map((d) => (typeof d === 'string' ? null : d.source?.coupon))
      .find((c) => c && typeof c !== 'string');
    if (coupon && typeof coupon !== 'string') {
      if (coupon.percent_off) amount = amount * (1 - coupon.percent_off / 100);
      else if (coupon.amount_off) amount = Math.max(0, amount - coupon.amount_off / 100);
    }
    return { amount, cancelAtPeriodEnd: sub.cancel_at_period_end || !!sub.cancel_at };
  } catch (error) {
    console.error('[TrialBanner] Stripe lookup failed:', error);
    return null;
  }
};

function getFirstChargeAmount(
  organizationId: string,
  subscriptionId: string,
  billingVersion: number,
) {
  return unstable_cache(
    (subId: string, _version: number) => getFirstChargeAmountRaw(subId),
    ['trial-banner-first-charge'],
    { revalidate: TRIAL_BANNER_REVALIDATE_SECONDS, tags: [trialBannerTag(organizationId)] },
  )(subscriptionId, billingVersion);
}

interface TrialBannerProps {
  organizationId: string;
}

export async function TrialBanner({ organizationId }: TrialBannerProps) {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { trialEndsAt: true, plan: true },
  });

  // No trial date means no banner needed
  if (!org?.trialEndsAt) return null;

  const billing = await db.organizationBilling.findUnique({
    where: { organizationId },
    select: { cardCollected: true, stripeSubscriptionId: true, updatedAt: true },
  });
  const cardCollected = billing?.cardCollected ?? false;
  const hasSubscription = !!billing?.stripeSubscriptionId;

  const now = new Date();
  const trialEnd = org.trialEndsAt;
  const isExpired = trialEnd < now;

  // Card trial (Stripe subscription trialing): say when and how much we
  // charge, with a 1-click way to manage or cancel in the Stripe portal.
  if (hasSubscription && cardCollected && !isExpired) {
    const charge = await getFirstChargeAmount(
      organizationId,
      billing!.stripeSubscriptionId!,
      billing!.updatedAt.getTime(),
    );
    if (!charge) return null; // not trialing (paid) or unknown → no banner
    const [t, locale] = await Promise.all([getTranslations('trialBanner'), getLocale()]);
    const date = trialEnd.toLocaleDateString(locale === 'en' ? 'en-GB' : locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const amount = charge.amount.toLocaleString(locale === 'en' ? 'en-GB' : locale, {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    });
    return (
      <div className="w-full px-4 py-2 text-center text-sm flex flex-wrap items-center justify-center gap-3 bg-amber-50 border-b border-amber-200 text-amber-900">
        <span>
          {charge.cancelAtPeriodEnd ? t('cancelled', { date }) : t('chargeOn', { date, amount })}
        </span>
        <BillingActions
          orgId={organizationId}
          action="portal"
          product="compliance"
          label={charge.cancelAtPeriodEnd ? t('manage') : t('manageOrCancel')}
          variant="outline"
          size="sm"
        />
      </div>
    );
  }

  // Paid customer with active subscription — fully out of the trial flow.
  if (hasSubscription) return null;

  const daysLeft = isExpired
    ? 0
    : Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const isUrgent = isExpired || daysLeft <= 3;

  // Three states the banner needs to handle, in increasing urgency:
  //   1. Trial active, no card → soft prompt to add card
  //   2. Trial active, card on file but no subscription → "pick a plan to lock in"
  //   3. Trial expired (regardless of card) → must subscribe to keep using
  let message: string;
  let ctaLabel: string;
  if (isExpired) {
    message = 'Your free trial has expired.';
    ctaLabel = 'Subscribe now';
  } else if (cardCollected) {
    message =
      daysLeft === 1
        ? 'Your trial ends tomorrow. Pick a plan now to keep using Matproof without interruption.'
        : `${daysLeft} days left in your trial. Pick a plan to lock in your access.`;
    ctaLabel = 'Choose a plan';
  } else if (daysLeft === 1) {
    message =
      'Your trial ends tomorrow. Add a payment method to unlock exports, integrations, and team invites.';
    ctaLabel = 'Add payment method';
  } else if (isUrgent) {
    message = `${daysLeft} days left in your trial. Add a payment method to unlock all actions.`;
    ctaLabel = 'Add payment method';
  } else {
    message = `${daysLeft} days left in your free trial. Add a payment method to unlock exports, integrations, and team invites.`;
    ctaLabel = 'Add payment method';
  }

  return (
    <div
      className={`w-full px-4 py-2 text-center text-sm flex items-center justify-center gap-3 ${
        isExpired
          ? 'bg-red-600 text-white'
          : isUrgent
            ? 'bg-red-500 text-white'
            : 'bg-amber-50 border-b border-amber-200 text-amber-900'
      }`}
    >
      <span>{message}</span>
      <Link
        href={`/upgrade/${organizationId}`}
        className={`font-semibold underline underline-offset-2 hover:no-underline ${
          isUrgent || isExpired ? 'text-white' : 'text-amber-900'
        }`}
      >
        {ctaLabel}
      </Link>
    </div>
  );
}
