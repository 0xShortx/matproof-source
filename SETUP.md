# Matproof Setup Guide

## Prerequisites Checklist

Before running the app, ensure you have:

- [ ] **Node.js** >= 20.x
- [ ] **Bun** >= 1.1.36 (`curl -fsSL https://bun.sh/install | bash`)
- [ ] **PostgreSQL** >= 15.x (or Docker for PostgreSQL container)
- [ ] **Git** 

## Quick Start

### 1. Environment Variables ✅ COMPLETED

All `.env` files have been created:
- `apps/app/.env` - Main app configuration
- `apps/portal/.env` - Portal app configuration
- `apps/api/.env` - API server configuration
- `packages/db/.env` - Database configuration

**Secrets generated:**
- AUTH_SECRET: For authentication
- SECRET_KEY: For data encryption
- REVALIDATION_SECRET: For server-side revalidation
- INTERNAL_API_TOKEN: For internal API calls

### 2. Database Setup

#### Option A: Docker (Recommended)
```bash
cd packages/db
bun run docker:up      # Starts PostgreSQL in Docker
bun run db:migrate     # Run migrations
bun run db:generate    # Generate Prisma client
```

#### Option B: Local PostgreSQL
```bash
# Install PostgreSQL
brew install postgresql@15
brew services start postgresql@15

# Create database
createdb matproof

# Run migrations
cd packages/db
bun run db:migrate
bun run db:generate
```

### 3. Required External Services

#### Required (App won't work without these):

**A. OpenAI API Key**
- Get from: https://platform.openai.com/api-keys
- Add to: `apps/app/.env` → `OPENAI_API_KEY`
- Add to: `apps/api/.env` → `OPENAI_API_KEY`

**B. Resend (Email)**
- Sign up: https://resend.com
- Get API key and add to all .env files
- Set `RESEND_DOMAIN` (e.g., `mail.matproof.com`)

**C. Trigger.dev (Background Jobs)**
- Sign up: https://cloud.trigger.dev
- Create TWO projects:
  1. "matproof-app" for the main app
  2. "matproof-api" for the API
- Copy project IDs and update:
  - `apps/app/trigger.config.ts` → project: 'proj_xxx'
  - `apps/api/trigger.config.ts` → project: 'proj_xxx'
- Get secret key and add to all .env files → `TRIGGER_SECRET_KEY`

#### Recommended (Better experience):

**D. Google OAuth (Authentication)**
- Go to: https://console.cloud.google.com/apis/credentials
- Create OAuth 2.0 credentials
- Add redirect URIs:
  - `http://localhost:3000/api/auth/callback/google`
  - `http://localhost:3001/api/auth/callback/google`
- Add to .env files:
  - `AUTH_GOOGLE_ID`
  - `AUTH_GOOGLE_SECRET`

**E. AWS S3 (File Uploads)**
- Required for: Policy attachments, evidence files, logos
- Create S3 bucket and get credentials
- Add to all .env files:
  - `APP_AWS_BUCKET_NAME`
  - `APP_AWS_REGION`
  - `APP_AWS_ACCESS_KEY_ID`
  - `APP_AWS_SECRET_ACCESS_KEY`

#### Optional (Nice to have):

**F. Upstash Redis (Rate Limiting)**
- Sign up: https://upstash.com
- Get REST URL and token
- Add to .env files

**G. Anthropic Claude API**
- Get from: https://console.anthropic.com
- Add to: `ANTHROPIC_API_KEY` in .env files
- Better for German language policy generation

**H. Firecrawl API**
- Sign up: https://firecrawl.dev
- For vendor research automation
- Add to: `FIRECRAWL_API_KEY`

### 4. Run the App

```bash
# Install dependencies (already done)
bun install

# Start development server
bun run dev
```

This starts:
- App: http://localhost:3000
- Portal: http://localhost:3001
- API: http://localhost:3333
- Trigger.dev dev server

### 5. First Time Setup

1. Visit http://localhost:3000
2. You'll be redirected to /en (English) or /de (German)
3. Sign up with Google or create an account
4. Complete organization setup
5. Start using Matproof!

## i18n (Internationalization)

The app supports **English** and **German**:

- URLs are prefixed with locale: `/en/dashboard`, `/de/dashboard`
- Language toggle available in the UI
- All translations in `apps/app/messages/en.json` and `de.json`

## Troubleshooting

### Database connection errors
```bash
# Check if PostgreSQL is running
brew services list | grep postgres
# or
docker ps | grep postgres

# If not running, start it
brew services start postgresql@15
# or
cd packages/db && bun run docker:up
```

