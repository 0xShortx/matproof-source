/**
 * Turns "we are out of browser slots" into an answer callers can act on.
 *
 * Browserbase enforces a per-project concurrency limit. Exceeding it does not
 * come back as a clean 429 through the SDK — on 2026-07-30, with the project at
 * `concurrency: 1`, two simultaneous session requests produced:
 *
 *   req1 -> {"statusCode":500,"message":"Internal server error"}
 *   req2 -> {"sessionId":"bf79e651-..."}
 *
 * A 500 is the worst available answer: it is indistinguishable from a real
 * outage, so a caller cannot tell "try again in a moment" from "something is
 * broken", and a customer with several vendors connected hits it as a matter of
 * course rather than as an edge case.
 *
 * Two things are needed, and they are different:
 *
 *  - Serialisation, here: only let one session-create run at a time per process,
 *    so concurrent callers wait instead of racing into a limit.
 *  - Classification, here: if the limit is hit anyway, say so as a capacity
 *    problem rather than a server error.
 *
 * Serialisation is per-process, which is honest about its limit: it does not
 * coordinate across API replicas or Trigger.dev workers. It removes the
 * self-inflicted races (a UI opening two connects, a fan-out over vendors) but
 * it is not a distributed lock, and it is not a substitute for raising the
 * project's concurrency. With the limit at 1, browser work is effectively
 * single-file regardless.
 */

export class BrowserCapacityError extends Error {
  readonly isCapacity = true;

  constructor(message: string) {
    super(message);
    this.name = 'BrowserCapacityError';
  }
}

/**
 * Recognises a concurrency rejection across the shapes it can arrive in: an
 * HTTP status on the SDK error, or the wording of the message. Both are checked
 * because the SDK does not surface a stable code for it, and matching on prose
 * alone would silently stop working after any upstream copy change.
 */
export function isConcurrencyLimitError(error: unknown): boolean {
  const status =
    (error as { status?: number; statusCode?: number })?.status ??
    (error as { statusCode?: number })?.statusCode;
  if (status === 429) return true;

  const message = error instanceof Error ? error.message : String(error ?? '');
  return /concurren|too many sessions|limit reached|rate limit/i.test(message);
}

/**
 * Runs `task` with at most one in flight at a time, FIFO.
 *
 * Deliberately a plain promise chain rather than a semaphore library: the queue
 * depth we care about is small, and the failure mode to avoid is a rejected task
 * breaking the chain for everyone behind it — hence the `catch` that keeps the
 * tail alive while still delivering the rejection to its own caller.
 */
export class SessionGate {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task, task);
    // Swallow only on the chain, never on the caller's promise.
    this.tail = result.catch(() => undefined);
    return result;
  }
}
