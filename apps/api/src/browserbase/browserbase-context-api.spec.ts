import { deleteBrowserbaseContext } from './browserbase-context-api';

describe('deleteBrowserbaseContext', () => {
  const saved = process.env.BROWSERBASE_API_KEY;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env.BROWSERBASE_API_KEY = 'bb_test';
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    if (saved === undefined) delete process.env.BROWSERBASE_API_KEY;
    else process.env.BROWSERBASE_API_KEY = saved;
  });

  it('DELETEs the context with the api key', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204 });
    await deleteBrowserbaseContext('ctx-1');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.browserbase.com/v1/contexts/ctx-1');
    expect(init.method).toBe('DELETE');
    expect(init.headers['X-BB-API-Key']).toBe('bb_test');
  });

  it('treats 404 as success — the desired end state is "gone"', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await expect(deleteBrowserbaseContext('ctx-gone')).resolves.toBeUndefined();
  });

  it('throws on a real failure, so a failed revoke is never reported as done', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await expect(deleteBrowserbaseContext('ctx-1')).rejects.toThrow(/500/);
  });

  it('escapes the id rather than interpolating it raw into the path', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204 });
    await deleteBrowserbaseContext('a/../b');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.browserbase.com/v1/contexts/a%2F..%2Fb',
    );
  });

  it('fails loudly when no api key is configured', async () => {
    delete process.env.BROWSERBASE_API_KEY;
    await expect(deleteBrowserbaseContext('ctx-1')).rejects.toThrow(
      /BROWSERBASE_API_KEY/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
