<!-- PROJECT LOGO -->
<p align="center">
  <a href="https://github.com/0xShortx/matproof">
   <img src="https://matproof.com/logo.png" alt="Logo" width="10%">
  </a>

  <h3 align="center">Matproof</h3>

  <p align="center">
    The open-source DORA compliance platform for EU financial companies.
    <br />
    <a href="https://matproof.com"><strong>Learn more »</strong></a>
    <br />
    <br />
    <a href="https://matproof.com">Website</a>
    ·
    <a href="https://github.com/0xShortx/matproof/issues">Issues</a>
  </p>
</p>

<p align="center">
   <a href="https://github.com/0xShortx/matproof/stargazers"><img src="https://img.shields.io/github/stars/0xShortx/matproof" alt="Github Stars"></a>
   <a href="https://github.com/0xShortx/matproof/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-AGPLv3-purple" alt="License"></a>
   <a href="https://github.com/0xShortx/matproof/pulse"><img src="https://img.shields.io/github/commit-activity/m/0xShortx/matproof" alt="Commits-per-month"></a>
</p>

## About

### AI that handles DORA compliance for you in hours.

Matproof is the fastest way to get compliant with the Digital Operational Resilience Act (DORA). Matproof automates evidence collection, policy management, and control implementation while keeping you in control of your data and infrastructure.

## Built With

