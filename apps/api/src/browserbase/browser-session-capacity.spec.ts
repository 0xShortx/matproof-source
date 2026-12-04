import {
  BrowserCapacityError,
  isConcurrencyLimitError,
  SessionGate,
} from './browser-session-capacity';

describe('isConcurrencyLimitError', () => {
  it('recognises a 429 status', () => {
    expect(isConcurrencyLimitError({ status: 429 })).toBe(true);
    expect(isConcurrencyLimitError({ statusCode: 429 })).toBe(true);
  });

  it('recognises concurrency wording, since the SDK exposes no stable code', () => {
    expect(
      isConcurrencyLimitError(new Error('Concurrency limit reached')),
    ).toBe(true);
    expect(
      isConcurrencyLimitError(new Error('too many sessions running')),
    ).toBe(true);
  });

  it('does not treat unrelated failures as capacity', () => {
    // The bug being fixed presented AS a 500, so a blanket "500 means capacity"
    // would mask genuine outages behind a retry-later message.
    expect(isConcurrencyLimitError({ status: 500 })).toBe(false);
    expect(isConcurrencyLimitError(new Error('Internal server error'))).toBe(
      false,
    );
    expect(isConcurrencyLimitError(new Error('ECONNREFUSED'))).toBe(false);
    expect(isConcurrencyLimitError(undefined)).toBe(false);
  });
});

describe('SessionGate', () => {
  it('runs one at a time, so callers queue instead of racing the limit', async () => {
    const gate = new SessionGate();
    let active = 0;
    let maxActive = 0;

    const task = async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return 'ok';
    };

    await Promise.all([
      gate.run(task),
      gate.run(task),
      gate.run(task),
      gate.run(task),
    ]);
    expect(maxActive).toBe(1);
  });

  it('preserves FIFO order', async () => {
    const gate = new SessionGate();
    const order: number[] = [];
    await Promise.all(
      [1, 2, 3].map((n) =>
        gate.run(async () => {
          await new Promise((r) => setTimeout(r, 5));
          order.push(n);
        }),
      ),
    );
    expect(order).toEqual([1, 2, 3]);
  });

  it('a rejection reaches its own caller and does not break the queue', async () => {
    // The failure mode that would make this worse than no gate: one failed
    // session-create poisoning the chain so every later caller hangs or fails.
    const gate = new SessionGate();
    const failed = gate.run(async () => {
      throw new BrowserCapacityError('busy');
    });
    await expect(failed).rejects.toThrow('busy');

    await expect(gate.run(async () => 'still works')).resolves.toBe(
      'still works',
    );
  });

  it('survives several consecutive failures', async () => {
    const gate = new SessionGate();
    for (let i = 0; i < 3; i++) {
      await expect(
        gate.run(async () => Promise.reject(new Error(`boom ${i}`))),
      ).rejects.toThrow(`boom ${i}`);
    }
    await expect(gate.run(async () => 'ok')).resolves.toBe('ok');
  });
});
