import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseNotes } from './ai';

const NOTES = `SCENE 1 — Platform at dawn — 08:15
SCENE 2 — The letter arrives — 09:30
Maya Chen as Maya — 07:45`;

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const spy = vi.fn(handler);
  vi.stubGlobal('fetch', spy);
  return spy;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseNotes', () => {
  it('posts to our own proxy and returns the AI result', async () => {
    const fetchSpy = mockFetch(async () =>
      new Response(
        JSON.stringify({
          shoot: {
            scenes: [{ number: '01', description: 'Platform at dawn', time: '08:15' }],
            cast: [{ name: 'Maya Chen', character: 'Maya', time: '07:45' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await parseNotes(NOTES);
    expect(result.source).toBe('ai');
    expect(result.parsed.scenes[0].description).toBe('Platform at dawn');
    expect(result.parsed.cast[0].name).toBe('Maya Chen');

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/ai-parse');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ text: NOTES });
    expect(JSON.stringify(init.headers)).not.toContain('sk-or-');
  });

  it('falls back to the on-device parser when the AI service is not configured', async () => {
    mockFetch(async () =>
      new Response(JSON.stringify({ error: 'not configured' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const result = await parseNotes(NOTES);
    expect(result.source).toBe('local');
    expect(result.note).toMatch(/available/i);
    expect(result.parsed.scenes).toHaveLength(2);
    expect(result.parsed.cast).toHaveLength(1);
  });

  it('falls back when a static host answers with an HTML 404 page', async () => {
    mockFetch(async () => new Response('<html>Not found</html>', { status: 404 }));
    const result = await parseNotes(NOTES);
    expect(result.source).toBe('local');
    expect(result.parsed.cast[0]).toEqual({ name: 'Maya Chen', character: 'Maya', time: '07:45' });
  });

  it('falls back when the model reply has no rows', async () => {
    mockFetch(async () =>
      new Response(JSON.stringify({ shoot: { scenes: [], cast: [] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const result = await parseNotes(NOTES);
    expect(result.source).toBe('local');
    expect(result.note).toMatch(/wasn't usable/i);
  });

  it('gives a helpful error when neither parser finds anything', async () => {
    mockFetch(async () => new Response('not found', { status: 404 }));
    await expect(parseNotes('Bring warm coats and a flask of tea.')).rejects.toThrow(
      /No scenes or cast found/,
    );
    await expect(parseNotes('   ')).rejects.toThrow(/Paste a scene list/);
  });

  it('does not swallow an aborted request', async () => {
    mockFetch(async () => {
      throw new DOMException('Aborted', 'AbortError');
    });
    await expect(parseNotes(NOTES)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