### Missing environment variables
The app will show warnings for missing required env vars. Check console output.

### Build errors
```bash
# Clean and rebuild
bun run clean
bun install
bun run build
```

### Trigger.dev not working
- Ensure `TRIGGER_SECRET_KEY` is set in all .env files
- Check project IDs in trigger.config.ts files
- Run `bun run deploy:trigger-prod` to deploy triggers

## Production Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Connect to Vercel
3. Set environment variables in Vercel dashboard
4. Deploy!

### Environment Variables for Production

Copy these to your hosting platform:

**Required:**
- `DATABASE_URL` - Production PostgreSQL
- `OPENAI_API_KEY`
- `RESEND_API_KEY`
- `TRIGGER_SECRET_KEY`
- `AUTH_SECRET`
- `SECRET_KEY`
- `NEXT_PUBLIC_BETTER_AUTH_URL` - Your production URL

**For Auth:**
- `AUTH_GOOGLE_ID`
- `AUTH_GOOGLE_SECRET`
- `AUTH_MICROSOFT_CLIENT_ID`
- `AUTH_MICROSOFT_CLIENT_SECRET`

**For File Storage:**
- `APP_AWS_*` - All AWS S3 variables

## Integration Platform Setup (Admin)

After the app is running, configure platform integrations at `/admin/integrations`.

### API Key Integrations (No admin setup needed)

These work out of the box — users click "Connect" and enter their own credentials:

| Integration | Credentials needed |
|-------------|-------------------|
| **Jira** | Instance URL, Email, API Token |
| **Okta** | Okta Domain URL, API Token |
| **GitLab** | Instance URL (optional), Personal Access Token |
| **Datadog** | Region, API Key, Application Key |
| **Personio** | Client ID, Client Secret |
| **BambooHR** | Subdomain, API Key |

### OAuth Integrations (Admin must configure first)

These require platform-level OAuth credentials before users can connect.

#### Microsoft Entra ID + Microsoft 365

You can reuse **one Azure App Registration** for both, or create separate ones.

**Step 1: Create Azure App Registration**

1. Go to [Azure Portal > App Registrations](https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade)
2. Click **New registration**
3. Name: `MatProof Compliance`
4. Supported account types: **Single tenant** (your org only)
5. Redirect URI: **Web** → `https://api.matproof.com/v1/integrations/oauth/callback`
6. Click **Register**

**Step 2: Note your IDs**

From the app's **Overview** page:
- **Application (client) ID** → Client ID
- **Directory (tenant) ID** → Tenant ID

**Step 3: Create Client Secret**

1. Go to **Certificates & secrets** → **New client secret**
2. Set expiry (24 months recommended)
3. Copy the **Value** immediately (only shown once)

**Step 4: Add API Permissions**

Go to **API permissions** → **Add a permission** → **Microsoft Graph** → **Application permissions**:

For **Entra ID**:
- `User.Read.All`
- `Directory.Read.All`
- `Policy.Read.All`
- `IdentityRiskyUser.Read.All`
- `AuditLog.Read.All`

For **Microsoft 365** (add to same app or create separate):
- `DeviceManagementConfiguration.Read.All`
- `InformationProtection.Read.All`
- `SecurityEvents.Read.All`

Then click **Grant admin consent** for your organization.

**Step 5: Configure in MatProof Admin**

1. Go to `https://app.matproof.com/admin/integrations`
2. Find **Microsoft Entra ID** → click **Configure**
3. Enter: Tenant ID, Client ID, Client Secret
4. Save
5. Repeat for **Microsoft 365**

Users can now click "Connect" on Entra ID / M365 cards and complete the OAuth flow.

#### Other OAuth Integrations (GitHub, Google Workspace, etc.)

Same pattern — go to `/admin/integrations`, find the provider, click **Configure**, and enter the Client ID + Client Secret from that provider's developer console. Each card shows setup instructions and a link to create the app.

## Next Steps After Setup

1. ✅ Complete setup above
2. 🎯 **Start building DORA features:**
   - DORA Control Library (Articles 5-30)
   - Policy templates (German/English)
   - Incident reporting with BaFin format
   - Third-party risk register
3. 🚀 **Beta launch:** Get 5 pilot customers
4. 📈 **Grow:** Scale to 50 customers, €600K ARR

## Support

- **Documentation:** https://matproof.com/docs
- **Discord:** https://discord.gg/matproof
- **Issues:** https://github.com/matproof/matproof/issues
