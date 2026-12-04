import { config } from 'dotenv';
import { existsSync } from 'fs';
import path from 'path';

let envLoaded = false;

const searchPaths = [
  // When compiled to dist/src (Nest build output)
  path.join(__dirname, '..', '..', '.env'),
  // When running with ts-node directly from src
  path.join(__dirname, '..', '.env'),
  // Fallback to current working directory
  path.join(process.cwd(), '.env'),
];

function loadEnv(): void {
  for (const envPath of searchPaths) {
    if (existsSync(envPath)) {
      config({ path: envPath, override: true });
      envLoaded = true;
      return;
    }
  }
  envLoaded = true;
}

if (!envLoaded) {
  loadEnv();
}

export function ensureEnvLoaded(): void {
  if (!envLoaded) {
    loadEnv();
  }
}

// Point the Trigger.dev SDK at the API project, not the App project.
//
// apps/api and apps/app live in SEPARATE Trigger.dev projects. The tasks this
// service triggers (annex-iv-generator, ai-system-auto-classify,
// post-market-monitoring, …) are deployed to the API project (matproof-TcAe /
// proj_ynlv). But the shared deploy secrets set TRIGGER_SECRET_KEY to the APP
// project's key — correct for apps/app, wrong for us. With the app key, every
// tasks.trigger() here fires into the App project, where the task does not
// exist, and the run hangs forever as PENDING_VERSION.
//
// Prod injects the API project's key separately as TRIGGER_SECRET_KEY_API. The
// SDK reads TRIGGER_SECRET_KEY, so alias it here — BEFORE any @trigger.dev
// import — so the SDK binds to the project where our tasks actually live.
if (process.env.TRIGGER_SECRET_KEY_API) {
  process.env.TRIGGER_SECRET_KEY = process.env.TRIGGER_SECRET_KEY_API;
}
