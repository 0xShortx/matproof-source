-- Tracks Browserbase contexts created for a connect attempt but not yet bound
-- to a BrowserAuthProfile.
--
-- An abandoned connect can leave a context holding a live, signed-in vendor
-- session: the customer reaches the sign-in step and closes the tab. The cookie
-- jar is the credential (Phase 1 stores no password), so that is an
-- authenticated session nobody owns and nothing would ever revoke.
--
-- Ownership has to be recorded at creation time. Browserbase contexts are a flat
-- account-wide namespace shared with other projects and carry no organization,
-- so cleanup driven from their side would need an endpoint taking an arbitrary
-- context id — a cross-tenant delete waiting to happen.
CREATE TABLE IF NOT EXISTS "PendingBrowserContext" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('pbc'::text),
    "organizationId" TEXT NOT NULL,
    "contextId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingBrowserContext_pkey" PRIMARY KEY ("id")
);

-- One row per context: a retry must not orphan a duplicate record pointing at
-- the same jar, which would leave one of them un-swept.
CREATE UNIQUE INDEX IF NOT EXISTS "PendingBrowserContext_contextId_key"
    ON "PendingBrowserContext"("contextId");

CREATE INDEX IF NOT EXISTS "PendingBrowserContext_organizationId_idx"
    ON "PendingBrowserContext"("organizationId");

-- The sweep selects on age.
CREATE INDEX IF NOT EXISTS "PendingBrowserContext_createdAt_idx"
    ON "PendingBrowserContext"("createdAt");

ALTER TABLE "PendingBrowserContext"
    ADD CONSTRAINT "PendingBrowserContext_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
