# MATPROOF APP - Next.js 16 (app.matproof.com)
# 2026-10-23: redeployed to pick up the rolled STRIPE_SECRET_KEY (Node.js RCE follow-up, T-238).
# Non-standalone: middleware + monorepo incompatible with standalone output

FROM oven/bun:1.2.8 AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY packages/ai/package.json ./packages/ai/
COPY packages/kv/package.json ./packages/kv/
COPY packages/ui/package.json ./packages/ui/
COPY packages/email/package.json ./packages/email/
COPY packages/integration-platform/package.json ./packages/integration-platform/
COPY packages/integrations/package.json ./packages/integrations/
COPY packages/utils/package.json ./packages/utils/
COPY packages/tsconfig/package.json ./packages/tsconfig/
COPY packages/analytics/package.json ./packages/analytics/
COPY packages/company/package.json ./packages/company/
COPY packages/db/package.json ./packages/db/
COPY packages/docs/package.json ./packages/docs/
COPY packages/auth/package.json ./packages/auth/
COPY packages/design-system/package.json ./packages/design-system/
# oscal: seed/transform-only, but packages/db declares it as a workspace dep,
# so bun must resolve it here or `bun install` fails before any build step.
COPY packages/oscal/package.json ./packages/oscal/
COPY apps/app/package.json ./apps/app/
COPY apps/portal/package.json ./apps/portal/
RUN PRISMA_SKIP_POSTINSTALL_GENERATE=true bun install --ignore-scripts

FROM node:22.23.4-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY packages ./packages
COPY apps/app ./apps/app
RUN mkdir -p packages/ui/dist && cp packages/ui/src/globals.css packages/ui/dist/globals.css
RUN cd packages/db && node scripts/combine-schemas.js
RUN cp packages/db/dist/schema.prisma apps/app/prisma/schema.prisma
# @matproof/ai exports point at dist/ — build it before next build (typecheck needs the .d.ts too)
RUN cd packages/ai && ../../node_modules/.bin/tsup src/index.ts --format cjs,esm --dts

ARG NEXT_PUBLIC_BETTER_AUTH_URL
ARG NEXT_PUBLIC_PORTAL_URL
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_LOGO_DEV_TOKEN
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_IS_DUB_ENABLED="false"
ARG NEXT_PUBLIC_GTM_ID=""
ARG NEXT_PUBLIC_LINKEDIN_PARTNER_ID=""
ARG NEXT_PUBLIC_LINKEDIN_CONVERSION_ID=""
ARG NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL=""
# Build-time Sentry config: SENTRY_AUTH_TOKEN lets withSentryConfig
# upload source maps and tag the release; GIT_SHA names the release.
# Without these declared as ARGs, Kamal's --build-arg is invisible
# inside the build context — the upload silently no-ops and Sentry
# stays empty.
ARG SENTRY_AUTH_TOKEN
ARG GIT_SHA
ARG NEXT_PUBLIC_GIT_SHA

ENV NEXT_PUBLIC_BETTER_AUTH_URL=$NEXT_PUBLIC_BETTER_AUTH_URL \
    NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL \
    NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_LOGO_DEV_TOKEN=$NEXT_PUBLIC_LOGO_DEV_TOKEN \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=$NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_IS_DUB_ENABLED=$NEXT_PUBLIC_IS_DUB_ENABLED \
    NEXT_PUBLIC_GTM_ID=$NEXT_PUBLIC_GTM_ID \
    NEXT_PUBLIC_LINKEDIN_PARTNER_ID=$NEXT_PUBLIC_LINKEDIN_PARTNER_ID \
    NEXT_PUBLIC_LINKEDIN_CONVERSION_ID=$NEXT_PUBLIC_LINKEDIN_CONVERSION_ID \
    NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL=$NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL \
    SENTRY_AUTH_TOKEN=$SENTRY_AUTH_TOKEN \
    GIT_SHA=$GIT_SHA \
    NEXT_PUBLIC_GIT_SHA=$NEXT_PUBLIC_GIT_SHA \
    NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production \
    NODE_OPTIONS=--max_old_space_size=4096 SKIP_ENV_VALIDATION=true

RUN cd apps/app && ../../node_modules/.bin/prisma generate && ../../node_modules/.bin/next build

FROM node:22.23.4-alpine
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/node_modules ./node_modules
COPY --chown=nextjs:nodejs --from=builder /app/apps/app/.next ./apps/app/.next
COPY --from=builder /app/apps/app/public ./apps/app/public
COPY --from=builder /app/apps/app/package.json ./apps/app/package.json
COPY --from=builder /app/apps/app/next.config.ts ./apps/app/next.config.ts
COPY --from=builder /app/apps/app/middleware.ts ./apps/app/middleware.ts
COPY --from=builder /app/apps/app/src ./apps/app/src
COPY --from=builder /app/apps/app/messages ./apps/app/messages
COPY --from=builder /app/apps/app/prisma ./apps/app/prisma
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/package.json ./package.json
USER nextjs
EXPOSE 3000
ENV PORT=3000 HOSTNAME="0.0.0.0"
WORKDIR /app/apps/app
CMD ["../../node_modules/.bin/next", "start", "-p", "3000"]
