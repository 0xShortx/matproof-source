'use client';

/**
 * JWTManager - Manages JWT cookie lifecycle.
 *
 * The JWT is stored in an HttpOnly cookie (set by the server).
 * JavaScript cannot read it, but it is sent automatically with every
 * fetch request that includes `credentials: 'include'`.
 *
 * This manager's job is to periodically refresh the cookie before expiry
 * by calling the /api/auth/jwt-cookie endpoint.
 */
class JWTManager {
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshPromise: Promise<boolean> | null = null;
  private lastRefreshAttempt: number = 0;
  private initialized = false;
  private readonly REFRESH_INTERVAL = 10 * 60 * 1000; // Refresh every 10 minutes (JWT expires in 15m)
  private readonly REFRESH_COOLDOWN = 2000; // 2 seconds cooldown between refresh attempts

  /**
   * Refresh the JWT HttpOnly cookie by calling the server endpoint.
   * The server validates the session and sets a fresh JWT cookie.
   * Returns true if refresh succeeded, false otherwise.
   */
  async refreshCookie(): Promise<boolean> {
    // If a refresh is already in progress, wait for it
    if (this.refreshPromise) {
      return await this.refreshPromise;
    }

    // Enforce cooldown period
    const now = Date.now();
    const timeSinceLastAttempt = now - this.lastRefreshAttempt;
    if (timeSinceLastAttempt < this.REFRESH_COOLDOWN) {
      return true; // Assume cookie is still valid during cooldown
    }

    this.lastRefreshAttempt = Date.now();
    this.refreshPromise = this._doRefresh();

    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  private async _doRefresh(): Promise<boolean> {
    try {
      const response = await fetch('/api/auth/jwt-cookie', {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        this.scheduleRefresh();
        return true;
      }

      if (response.status === 401) {
        // Session expired, stop refreshing
        this.cleanup();
        return false;
      }

      console.warn('[JWTManager] Failed to refresh JWT cookie:', response.status);
      return false;
    } catch (error) {
      console.error('[JWTManager] Error refreshing JWT cookie:', error);
      return false;
    }
  }

  /**
   * Schedule the next automatic cookie refresh.
   */
  private scheduleRefresh(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    this.refreshTimer = setTimeout(async () => {
      await this.refreshCookie();
    }, this.REFRESH_INTERVAL);
  }

  /**
   * Initialize the JWT manager. Call once on app start.
   * Immediately refreshes the cookie and sets up the schedule.
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // Refresh the cookie immediately to ensure it's set
    await this.refreshCookie();
  }

  /**
   * Force a cookie refresh (e.g., after a 401 error).
   */
  async forceRefresh(): Promise<boolean> {
    this.lastRefreshAttempt = 0; // Reset cooldown
    return await this.refreshCookie();
  }

  /**
   * Clean up timers.
   */
  cleanup(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.initialized = false;
  }
}

// Export a singleton instance
export const jwtManager = new JWTManager();

// Auto-initialize when imported in the browser
if (typeof window !== 'undefined') {
  jwtManager.initialize();
}
