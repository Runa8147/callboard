import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from '../../netlify/functions/ai-parse';

const ORIGINAL_KEY = process.env.OPENROUTER_API_KEY;
const ORIGINAL_MODEL = process.env.OPENROUTER_MODEL;

function post(body: unknown): Request {
  return new Request('http://localhost/api/ai-parse', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

afterEach(() => {
  if (ORIGINAL_KEY === undefined) delete process.env.OPENROUTER_API_KEY;
  else process.env.OPENROUTER_API_KEY = ORIGINAL_KEY;
  if (ORIGINAL_MODEL === undefined) delete process.env.OPENROUTER_MODEL;
  else process.env.OPENROUTER_MODEL = ORIGINAL_MODEL;
  vi.unstubAllGlobals();
});

describe('AI proxy handler', () => {
  it('rejects unsupported methods and bad bodies before calling upstream', async () => {
    expect((await handler(new Request('http://localhost/api/ai-parse'))).status).toBe(405);
    expect((await handler(post('{not json'))).status).toBe(400);
    expect((await handler(post({}))).status).toBe(400);
    expect((await handler(post({ text: '   ' }))).status).toBe(400);
    expect((await handler(post({ text: 'x'.repeat(6001) }))).status).toBe(413);
  });

  it('returns 503 when no server-side key is configured', async () => {
    delete process.env.OPENROUTER_API_KEY;
    const response = await handler(post({ text: 'Scene 1 — Platform — 08:15' }));
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/not configured/i);
  });

  it('uses only free models, caps reasoning, and never leaks the key', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key-should-stay-server-side';
    process.env.OPENROUTER_MODEL = 'openai/gpt-5'; // paid: must be ignored

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Paper Moon',
                  scenes: [{ number: 1, description: 'Platform at dawn', time: '8:15am' }],
                  cast: [{ name: 'Maya Chen', character: 'Maya', time: '7:45' }],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await handler(post({ text: 'Scene 1 — Platform at dawn — 8:15am' }));
    expect(response.status).toBe(200);
    const raw = await response.text();
    expect(raw).not.toContain('test-key-should-stay-server-side');
    expect(raw).not.toContain('sk-or-');

    const data = JSON.parse(raw) as {
      shoot: { title: string; scenes: Array<{ number: string; time: string }> };
    };
    expect(data.shoot.title).toBe('Paper Moon');
    expect(data.shoot.scenes[0]).toEqual({ number: '01', description: 'Platform at dawn', time: '08:15' });

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls.length).toBeGreaterThan(0);
    for (const [url, init] of calls) {
      expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
      const headers = init.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer test-key-should-stay-server-side');
      const payload = JSON.parse(String(init.body)) as {
        model: string;
        reasoning: { max_tokens?: number; effort?: string };
        response_format: { type: string };
      };
      expect(payload.model.endsWith(':free') || payload.model === 'openrouter/free').toBe(true);
      expect(payload.reasoning).toEqual({ max_tokens: 128 });
      expect(payload.response_format.type).toBe('json_object');
    }
  });

  it('returns a friendly 502 when every upstream model fails', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key';
    process.env.OPENROUTER_MODEL = 'z-ai/glm-5.3:free';
    const fetchMock = vi.fn(async () => new Response('rate limited', { status: 429 }));
    vi.stubGlobal('fetch', fetchMock);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const response = await handler(post({ text: 'Scene 1 — Platform — 08:15' }));
    expect(response.status).toBe(502);
    const raw = await response.text();
    expect(raw).toMatch(/busy right now/i);
    expect(raw).not.toContain('test-key');
    expect(warn).toHaveBeenCalled();
    // Spills over to the next wave of free models after the first wave fails.
    expect(fetchMock.mock.calls.length).toBeGreaterThan(3);
  });

  it('falls over to the next wave when the first models are rate-limited', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key';
    process.env.OPENROUTER_MODEL = 'z-ai/glm-5.3:free';
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body)) as { model: string };
      if (payload.model === 'openrouter/free') {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    scenes: [{ number: 1, description: 'Platform at dawn', time: '08:15' }],
                    cast: [],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('rate limited', { status: 429 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const response = await handler(post({ text: 'Scene 1 — Platform — 08:15' }));
    expect(response.status).toBe(200);
    const data = (await response.json()) as { shoot: { scenes: Array<{ time: string }> } };
    expect(data.shoot.scenes[0].time).toBe('08:15');
    const models = fetchMock.mock.calls.map(
      ([, init]) => (JSON.parse(String(init?.body)) as { model: string }).model,
    );
    expect(models).toContain('openrouter/free');
    warn.mockRestore();
  });
});
