-- Admin signup funnel: when an org first opened Stripe Checkout. Additive, nullable.
ALTER TABLE "Organization" ADD COLUMN "checkoutStartedAt" TIMESTAMP(3);
