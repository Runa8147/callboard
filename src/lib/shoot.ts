import { isValidISODate, isValidTime, timeToMinutes, upcomingSaturday } from './time';
import type { CastMember, ParsedShoot, Scene, Shoot, TimelineItem } from './types';

export function makeId(prefix: string): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyShoot(): Shoot {
  return {
    version: 1,
    title: '',
    date: '',
    location: '',
    callTime: '',
    scenes: [],
    cast: [],
    updatedAt: new Date().toISOString(),
  };
}

/** A believable first-run example, dated for the upcoming Saturday. */
export function sampleShoot(now: Date = new Date()): Shoot {
  return {
    version: 1,
    title: 'The Long Way Home',
    date: upcomingSaturday(now),
    location: 'The Old Laundry, 14 Ashford Lane, London E2',
    callTime: '07:30',
    scenes: [
      {
        id: 'sample-scene-1',
        number: '01',
        description: 'Maya waits on the platform as the sun comes up',
        time: '08:15',
      },
      {
        id: 'sample-scene-2',
        number: '02',
        description: 'The letter arrives',
        time: '09:30',
      },
      {
        id: 'sample-scene-3',
        number: '03',
        description: 'Kitchen argument, plates fly',
        time: '11:00',
      },
      {
        id: 'sample-scene-4',
        number: '04',
        description: 'Maya leaves the house for good',
        time: '13:45',
      },
    ],
    cast: [
      { id: 'sample-cast-1', name: 'Maya Chen', character: 'Maya', time: '07:45' },
      { id: 'sample-cast-2', name: 'Jonah Reed', character: 'Kit', time: '08:30' },
      { id: 'sample-cast-3', name: 'Priya Nair', character: 'Detective Shah', time: '12:30' },
    ],
    updatedAt: now.toISOString(),
  };
}

function asString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, maxLength) : '';
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function uniqueId(candidate: unknown, prefix: string, seen: Set<string>): string {
  const clean = asString(candidate, 80);
  let id = clean || makeId(prefix);
  while (seen.has(id)) id = makeId(prefix);
  seen.add(id);
  return id;
}

/**
 * Coerces anything (localStorage, a shared link, a request body) into a valid
 * Shoot. Returns null when there is no object to work with.
 */
export function normalizeShoot(raw: unknown): Shoot | null {
  const record = asRecord(raw);
  if (!record) return null;

  const seenIds = new Set<string>();

  const scenes: Scene[] = [];
  if (Array.isArray(record.scenes)) {
    for (const item of record.scenes.slice(0, 100)) {
      const scene = asRecord(item);
      if (!scene) continue;
      const number = asString(scene.number, 12);
      const description = asString(scene.description, 240);
      const time = asString(scene.time, 5);
      if (!number && !description) continue;
      scenes.push({
        id: uniqueId(scene.id, 'scene', seenIds),
        number,
        description,
        time: isValidTime(time) ? time : '',
      });
    }
  }

  const cast: CastMember[] = [];
  if (Array.isArray(record.cast)) {
    for (const item of record.cast.slice(0, 100)) {
      const member = asRecord(item);
      if (!member) continue;
      const name = asString(member.name, 80);
      const character = asString(member.character, 80);
      const time = asString(member.time, 5);
      if (!name && !character) continue;
      cast.push({
        id: uniqueId(member.id, 'cast', seenIds),
        name,
        character,
        time: isValidTime(time) ? time : '',
      });
    }
  }

  const date = asString(record.date, 10);
  const callTime = asString(record.callTime, 5);
  const updatedAt = asString(record.updatedAt, 40);

  return {
    version: 1,
    title: asString(record.title, 120),
    date: isValidISODate(date) ? date : '',
    location: asString(record.location, 200),
    callTime: isValidTime(callTime) ? callTime : '',
    scenes,
    cast,
    updatedAt: Number.isNaN(Date.parse(updatedAt)) ? new Date().toISOString() : updatedAt,
  };
}

/** Scenes and cast merged into one list, earliest first. Untimed items sort last. */
export function mergeTimeline(shoot: Shoot): TimelineItem[] {
  const items: TimelineItem[] = [
    ...shoot.scenes.map((scene) => ({
      id: scene.id,
      kind: 'scene' as const,
      time: scene.time,
      scene,
    })),
    ...shoot.cast.map((member) => ({
      id: member.id,
      kind: 'cast' as const,
      time: member.time,
      member,
    })),
  ];

  return items.sort((a, b) => {
    const delta = timeToMinutes(a.time) - timeToMinutes(b.time);
    if (delta !== 0 && !Number.isNaN(delta)) return delta;
    if (a.kind !== b.kind) return a.kind === 'scene' ? -1 : 1;
    return 0;
  });
}

