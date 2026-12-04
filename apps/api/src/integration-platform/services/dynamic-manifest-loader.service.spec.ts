import { DynamicManifestLoaderService } from './dynamic-manifest-loader.service';
import type { DynamicIntegrationRepository } from '../repositories/dynamic-integration.repository';

jest.mock('@matproof/db', () => ({ db: {} }));
jest.mock('@matproof/integration-platform', () => ({
  registry: { refreshDynamic: jest.fn() },
}));

/**
 * The loader must not poll the database once it has loaded. A standing 60s
 * interval kept both Neon computes awake 24/7 (Aug–Sep 2026, ~$30/mo), because
 * Neon only scales to zero after 5–10 idle minutes. Freshness comes from
 * invalidateCache() on every controller write instead.
 */
describe('DynamicManifestLoaderService', () => {
  let findActive: jest.Mock;
  let service: DynamicManifestLoaderService;

  beforeEach(() => {
    jest.useFakeTimers();
    findActive = jest.fn().mockResolvedValue([]);
    service = new DynamicManifestLoaderService({
      findActive,
    } as unknown as DynamicIntegrationRepository);
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.useRealTimers();
  });

  it('does not query the database again after a successful boot load', async () => {
    await service.onModuleInit();
    expect(findActive).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(60 * 60_000);

    expect(findActive).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('retries after a failed boot load, then stops once it succeeds', async () => {
    findActive
      .mockRejectedValueOnce(new Error("Can't reach database server"))
      .mockRejectedValueOnce(new Error("Can't reach database server"))
      .mockResolvedValue([]);

    await service.onModuleInit();
    expect(findActive).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(60_000);
    expect(findActive).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(60_000);
    expect(findActive).toHaveBeenCalledTimes(3);

    await jest.advanceTimersByTimeAsync(60 * 60_000);
    expect(findActive).toHaveBeenCalledTimes(3);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('reloads from the database when the cache is invalidated', async () => {
    await service.onModuleInit();
    await service.invalidateCache();
    expect(findActive).toHaveBeenCalledTimes(2);
  });
});
