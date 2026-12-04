import { runAllChecks } from '../checks';
import { collectInstalledApps } from '../inventory';
import { CHECK_INTERVAL_MS, INVENTORY_INTERVAL_MS } from '../shared/constants';
import type { CheckResult } from '../shared/types';
import { log } from './logger';
import { reportCheckResults } from './reporter';
import {
  getAuth,
  getCheckInterval,
  getLastInventoryAt,
  setLastCheckResults,
  setLastInventory,
} from './store';

let checkTimer: ReturnType<typeof setInterval> | null = null;
let inventoryTimer: ReturnType<typeof setInterval> | null = null;
let isRunning = false;
let isCollectingInventory = false;

type CheckCallback = (results: CheckResult[], isCompliant: boolean) => void;
type SessionExpiredCallback = () => void;
type DevicesNotFoundCallback = () => void;

let onSessionExpired: SessionExpiredCallback | null = null;
let onDevicesNotFound: DevicesNotFoundCallback | null = null;

/**
 * Registers a callback for when the session token is rejected (401).
 */
export function setSessionExpiredHandler(handler: SessionExpiredCallback): void {
  onSessionExpired = handler;
}

/**
 * Registers a callback for when all device IDs return 404 (stale registrations).
 */
export function setDevicesNotFoundHandler(handler: DevicesNotFoundCallback): void {
  onDevicesNotFound = handler;
}

/**
 * Starts the periodic compliance check scheduler.
 * Runs an initial check immediately, then repeats on the configured interval.
 * Also starts a separate longer-cadence timer for the installed-apps
 * inventory (which takes 15–45s and would feel sluggish hourly).
 */
export function startScheduler(onCheckComplete: CheckCallback): void {
  if (checkTimer) {
    clearInterval(checkTimer);
  }
  if (inventoryTimer) {
    clearInterval(inventoryTimer);
  }

  // Run immediately
  runChecksAndReport(onCheckComplete);

  // Then schedule periodic checks
  const interval = getCheckInterval() || CHECK_INTERVAL_MS;
  checkTimer = setInterval(() => {
    runChecksAndReport(onCheckComplete);
  }, interval);

  // Kick off an inventory collection on startup (async, doesn't block
  // the first check-in). Then refresh on the longer cadence.
  void runInventoryCollection();
  inventoryTimer = setInterval(() => {
    void runInventoryCollection();
  }, INVENTORY_INTERVAL_MS);

  log(
    `Scheduler started: checks every ${interval / 1000 / 60} minutes, inventory every ${INVENTORY_INTERVAL_MS / 1000 / 60 / 60}h`,
  );
}

/**
 * Stops the periodic scheduler.
 */
export function stopScheduler(): void {
  if (checkTimer) {
    clearInterval(checkTimer);
    checkTimer = null;
  }
  if (inventoryTimer) {
    clearInterval(inventoryTimer);
    inventoryTimer = null;
  }
  log('Scheduler stopped');
}

/**
 * Triggers an immediate check run outside the normal schedule.
 */
export async function runChecksNow(onCheckComplete: CheckCallback): Promise<void> {
  await runChecksAndReport(onCheckComplete);
}

/**
 * Refreshes the installed-apps inventory cache. The next check-in will
 * include the latest inventory in its payload.
 */
async function runInventoryCollection(): Promise<void> {
  if (isCollectingInventory) {
    log('Inventory collection already in progress, skipping');
    return;
  }
  isCollectingInventory = true;
  try {
    const apps = await collectInstalledApps();
    if (apps !== null) {
      setLastInventory(apps);
      log(`Inventory refreshed: ${apps.length} apps cached`);
    }
  } catch (error) {
    log(`Inventory collection failed: ${error}`, 'ERROR');
  } finally {
    isCollectingInventory = false;
  }
}

/**
 * Runs all checks and reports results to ALL registered organizations.
 */
async function runChecksAndReport(onCheckComplete: CheckCallback): Promise<void> {
  if (isRunning) {
    log('Check already in progress, skipping');
    return;
  }

  const auth = getAuth();
  if (!auth) {
    log('Not authenticated, skipping check');
    return;
  }

  isRunning = true;

  try {
    log(`Running compliance checks (reporting to ${auth.organizations.length} org(s))...`);
    const results = await runAllChecks();
    setLastCheckResults(results);

    // Report to all organizations
    const { isCompliant, sessionExpired, allDevicesNotFound } = await reportCheckResults(results);

    if (sessionExpired) {
      log('Session expired during check-in, triggering re-authentication');
      onSessionExpired?.();
      return;
    }

    if (allDevicesNotFound) {
      log('All device IDs returned 404, triggering re-registration');
      onDevicesNotFound?.();
      return;
    }

    log(`Check complete: ${isCompliant ? 'COMPLIANT' : 'NON-COMPLIANT'}`);
    onCheckComplete(results, isCompliant);
  } catch (error) {
    log(`Error during check cycle: ${error}`, 'ERROR');
    const results: CheckResult[] = [
      {
        checkType: 'disk_encryption' as const,
        passed: false,
        details: { method: 'error', raw: String(error), message: 'Check cycle failed' },
        checkedAt: new Date().toISOString(),
      },
    ];
    onCheckComplete(results, false);
  } finally {
    isRunning = false;
  }
}