export function nextSceneNumber(scenes: Scene[]): string {
  let highest = 0;
  for (const scene of scenes) {
    const match = /^(\d+)/.exec(scene.number.trim());
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return String(highest + 1).padStart(2, '0');
}

export type MergeResult = {
  shoot: Shoot;
  addedScenes: number;
  addedCast: number;
  skippedScenes: number;
  skippedCast: number;
  /** New scenes whose pasted number clashed, so they got the next free one. */
  renumberedScenes: number;
  /** Human labels for header fields that were filled in because they were blank. */
  filled: string[];
};

/** Adds parsed scenes/cast to the sheet without overwriting existing rows. */
export function mergeParsed(shoot: Shoot, parsed: ParsedShoot, now: Date = new Date()): MergeResult {
  const next: Shoot = {
    ...shoot,
    scenes: [...shoot.scenes],
    cast: [...shoot.cast],
    updatedAt: now.toISOString(),
  };
  const filled: string[] = [];

  if (!next.title && parsed.title) {
    next.title = parsed.title;
    filled.push('title');
  }
  if (!next.date && parsed.date && isValidISODate(parsed.date)) {
    next.date = parsed.date;
    filled.push('date');
  }
  if (!next.location && parsed.location) {
    next.location = parsed.location;
    filled.push('location');
  }
  if (!next.callTime && parsed.callTime && isValidTime(parsed.callTime)) {
    next.callTime = parsed.callTime;
    filled.push('call time');
  }

  // Scenes are de-duplicated by content, not by number: a pasted "Scene 1"
  // that clashed and was renumbered on a previous import should still be
  // recognised the second time.
  const sceneContentKeys = new Set(
    shoot.scenes.map((scene) => `${scene.description}|${scene.time}`.toLowerCase()),
  );
  const sceneNumbers = new Set(
    shoot.scenes.map((scene) => scene.number.trim().toLowerCase()).filter(Boolean),
  );
  let addedScenes = 0;
  let skippedScenes = 0;
  let renumberedScenes = 0;
  for (const parsedScene of parsed.scenes) {
    const description = asString(parsedScene.description, 240);
    if (!description) {
      skippedScenes += 1;
      continue;
    }
    const time = isValidTime(parsedScene.time) ? parsedScene.time : '';
    const contentKey = `${description}|${time}`.toLowerCase();
    if (sceneContentKeys.has(contentKey)) {
      skippedScenes += 1;
      continue;
    }

    let number = asString(parsedScene.number, 12) || nextSceneNumber(next.scenes);
    if (sceneNumbers.has(number.toLowerCase())) {
      let candidate = nextSceneNumber(next.scenes);
      while (sceneNumbers.has(candidate.toLowerCase())) {
        candidate = String(Number(candidate) + 1).padStart(2, '0');
      }
      number = candidate;
      renumberedScenes += 1;
    }

    sceneContentKeys.add(contentKey);
    sceneNumbers.add(number.toLowerCase());
    next.scenes.push({ id: makeId('scene'), number, description, time });
    addedScenes += 1;
  }

  const castKeys = new Set(
    shoot.cast.map((member) => `${member.name}|${member.character}|${member.time}`.toLowerCase()),
  );
  let addedCast = 0;
  let skippedCast = 0;
  for (const parsedMember of parsed.cast) {
    const name = asString(parsedMember.name, 80);
    const character = asString(parsedMember.character, 80);
    const time = isValidTime(parsedMember.time) ? parsedMember.time : '';
    if (!name) {
      skippedCast += 1;
      continue;
    }
    const key = `${name}|${character}|${time}`.toLowerCase();
    if (castKeys.has(key)) {
      skippedCast += 1;
      continue;
    }
    castKeys.add(key);
    next.cast.push({ id: makeId('cast'), name, character, time });
    addedCast += 1;
  }

  const changed = addedScenes + addedCast + filled.length > 0;
  return {
    shoot: changed ? next : shoot,
    addedScenes,
    addedCast,
    skippedScenes,
    skippedCast,
    renumberedScenes,
    filled,
  };
}