- [Next.js](https://nextjs.org/) - Frontend framework
- [NestJS](https://nestjs.com/) - API framework
- [Trigger.dev](https://trigger.dev/) - Background jobs
- [Prisma](https://prisma.io/) - Database ORM
- [Tailwind CSS](https://tailwindcss.com/) - Styling
- [Neon](https://neon.tech/) - Serverless PostgreSQL
- [DevPush/Hetzner](https://devpu.sh/) - EU hosting

## Contact us

Contact us at hello@matproof.com to learn more about how we can help you achieve DORA compliance.

## Stay Up-to-Date

Get access to the cloud hosted version at [matproof.com](https://matproof.com).

## Getting Started

To get a local copy up and running, please follow these simple steps.

### Prerequisites

Here is what you need to be able to run Matproof.

- Node.js (Version: >=20.x)
- Bun (Version: >=1.1.36)
- Postgres (Version: >=15.x)

## Development

To get the project working locally with all integrations, follow these extended development steps

### Setup

## Add environment variables and fill them out with your credentials

```sh
cp apps/app/.env.example apps/app/.env
cp apps/portal/.env.example apps/portal/.env
cp packages/db/.env.example packages/db/.env
```

## Get code running locally

1. Clone the repo

```sh
git clone https://github.com/0xShortx/matproof.git
```

2. Navigate to the project directory

```sh
cd matproof
```

3. Install dependencies using Bun

```sh
bun install
```

4. Get Database Running

```sh
cd packages/db
bun run docker:up # Spin up docker container
bun run db:migrate # Run migrations
```

5. Generate Prisma Types for each app

```sh
cd apps/app
bun run db:generate
cd ../portal
bun run db:generate
cd ../api
bun run db:generate
```

6. Run all apps in parallel from the root directory

```sh
bun run dev
```

---

### Environment Setup

Create the following `.env` files and fill them out with your credentials

- `matproof/apps/app/.env`
- `matproof/apps/portal/.env`
- `matproof/packages/db/.env`

You can copy from the `.env.example` files:

### Linux / macOS

```sh
cp apps/app/.env.example apps/app/.env
cp apps/portal/.env.example apps/portal/.env
cp packages/db/.env.example packages/db/.env
```

### Windows (Command Prompt)

```cmd
copy apps\app\.env.example apps\app\.env
copy apps\portal\.env.example apps\portal\.env
copy packages\db\.env.example packages\db\.env
```

### Windows (PowerShell)

```powershell
Copy-Item apps\app\.env.example -Destination apps\app\.env
Copy-Item apps\portal\.env.example -Destination apps\portal\.env
Copy-Item packages\db\.env.example -Destination packages\db\.env
```

Additionally, ensure the following required environment variables are added to `.env` in `matproof/apps/app/.env`:

```env
AUTH_SECRET=""                  # Use `openssl rand -base64 32` to generate
DATABASE_URL="postgresql://user:password@host:port/database"
RESEND_API_KEY="" # Resend (https://resend.com/api-keys) - Resend Dashboard -> API Keys
NEXT_PUBLIC_PORTAL_URL="http://localhost:3002"
REVALIDATION_SECRET=""         # Use `openssl rand -base64 32` to generate
```

> ✅ Make sure you have all of these variables in your `.env` file.
> If you're copying from `.env.example`, it might be missing the last two (`NEXT_PUBLIC_PORTAL_URL` and `REVALIDATION_SECRET`), so be sure to add them manually.

Some environment variables may not load correctly from `.env` — in such cases, **hard-code** the values directly in the relevant files (see Hardcoding section below).

---

### Cloud & Auth Configuration

#### 1. Trigger.dev

- Create an account on [https://cloud.trigger.dev](https://cloud.trigger.dev)
- Create a project and copy the Project ID
- In `matproof/apps/app/trigger.config.ts`, set:
  ```ts
  project: 'proj_****az***ywb**ob*';
  ```

#### 2. Google OAuth

- Go to [Google Cloud OAuth Console](https://console.cloud.google.com/auth/clients)
- Create an OAuth client:
  - Type: Web Application
  - Name: `matproof_app` # You can choose a different name if you prefer!
- Add these **Authorized Redirect URIs**:

  ```
  http://localhost
  http://localhost:3000
  http://localhost:3002
  http://localhost:3000/api/auth/callback/google
  http://localhost:3002/api/auth/callback/google
  http://localhost:3000/auth
  http://localhost:3002/auth
  ```

- After creating the app, copy the `GOOGLE_ID` and `GOOGLE_SECRET`
  - Add them to your `.env` files
  - If that doesn't work, hard-code them in:
    ```
    matproof/apps/portal/src/app/lib/auth.ts
    ```

#### 3. Redis (Upstash)

- Go to [https://console.upstash.com](https://console.upstash.com)
- Create a Redis database
- Copy the **Redis URL** and **TOKEN**
- Add them to your `.env` file, or hard-code them if the environment variables are not being recognized in:
  ```
  matproof/packages/kv/src/index.ts
  ```

---

### Database Setup

Start and initialize the PostgreSQL database using Docker:

1. Start the database:

   ```sh
   cd packages/db
   bun docker:up
   ```

2. Default credentials:
   - Database name: `matproof`
   - Username: `postgres`
   - Password: `postgres`

3. To change the default password:

   ```sql
   ALTER USER postgres WITH PASSWORD 'new_password';
   ```

4. If you encounter the following error:

   ```
   HINT: No function matches the given name and argument types...
   ```

   Run the fix:

   ```sh
   psql "postgresql://postgres:<your_password>@localhost:5432/matproof" -f ./packages/db/prisma/functionDefinition.sql
   ```

   Expected output: `CREATE FUNCTION`

   > 💡 `matproof` is the database name. Make sure to use the correct **port** and **database name** for your setup.

5. Apply schema and seed:

```sh
 # Generate Prisma client
 bun db:generate

 # Push the schema to the database
 bun db:push

 # Optional: Seed the database with initial data
 bun db:seed
```

Other useful database commands:

```sh
# Open Prisma Studio to view/edit data
bun db:studio

# Run database migrations
bun db:migrate

# Stop the database container
bun docker:down

# Remove the database container and volume
bun docker:clean
```

---

### Start Development

Once everything is configured:

```sh
bun run dev
```

Or use the Turbo repo script:

```sh
turbo dev
```

> 💡 Make sure you have Turbo installed. If not, you can install it using Bun:

```sh
bun add -g turbo
```

🎉 Yay! You now have a working local instance of Matproof! 🚀

## Deployment

Matproof is deployed on **DevPush/Hetzner** for EU data residency:

| Service | URL |
|---------|-----|
| App | https://matproof.com |
| Portal | https://portal.matproof.com |
| API | https://api.matproof.com |

### Docker

Each app has a Dockerfile for containerized deployment:
- `Dockerfile.app` - Main application
- `Dockerfile.portal` - Employee portal
- `Dockerfile.api` - API service

## 📦 Package Publishing

This repository uses semantic-release to automatically publish packages to npm when merging to the `release` branch. The following packages are published:

- `@matproof/db` - Database utilities with Prisma client
- `@matproof/email` - Email templates and components
- `@matproof/kv` - Key-value store utilities using Upstash Redis
- `@matproof/ui` - UI component library with Tailwind CSS

### Setup

1. **NPM Token**: Add your npm token as `NPM_TOKEN` in GitHub repository secrets
2. **Release Branch**: Create and merge PRs into the `release` branch to trigger publishing
3. **Versioning**: Uses conventional commits for automatic version bumping

### Usage

```bash
# Install a published package
npm install @matproof/ui

# Use in your project
import { Button } from '@matproof/ui/button'
import { client } from '@matproof/kv'
```

### Development

```bash
# Build all packages
bun run build

# Build specific package
bun run -F @matproof/ui build

# Test packages locally
bun run release:packages --dry-run
```

## Contributors

<a href="https://github.com/0xShortx/matproof/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=0xShortx/matproof" />
</a>

<!-- LICENSE -->

## License

Matproof is licensed under [AGPLv3](https://opensource.org/license/agpl-v3). Forked from [Comp AI](https://github.com/trycompai/comp) (MIT License).
