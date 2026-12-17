import { normalizeParsed, parseLocally } from './parse';
import type { ParsedShoot } from './types';

export type ParseSource = 'ai' | 'local';

export type ParseResult = {
  parsed: ParsedShoot;
  source: ParseSource;
  /** Set when the AI proxy was unavailable and the fallback ran. */
  note?: string;
};

function itemCount(parsed: ParsedShoot): number {
  return parsed.scenes.length + parsed.cast.length;
}

class ParseError extends Error {}

/**
 * Sends notes to our own server-side proxy. The OpenRouter key never reaches
 * the browser; if the proxy is missing or busy, we fall back to a deterministic
 * on-device parser so the feature still works.
 */
export async function parseNotes(text: string, signal?: AbortSignal): Promise<ParseResult> {
  const notes = text.trim();
  if (notes.length < 5) throw new ParseError('Paste a scene list with times first.');

  let note = '';
  try {
    const endpoint = new URL('api/ai-parse', document.baseURI).toString();
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: notes }),
      signal,
    });

    if (!response.ok) {
      let message = '';
      try {
        const body = (await response.json()) as { error?: unknown };
        if (typeof body.error === 'string') message = body.error;
      } catch {
        // Not JSON: probably a static host's 404 page.
      }
      note =
        response.status === 503 || !message
          ? "AI service isn't available on this deployment, so these were parsed on this device."
          : "The AI helper didn't answer, so these were parsed on this device.";
      throw new Error(message || 'AI helper unavailable');
    }

    const data = (await response.json()) as { shoot?: unknown };
    const parsed = normalizeParsed(data.shoot ?? data);
    if (itemCount(parsed) === 0) {
      note = "The AI reply wasn't usable, so these were parsed on this device.";
      throw new Error('The AI reply had no scenes or cast.');
    }
    return { parsed, source: 'ai' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    const local = parseLocally(notes);
    if (itemCount(local) > 0) {
      return {
        parsed: local,
        source: 'local',
        note: note || "AI wasn't available, so these were parsed on this device.",
      };
    }
    throw new ParseError(
      'No scenes or cast found. Try lines like “Scene 1 — Platform at dawn — 08:15” or “Maya Chen as Maya — 07:45”.',
    );
  }
}
