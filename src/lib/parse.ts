import { isValidISODate, isValidTime, toISODate } from './time';
import type { ParsedShoot } from './types';

export function emptyParsed(): ParsedShoot {
  return { title: '', date: '', location: '', callTime: '', scenes: [], cast: [] };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function tidy(value: unknown, maxLength = 240): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\-–—|:;,\s]+/, '')
    .replace(/[\-–—|:;,\s]+$/, '')
    .slice(0, maxLength)
    .trim();
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function normalizeSceneNumber(value: string): string {
  const clean = value.trim();
  const match = /^(\d{1,2})([A-Za-z]?)$/.exec(clean);
  if (!match) return clean.slice(0, 12);
  return `${match[1].padStart(2, '0')}${match[2].toUpperCase()}`;
}

type TimeHit = { time: string; index: number; length: number; raw: string };

const COLON_TIME = /(?<![\d:])([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(a\.?m\.?|p\.?m\.?))?(?![a-z\d])/gi;
const HOUR_MERIDIEM = /(?<![\d:])([01]?\d|2[0-3])\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi;

function to24Hour(hourText: string, minuteText: string, meridiem?: string): string | null {
  let hour = Number(hourText);
  const minute = Number(minuteText);
  if (meridiem) {
    const isPm = meridiem.toLowerCase().startsWith('p');
    if (hour === 12) hour = isPm ? 12 : 0;
    else if (isPm) hour += 12;
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${pad2(hour)}:${pad2(minute)}`;
}

function collect(regex: RegExp, text: string): RegExpExecArray[] {
  const hits: RegExpExecArray[] = [];
  regex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    hits.push(match);
    if (match[0].length === 0) regex.lastIndex += 1;
  }
  regex.lastIndex = 0;
  return hits;
}

/** Finds the last clock time in a line, preferring "8:15" over "8 pm". */
export function findLastTime(text: string): TimeHit | null {
  const colonHits = collect(COLON_TIME, text);
  if (colonHits.length > 0) {
    const match = colonHits[colonHits.length - 1];
    const time = to24Hour(match[1], match[2], match[3]);
    if (time) return { time, index: match.index, length: match[0].length, raw: match[0] };
  }
  const hourHits = collect(HOUR_MERIDIEM, text);
  if (hourHits.length > 0) {
    const match = hourHits[hourHits.length - 1];
    const time = to24Hour(match[1], '00', match[2]);
    if (time) return { time, index: match.index, length: match[0].length, raw: match[0] };
  }
  return null;
}

export function parseTimeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return findLastTime(value)?.time ?? '';
}

export function normalizeTimeValue(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (!Number.isInteger(value) || value < 0 || value > 2359) return '';
    const text = String(value).padStart(4, '0');
    const candidate = `${text.slice(0, 2)}:${text.slice(2)}`;
    return isValidTime(candidate) ? candidate : '';
  }
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (isValidTime(text)) return text;
  if (/^\d{3,4}$/.test(text)) {
    const padded = text.padStart(4, '0');
    const candidate = `${padded.slice(0, 2)}:${padded.slice(2)}`;
    if (isValidTime(candidate)) return candidate;
  }
  return parseTimeText(text);
}

export function parseDateText(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) return isValidISODate(iso[0]) ? iso[0] : '';

  const dmy = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/.exec(text);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const year = Number(dmy[3]);
    // Day-first unless the second number can only be a day.
    const day = first > 12 || second <= 12 ? first : second;
    const month = first > 12 || second <= 12 ? second : first;
    const candidate = new Date(year, month - 1, day, 12);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month - 1 &&
      candidate.getDate() === day &&
      year >= 2000 &&
      year <= 2100
    ) {
      return toISODate(candidate);
    }
  }

  if (!/\b(19|20|21)\d{2}\b/.test(text)) return '';
  const cleaned = text
    .replace(/^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, '')
    .replace(/(\d)(st|nd|rd|th)\b/gi, '$1')
    .replace(/\bof\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    if (year >= 2000 && year <= 2100) return toISODate(parsed);
  }
  return '';
}

function unwrapParsed(raw: unknown): Record<string, unknown> | null {
  const record = asRecord(raw);
  if (!record) return null;
  const known = [
    'title',
    'production',
    'project',
    'date',
    'location',
    'callTime',
    'call_time',
    'generalCall',
    'scenes',
    'shots',
    'cast',
    'talent',
  ];
  if (known.some((key) => key in record)) return record;
  for (const key of ['shoot', 'callSheet', 'call_sheet', 'data', 'result']) {
    const inner = asRecord(record[key]);
    if (inner) return unwrapParsed(inner);
  }
  return record;
}

/** Validates and cleans an untrusted JSON value from the AI or the network. */
export function normalizeParsed(raw: unknown): ParsedShoot {
  const out = emptyParsed();
  const record = unwrapParsed(raw);
  if (!record) return out;

  out.title = tidy(record.title ?? record.production ?? record.project ?? record.name, 120);
  out.date = parseDateText(record.date ?? record.shootDate ?? record.shoot_date);
  out.location = tidy(record.location ?? record.address ?? record.venue, 200);
  out.callTime = normalizeTimeValue(
    record.callTime ?? record.call_time ?? record.generalCall ?? record.general_call ?? record.crewCall,
  );

  const scenes = Array.isArray(record.scenes)
    ? record.scenes
    : Array.isArray(record.shots)
      ? record.shots
      : [];
  scenes.slice(0, 80).forEach((item, index) => {
    const scene = asRecord(item);
    if (!scene) return;
    const rawNumberValue =
      scene.number ?? scene.scene ?? scene.sceneNumber ?? scene.scene_number ?? scene.no ?? '';
    const rawNumber =
      typeof rawNumberValue === 'number' ? String(rawNumberValue) : rawNumberValue;
    const number = normalizeSceneNumber(tidy(rawNumber, 12));
    const description = tidy(
      scene.description ?? scene.summary ?? scene.action ?? scene.title ?? scene.text,
      240,
    );
    const time = normalizeTimeValue(
      scene.time ?? scene.shootTime ?? scene.shoot_time ?? scene.start ?? scene.at,
    );
    if (!description && !number) return;
    out.scenes.push({
      number: number || String(index + 1).padStart(2, '0'),
      description,
      time,
    });
  });

  const cast = Array.isArray(record.cast)
    ? record.cast
    : Array.isArray(record.talent)
      ? record.talent
      : [];
  cast.slice(0, 80).forEach((item) => {
    const member = asRecord(item);
    if (!member) return;
    const name = tidy(member.name ?? member.actor ?? member.cast ?? member.performer, 80);
    const character = tidy(member.character ?? member.role ?? member.as ?? member.part, 80);
    const time = normalizeTimeValue(
      member.time ?? member.callTime ?? member.call_time ?? member.call ?? member.at,
    );
    if (!name) return;
    out.cast.push({ name, character, time });
  });

  return out;
}

/** Pulls a JSON object out of a model reply, with or without code fences. */
export function extractJson(text: string): unknown | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidates = [fenced?.[1], trimmed].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate.trim());
    } catch {
      const start = candidate.indexOf('{');
      const end = candidate.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(candidate.slice(start, end + 1));
        } catch {
          // try the next candidate
        }
      }
    }
  }
  return null;
}

function stripLinePrefix(line: string): string {
  return line.replace(/^[\s\-*•–—]+/, '').trim();
}

function stripTimeFromLine(line: string, hit: TimeHit): string {
  return tidy(line.slice(0, hit.index) + ' ' + line.slice(hit.index + hit.length));
}

function looksLikeSection(line: string, names: string): boolean {
  const lower = line.toLowerCase().replace(/[:\s]+$/g, '').trim();
  return new RegExp(`^(?:${names})(?:\\s+list)?$`).test(lower);
}

const HEADER_KEYS: Record<string, 'title' | 'date' | 'location' | 'callTime'> = {
  title: 'title',
  production: 'title',
  project: 'title',
  shoot: 'title',
  name: 'title',
  date: 'date',
  'shoot date': 'date',
  location: 'location',
  address: 'location',
  venue: 'location',
  'general call': 'callTime',
  'general call time': 'callTime',
  'call time': 'callTime',
  'crew call': 'callTime',
};

/**
 * A deterministic fallback for when the AI proxy is unavailable. It handles
 * the common ways people write a scene list: "SCENE 1 — Description — 08:15",
 * "1. Description 8:15am", plus CAST blocks with "Name as Character — 07:45".
 */
export function parseLocally(raw: string): ParsedShoot {
  const out = emptyParsed();
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  let section: 'scene' | 'cast' | null = null;
  let nextScene = 1;

  for (const original of lines) {
    const line = stripLinePrefix(original);

    if (looksLikeSection(line, 'scenes?|shot ?list|scene list|schedule')) {
      section = 'scene';
      continue;
    }
    if (looksLikeSection(line, 'cast(?: members?)?|talent|characters')) {
      section = 'cast';
      continue;
    }
    if (/^call sheet$/i.test(line)) continue;

    // "General call: 07:30" or "General call 07:30"
    const general = /^(?:general|crew)\s+call(?:\s+time)?\s*[:\-–—]?\s*(.+)$/i.exec(line);
    if (general) {
      const time = parseTimeText(general[1]);
      if (time) out.callTime = time;
      continue;
    }

    const field = /^([A-Za-z ]{2,20})\s*[:\-–—]\s*(.+)$/.exec(line);
    if (field) {
      const kind = HEADER_KEYS[field[1].trim().toLowerCase()];
      if (kind) {
        const value = field[2].trim();
        if (kind === 'date') {
          const date = parseDateText(value);
          if (date) out.date = date;
        } else if (kind === 'callTime') {
          const time = parseTimeText(value);
          if (time) out.callTime = time;
        } else if (kind === 'title') {
          const title = tidy(value.replace(/\s*[—–-]\s*call sheet\s*$/i, ''), 120);
          if (title) out.title = title;
        } else {
          const location = tidy(value, 200);
          if (location) out.location = location;
        }
        continue;
      }
    }

    const timeHit = findLastTime(line);
    if (!timeHit) continue;
    let rest = stripTimeFromLine(line, timeHit);
    if (!rest) continue;

    const explicitScene = /^(?:scene|sc|shot)\s*\.?\s*#?\s*(\d{1,3}[A-Za-z]?)(?![A-Za-z0-9])[\s.\-–—:|]*/i.exec(
      rest,
    );
    const leadingNumber = /^#?(\d{1,3}[A-Za-z]?)(?:\s*[.)\-–—:|]\s*|\s+)(.*)$/.exec(rest);
    const asMatch = /^(.+?)\s+(?:as|playing)\s+(.+)$/i.exec(rest);

    let kind: 'scene' | 'cast' | null = section;
    if (!kind) {
      if (explicitScene || leadingNumber) kind = 'scene';
      else if (asMatch) kind = 'cast';
    }

    if (kind === 'scene') {
      let number = '';
      let description = rest;
      if (explicitScene) {
        number = explicitScene[1];
        description = tidy(rest.slice(explicitScene[0].length));
      } else if (leadingNumber) {
        number = leadingNumber[1];
        description = tidy(leadingNumber[2]);
      } else {
        number = String(nextScene);
      }
      if (!description) continue;
      number = normalizeSceneNumber(number || String(nextScene));
      const numeric = Number(/^(\d+)/.exec(number)?.[1] ?? '0');
      if (numeric >= nextScene) nextScene = numeric + 1;
      out.scenes.push({ number, description, time: timeHit.time });
      continue;
    }

    if (kind === 'cast') {
      rest = rest.replace(/^(?:cast|talent|call)\s*[:\-–—]?\s*/i, '').trim();
      let name = '';
      let character = '';

      const asInline = /^(.+?)\s+(?:as|playing)\s+(.+)$/i.exec(rest);
      const paren = /^(.+?)\s*\((.+)\)$/.exec(rest);
      if (asInline) {
        name = tidy(asInline[1], 80);
        character = tidy(asInline[2], 80);
      } else if (paren) {
        name = tidy(paren[1], 80);
        character = tidy(paren[2], 80);
      } else {
        const parts = rest
          .split(/\s+[—–|]\s+|\s+-\s+|\s*[;]\s*/)
          .map((part) => tidy(part, 80))
          .filter(Boolean);
        if (parts.length >= 2) {
          name = parts[0];
          character = parts[1];
        } else {
          const comma = rest.split(/\s*,\s*/).map((part) => tidy(part, 80)).filter(Boolean);
          if (comma.length >= 2) {
            name = comma[0];
            character = comma.slice(1).join(', ');
          } else {
            name = tidy(rest, 80);
          }
        }
      }

      if (!name) continue;
      out.cast.push({ name, character, time: timeHit.time });
    }
  }

  return out;
}
