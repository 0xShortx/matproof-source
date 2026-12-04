# Matproof integrations catalog

Every integration Matproof can run, and every check each one performs.

**25 live integrations.** Live means the integration ships in a
release and its checks run against customer tenants.

5 further integrations are authored but **unverified**: their
checks have never run against a real tenant, so they are listed separately and
are not part of the count above.

> Last updated: 2026-08-10

## What is in here

Per integration: vendor, category, authentication type, capabilities, and the
name, description and default severity of every check.

## What is not

The check logic. Endpoints, request bodies, response parsing and pass or fail
conditions stay in the product.

## Live integrations by category

- **Cloud** — 5
- **Communication** — 1
- **Development** — 4
- **HR & People** — 9
- **Identity & Access** — 4
- **Monitoring** — 1
- **Security** — 1

## Live

| Integration | Slug | Category | Auth | Checks |
|---|---|---|---|---|
| [Aikido Security](integrations/aikido.json) | `aikido` | Security | oauth2 | 3 |
| [Amazon Web Services](integrations/aws.json) | `aws` | Cloud | custom | 0 |
| [Microsoft Azure](integrations/azure.json) | `azure` | Cloud | custom | 0 |
| [BambooHR](integrations/bamboohr.json) | `bamboohr` | HR & People | api_key | 0 |
| [Datadog](integrations/datadog.json) | `datadog` | Monitoring | custom | 1 |
| [Deel](integrations/deel.json) | `deel` | HR & People | oauth2 | 0 |
| [Microsoft Entra ID](integrations/entra-id.json) | `entra-id` | Identity & Access | oauth2 | 2 |
| [Factorial](integrations/factorial.json) | `factorial` | HR & People | api_key | 0 |
| [Google Cloud Platform](integrations/gcp.json) | `gcp` | Cloud | oauth2 | 0 |
| [GitHub](integrations/github.json) | `github` | Development | oauth2 | 4 |
| [GitLab](integrations/gitlab.json) | `gitlab` | Development | api_key | 2 |
| [Google Workspace](integrations/google-workspace.json) | `google-workspace` | Identity & Access | oauth2 | 2 |
| [Gusto](integrations/gusto.json) | `gusto` | HR & People | oauth2 | 0 |
| [HiBob](integrations/hibob.json) | `hibob` | HR & People | api_key | 0 |
| [Jira](integrations/jira.json) | `jira` | Development | api_key | 1 |
| [JumpCloud](integrations/jumpcloud.json) | `jumpcloud` | Identity & Access | api_key | 1 |
| [Microsoft 365](integrations/microsoft-365.json) | `microsoft-365` | Communication | oauth2 | 1 |
| [Okta](integrations/okta.json) | `okta` | Identity & Access | api_key | 2 |
| [OPA / Rego (Conftest)](integrations/opa-rego.json) | `opa-rego` | Development | custom | 0 |
| [Personio](integrations/personio.json) | `personio` | HR & People | api_key | 0 |
| [Ramp](integrations/ramp.json) | `ramp` | HR & People | oauth2 | 0 |
| [Remote](integrations/remote.json) | `remote` | HR & People | oauth2 | 0 |
| [Rippling](integrations/rippling.json) | `rippling` | HR & People | oauth2 | 0 |
| [Scaleway](integrations/scaleway.json) | `scaleway` | Cloud | custom | 0 |
| [Vercel](integrations/vercel.json) | `vercel` | Cloud | oauth2 | 2 |

## Unverified

Authored, schema-valid, and executed against recorded fixtures. Not yet run
against a real tenant, so we make no claim about them.

| Integration | Slug | Category | Auth | Checks |
|---|---|---|---|---|
| [Cloudflare](integrations/cloudflare.json) | `cloudflare` | Infrastructure | api_key | 4 |
| [Hetzner Cloud](integrations/hetzner.json) | `hetzner` | Cloud | api_key | 4 |
| [Jira](integrations/jira-dsl.json) | `jira-dsl` | Development | basic | 1 |
| [Sentry](integrations/sentry.json) | `sentry` | Monitoring | api_key | 2 |
| [Tailscale](integrations/tailscale.json) | `tailscale` | Infrastructure | api_key | 2 |
