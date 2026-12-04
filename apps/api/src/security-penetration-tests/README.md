# Security Penetration Tests (Matproof Sentinel Integration)

This module exposes Matproof API endpoints under `/v1/security-penetration-tests` and orchestrates report generation via **Matproof Sentinel** (our in-house engine), talked to through `PentestEngineClient`.

## Endpoints

### Scans
- `GET /v1/security-penetration-tests`
- `POST /v1/security-penetration-tests`
- `GET /v1/security-penetration-tests/:id`
- `GET /v1/security-penetration-tests/:id/progress`
- `GET /v1/security-penetration-tests/:id/report`
- `GET /v1/security-penetration-tests/:id/pdf`
- `GET /v1/security-penetration-tests/:id/sarif`  ← SARIF 2.1.0 (GitHub / GitLab / ADO)
- `POST /v1/security-penetration-tests/webhook`

### Findings (lifecycle + validation)
- `GET  /v1/findings/:findingId`
- `PATCH /v1/findings/:findingId` — set status (CONFIRMED / REMEDIATED / RISK_ACCEPTED / FALSE_POSITIVE)

### Continuous testing (scheduled scans)
- `GET    /v1/schedules`
- `POST   /v1/schedules` — cadence: hourly | daily | weekly | monthly
- `GET    /v1/schedules/:id`
- `PATCH  /v1/schedules/:id`
- `DELETE /v1/schedules/:id`

## Required environment variables

- `SENTINEL_SHARED_SECRET`: Bearer token used by Nest API when calling the Sentinel engine.

## Optional environment variables

- `SENTINEL_API_BASE_URL`: Defaults to `http://188.245.173.107:8080` (matproof-sentinel-prod).
- `SECURITY_PENETRATION_TESTS_WEBHOOK_URL`: Base callback URL for Matproof webhook endpoint.

## Webhook handshake model

1. On create (`POST /v1/security-penetration-tests`), Sentinel issues a per-job `webhookToken` and returns it in the create response.
2. Matproof does not send a user-provided `webhookToken` upstream; the value is reserved for engine issuance.
3. If callback target resolves to Matproof webhook route and Sentinel returns `webhookToken`, Matproof persists a handshake record in `secrets` using name:
   - `security_penetration_test_webhook_<reportId>`
4. On webhook receive, Matproof:
   - resolves org context (`X-Organization-Id` or `orgId`/`organizationId` query),
   - resolves token (`webhookToken` query or `X-Webhook-Token` header),
   - requires a persisted per-job handshake and verifies token hash match,
   - tracks idempotency (`X-Webhook-Id`/`X-Request-Id`, plus payload hash fallback),
   - returns `duplicate: true` for replayed webhook events.

## Sentinel agent pipeline

Each scan runs 5 specialist Claude Opus 4.7 agents in sequence, then a validator:

1. **ReconAgent** — nmap / subfinder / dnsx / httpx. Surface discovery.
2. **InfraAgent** — testssl.sh / deep nmap + NSE / SPF-DMARC-DKIM-CAA / S3-GCS-Azure bucket probe.
3. **WebAppAgent** — nuclei / sqlmap / ffuf / jwt_tool / raw HTTP. OWASP Top 10.
4. **ApiAgent** — OpenAPI discovery / nuclei / ffuf / raw HTTP. OWASP API Top 10.
5. **SourceCodeAgent** — ripgrep over the repo (only when `repoUrl` provided). SAST.
6. **ValidatorAgent** — targeted re-probes of every finding. Each vuln ends up VALIDATED / UNVERIFIED / FALSE_POSITIVE with a concrete PoC.

Retest scans (`parentScanId` + `retestFindings` set) skip the validator and only run the originating agents, then auto-mark parent findings REMEDIATED where they no longer reproduce.

## Notes

- Frontend should call Nest API only (no Next.js proxy routes for this feature).
- Webhook callbacks to non-Matproof URLs are passed through unchanged.
- SARIF export is consumable by GitHub Advanced Security — upload via `github/codeql-action/upload-sarif@v3`.
