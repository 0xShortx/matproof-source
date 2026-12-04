import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * The end-to-end suite creates and deletes rows. It must never reach a
 * customer database.
 *
 * `next dev` reads `.env`, and `apps/app/.env` points at the production
 * Prisma Accelerate endpoint. `.env.test.local` does NOT override it —
 * Next.js only loads that file when NODE_ENV is `test`, and the dev
 * server runs as `development`. So the value has to be forced into the
 * child process, where it outranks every dotenv file, and then checked.
 */
const E2E_ENV = readTestEnv();

/**
 * Parse apps/app/.env.test.local into a plain object.
 *
 * Everything in that file has to be handed to the dev server explicitly.
 * Next.js loads `.env.test.local` only when NODE_ENV is `test`, and the
 * dev server runs as `development`, so the file is otherwise inert — the
 * server starts, fails env validation on AUTH_SECRET and friends, and
 * exits before the first test runs.
 */
function readTestEnv(): Record<string, string> {
  const file = path.resolve(process.cwd(), '.env.test.local');
  const env: Record<string, string> = {};

  if (fs.existsSync(file)) {
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      env[line.slice(0, eq).trim()] = line
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, '');
    }
  }

  env.E2E_TEST_MODE = 'true';
  env.DATABASE_URL = guardLocal(
    process.env.E2E_DATABASE_URL ??
      env.DATABASE_URL ??
      'postgresql://postgres:postgres@localhost:5432/matproof_e2e_test',
  );
  env.DIRECT_URL = env.DATABASE_URL;
  env.DIRECT_DATABASE_URL = env.DATABASE_URL;

  return env;
}

/**
 * A local host is the whole safety property. The suite creates and
 * deletes rows; anything else is somebody else's data.
 */
