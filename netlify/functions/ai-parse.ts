import { extractJson, normalizeParsed } from '../../src/lib/parse';
import type { ParsedShoot } from '../../src/lib/types';

/**
 * Server-side proxy for the AI helper.
 *
 * The OpenRouter key lives in this function's environment and is never sent to
 * the browser. The same handler is loaded by Vite's dev middleware, so local
 * development exercises the real code path.
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_NOTES_LENGTH = 6000;
const UPSTREAM_DEADLINE_MS = 12_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 12;
const MODELS_PER_WAVE = 3;

/** Only free models are allowed; OPENROUTER_MODEL can pick another free one. */
const FREE_MODEL_FALLBACKS = [
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'openrouter/free',
];

const SYSTEM_PROMPT = `You turn messy production notes into a call sheet. Return ONLY a JSON object, no markdown, with this exact shape:
{
  "title": string | null,
  "date": "YYYY-MM-DD" | null,
  "location": string | null,
  "callTime": "HH:MM" | null,
  "scenes": [{ "number": string, "description": string, "time": "HH:MM" }],
  "cast": [{ "name": string, "character": string, "time": "HH:MM" }]
}

Rules:
- All times are 24-hour "HH:MM". Convert 7:30 PM to "19:30".
- "number" is the scene number as written, such as "1", "12A", or "SC-03".
- A scene's time is when it is scheduled to shoot. A cast member's time is their call time.
- Split "Name as Character" into name and character. If no character is given, use "".
- Use null for missing header fields and [] for empty arrays.
- Never invent scenes, cast, dates, locations, or times. Only extract what is present.
- Keep descriptions short and preserve the writer's wording.
- If the notes contain no scene or cast rows with times, return empty arrays.`;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return (
    request.headers.get('x-nf-client-connection-ip') ||
    forwarded?.split(',')[0]?.trim() ||
    'local'
  );
}

// Best-effort, per-instance protection for the shared OpenRouter quota.
const buckets = new Map<string, { count: number; resetAt: number }>();

function allowRequest(key: string): boolean {
  const now = Date.now();
  if (buckets.size > 500) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX) return false;
  existing.count += 1;
  return true;
}

function isFreeModel(model: string): boolean {
  return model.endsWith(':free') || model === 'openrouter/free';
}

function freeModels(): string[] {
  const requested = (process.env.OPENROUTER_MODEL ?? '').trim();
  const candidates = [requested, ...FREE_MODEL_FALLBACKS];
  const allowed = candidates.filter((model) => model && isFreeModel(model));
  return [...new Set(allowed)];
}

type ModelAttempt =
  | { ok: true; parsed: ParsedShoot; model: string }
  | { ok: false; model: string; reason: string };

async function askModel(
  model: string,
  apiKey: string,
  notes: string,
  signal: AbortSignal,
): Promise<ModelAttempt> {
  try {
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'Callboard',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `Production notes:\n"""\n${notes}\n"""` },
        ],
        temperature: 0.1,
        max_tokens: 1500,
        // Cap thinking tokens: "effort: low" still let some free reasoning
        // models burn the whole 1500-token budget and return no content.
        reasoning: { max_tokens: 128 },
        response_format: { type: 'json_object' },
      }),
      signal,
    });

    if (!response.ok) {
      return { ok: false, model, reason: `http_${response.status}` };
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return { ok: false, model, reason: 'empty_reply' };

    const parsed = normalizeParsed(extractJson(content));
    if (parsed.scenes.length + parsed.cast.length === 0) {
      return { ok: false, model, reason: 'no_rows' };
    }
    return { ok: true, parsed, model };
  } catch (error) {
    const reason = error instanceof Error ? error.name : 'fetch_failed';
    return { ok: false, model, reason };
  }
}

async function raceModels(
  models: string[],
  apiKey: string,
  notes: string,
): Promise<ParsedShoot> {
  // Race free models so one rate-limited or stalled provider doesn't sink the
  // helper. Promise.any returns as soon as one model succeeds.
  const attempts = models.map(async (model) => {
    const attempt = await askModel(model, apiKey, notes, AbortSignal.timeout(UPSTREAM_DEADLINE_MS));
    if (!attempt.ok) {
      console.warn(`[ai-parse] ${model} failed: ${attempt.reason}`);
      throw new Error(attempt.reason);
    }
    return attempt.parsed;
  });
  return Promise.any(attempts);
}

async function parseWithAi(notes: string, apiKey: string): Promise<ParsedShoot> {
  const models = freeModels();
  if (models.length === 0) throw new Error('No free model configured.');

  // Try small waves so a busy wave spills over to the next batch of free
  // models without firing every request at once.
  for (let index = 0; index < models.length; index += MODELS_PER_WAVE) {
    const wave = models.slice(index, index + MODELS_PER_WAVE);
    try {
      return await raceModels(wave, apiKey, notes);
    } catch {
      // Every model in this wave failed; try the next wave if there is one.
    }
  }
  throw new Error('All models failed.');
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return json(405, { error: 'Use POST.' });
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (contentLength > 20_000) {
    return json(413, { error: 'That is more text than the helper can take.' });
  }

  let notes = '';
  try {
    const body = (await request.json()) as { text?: unknown };
    notes = typeof body.text === 'string' ? body.text.trim() : '';
  } catch {
    return json(400, { error: 'Send a JSON body with a "text" field.' });
  }

  if (!notes) return json(400, { error: 'Paste a scene list first.' });
  if (notes.length > MAX_NOTES_LENGTH) {
    return json(413, { error: 'That is more text than the helper can take.' });
  }

  if (!allowRequest(clientKey(request))) {
    return json(429, { error: 'Too many requests. Wait a minute and try again.' });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return json(503, { error: 'The AI helper is not configured on this deployment.' });
  }

  try {
    const shoot = await parseWithAi(notes, apiKey);
    return json(200, { shoot });
  } catch (error) {
    console.warn('[ai-parse] request failed', error instanceof Error ? error.message : 'unknown');
    return json(502, { error: 'The AI helper is busy right now. Try again in a moment.' });
  }
}