function guardLocal(url: string): string {
  const host = url
    .replace(/^[a-z+]+:\/\//, '')
    .replace(/^[^@]*@/, '')
    .split(/[:/?]/)[0];

  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(
      `Refusing to run e2e tests against "${host}". The suite creates and ` +
        'deletes rows, so DATABASE_URL must be a local database. Set it in ' +
        'apps/app/.env.test.local or E2E_DATABASE_URL.',
    );
  }
  return url;
}

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  // Capped either way. These run against a dev server that compiles
  // each route on first request, so more workers means more concurrent
  // cold compiles fighting over the same process, not more speed.
  // One worker in CI. Two browsers plus a Next dev server, a Nest API
  // and Postgres do not fit in the memory this runner has spare, and the
  // Next server gets killed mid-run — which surfaces as
  // ERR_EMPTY_RESPONSE followed by ECONNREFUSED, not as an OOM message.
  workers: process.env.CI ? 1 : 4,
  /* Global timeout for each test */
  timeout: 60 * 1000, // 60 seconds per test
  /* Global timeout for each test file */
  globalTimeout: 10 * 60 * 1000, // 10 minutes total
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI
    ? [
        ['list'],
        [
          'html',
          {
            open: 'never',
            outputFolder: 'playwright-report',
          },
        ],
        ['json', { outputFile: 'test-results/results.json' }],
        ['junit', { outputFile: 'test-results/junit.xml' }],
      ]
    : [['list'], ['html', { open: 'on-failure' }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    // 127.0.0.1, not localhost. In a container localhost resolves to ::1
    // first and the dev server is not listening there, so every request
    // fails with ECONNREFUSED ::1:3000 even though the readiness probe
    // just succeeded over IPv4.
    baseURL:
      process.env.PLAYWRIGHT_BASE_URL ||
      // 127.0.0.1 only in CI, where the container resolves localhost to
      // ::1 first and nothing listens there. Locally keep localhost:
      // better-auth's trusted origins are configured for that host.
      (process.env.CI ? 'http://127.0.0.1:3000' : 'http://localhost:3000'),

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',

    /* Take screenshot on failure */
    screenshot: 'only-on-failure',

    /* Record video on failure */
    video: 'retain-on-failure',

    /* Reduce default navigation timeout */
    // Generous on purpose. A first hit on an uncompiled route under
    // `next dev` regularly costs more than 15s when several tests warm
    // different routes at once, and that surfaces as a goto timeout
    // that looks like a broken page.
    navigationTimeout: 45_000,
    actionTimeout: 15_000,
  },

  /* Chromium only.
   *
   * The suite used to declare five projects — Firefox, WebKit, Mobile
   * Chrome, Mobile Safari — and `bun run test:e2e` would try all of
   * them. Only Chromium is installed, so the rest fail with "Executable
   * doesn't exist", which looks alarming and means nothing.
   *
   * Two reasons not to just install the others:
   *  - none of the six production bugs these specs cover were
   *    browser-specific; they were render crashes, dead wiring and
   *    date handling
   *  - the mobile projects are actively wrong here: below 768px the app
   *    renders Drawers instead of Sheets, so sheets-scroll.spec.ts would
   *    be asserting against a different component
   *
   * To check a rendering issue in another engine, install it and run it
   * explicitly:
   *
   *   bunx playwright install firefox
   *   bunx playwright test --project=firefox
   */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  /* Run the servers the tests need before starting them.
   *
   * Two, not one. Audit programmes and plans are rendered from
   * `/v1/audit-programs/...` on the NestJS API, so with only the Next
   * app running those pages honestly report "Audit plan not found".
   */
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
      {
        // `nest start` resolves dist/main, but this monorepo emits to
        // dist/apps/api/src, so build and run the real entry point.
        // Run it with bun: the build imports workspace packages as raw
        // TypeScript and node cannot parse those.
        // In CI the build happens in its own workflow step, so the two
        // heavy builds do not run concurrently and fight for memory.
        command: process.env.CI
          ? 'bun dist/apps/api/src/main.js'
          : 'bun run build && bun dist/apps/api/src/main.js',
        cwd: path.resolve(process.cwd(), '../api'),
        // The app calls http://localhost:3333 by default, while the API
        // itself defaults to 8000. Health lives under /v1.
        url: `http://${process.env.CI ? '127.0.0.1' : 'localhost'}:3333/v1/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 300 * 1000,
        stdout: 'pipe',
        stderr: 'pipe',
        env: {
          ...E2E_ENV,
          PORT: '3333',
          // `nest build` aborts with an OOM heap trace on the default
          // limit. Scoped to this process on purpose: setting it job-wide
          // gives every vitest worker a 4 GiB heap and gets them killed
          // on a host that also serves production.
          NODE_OPTIONS: '--max-old-space-size=4096',
          // apps/app calls this secret AUTH_SECRET, apps/api calls it
          // BETTER_AUTH_SECRET. Same value, two names.
          BETTER_AUTH_SECRET: E2E_ENV.AUTH_SECRET ?? '',
          // Both halves must agree on the cookie prefix or the API
          // cannot read the app's session and answers 401. Better Auth
          // prefixes cookies with 'local' when NODE_ENV is development,
          // which is what `next dev` runs as.
          NODE_ENV: 'development',
        },
      },
      {
        // Locally: dev:simple, not dev — `dev` also starts the
        // Trigger.dev worker, which reaches out to a real project.
        //
        // In CI: a production build. `next dev` compiles routes on
        // demand, which is both the largest memory consumer in the job
        // and the reason first hits time out. Under a constrained
        // container it gets killed mid-run, which surfaces as
        // ERR_EMPTY_RESPONSE and then ECONNREFUSED with no OOM message.
        // Building once up front is cheaper and far more predictable.
        // dev:simple everywhere, including CI, and NOT a production
        // build. `next start` forces NODE_ENV=production, and
        // /api/auth/test-login is deliberately dead in production:
        //
        //   if (NODE_ENV === 'production' || E2E_TEST_MODE !== 'true')
        //
        // That guard is correct and must stay, so the suite runs against
        // a dev server. Better Auth's cookie prefix also depends on
        // NODE_ENV=development matching on both processes.
        //
        // `dev`, not `dev:simple`, would also start the Trigger.dev
        // worker against a real project.
        command: 'bun run dev:simple',
        // Probe a real page, not '/'. The root 404s in dev until the
        // locale route compiles, and playwright reads that as "server
        // never came up" and kills it.
        url: `http://${process.env.CI ? '127.0.0.1' : 'localhost'}:3000/en/auth`,
        reuseExistingServer: !process.env.CI,
        timeout: 180 * 1000,
        stdout: 'pipe',
        stderr: 'pipe',
        // Outranks apps/app/.env, which points at production.
        //
        // Deliberately NOT setting MOCK_REDIS. packages/kv's in-memory
        // client is constructed per module instance, and Next bundles
        // route handlers separately from pages — so /setup writes its
        // session into one Map and the page reads an empty one. The
        // whole setup flow needs a real shared store to be testable.
        env: E2E_ENV,
      },
    ],
});
