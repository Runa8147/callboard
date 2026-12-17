import { describe, expect, it } from 'vitest';
import {
  extractJson,
  normalizeParsed,
  normalizeSceneNumber,
  normalizeTimeValue,
  parseDateText,
  parseLocally,
  parseTimeText,
} from './parse';

describe('parseTimeText / normalizeTimeValue', () => {
  it('reads 12-hour and 24-hour times', () => {
    expect(parseTimeText('call at 7:45 AM')).toBe('07:45');
    expect(parseTimeText('7:45 pm')).toBe('19:45');
    expect(parseTimeText('12:00 AM')).toBe('00:00');
    expect(parseTimeText('12:30 PM')).toBe('12:30');
    expect(parseTimeText('23:15')).toBe('23:15');
    expect(parseTimeText('8pm')).toBe('20:00');
    expect(parseTimeText('no time here')).toBe('');
  });

  it('uses the last time on a line and normalises numbers', () => {
    expect(parseTimeText('rehearsal 09:00, shoot 10:30')).toBe('10:30');
    expect(normalizeTimeValue('18:05')).toBe('18:05');
    expect(normalizeTimeValue('930')).toBe('09:30');
    expect(normalizeTimeValue(1745)).toBe('17:45');
    expect(normalizeTimeValue('25:00')).toBe('');
    expect(normalizeTimeValue(null)).toBe('');
  });

  it('normalises scene numbers', () => {
    expect(normalizeSceneNumber('1')).toBe('01');
    expect(normalizeSceneNumber('12a')).toBe('12A');
    expect(normalizeSceneNumber('SC-03')).toBe('SC-03');
  });
});

describe('parseDateText', () => {
  it('handles ISO, day-first, month-first and written dates', () => {
    expect(parseDateText('2026-12-19')).toBe('2026-12-19');
    expect(parseDateText('19/12/2026')).toBe('2026-12-19');
    expect(parseDateText('12/19/2026')).toBe('2026-12-19');
    expect(parseDateText('Sat 19 Dec 2026')).toBe('2026-12-19');
    expect(parseDateText('Saturday, 19th December 2026')).toBe('2026-12-19');
    expect(parseDateText('2026-02-30')).toBe('');
    expect(parseDateText('19 December')).toBe('');
    expect(parseDateText('')).toBe('');
  });
});

describe('parseLocally', () => {
  it('parses headers, a scenes block and a cast block', () => {
    const parsed = parseLocally(`Title: Paper Moon
Date: Sat 19 Dec 2026
Location: Hackney Downs Studios, London
General call: 7:30 AM

SCENES
SCENE 1 — Platform at dawn — 08:15
2. The letter arrives — 9:30am
3) Kitchen argument | 11:00
- 4 — Maya leaves — 1:45 PM

CAST
Maya Chen as Maya — 7:45 AM
Jonah Reed — Kit — 08:30
Priya Nair (Detective Shah) — 12:30`);

    expect(parsed.title).toBe('Paper Moon');
    expect(parsed.date).toBe('2026-12-19');
    expect(parsed.location).toBe('Hackney Downs Studios, London');
    expect(parsed.callTime).toBe('07:30');
    expect(parsed.scenes).toEqual([
      { number: '01', description: 'Platform at dawn', time: '08:15' },
      { number: '02', description: 'The letter arrives', time: '09:30' },
      { number: '03', description: 'Kitchen argument', time: '11:00' },
      { number: '04', description: 'Maya leaves', time: '13:45' },
    ]);
    expect(parsed.cast).toEqual([
      { name: 'Maya Chen', character: 'Maya', time: '07:45' },
      { name: 'Jonah Reed', character: 'Kit', time: '08:30' },
      { name: 'Priya Nair', character: 'Detective Shah', time: '12:30' },
    ]);
  });

  it('parses unsectioned lines and ignores noise without a time', () => {
    const parsed = parseLocally(`1. Platform at dawn - 8:15am
Maya Chen as Maya - 7:45am
12A. Cutaway — 10:00
Lunch is at 13:00
TBD
We will see how the light is.`);
    expect(parsed.scenes).toEqual([
      { number: '01', description: 'Platform at dawn', time: '08:15' },
      { number: '12A', description: 'Cutaway', time: '10:00' },
    ]);
    expect(parsed.cast).toEqual([{ name: 'Maya Chen', character: 'Maya', time: '07:45' }]);
  });

  it('parses freeform notes with untimed scene lines and a bare name with a time', () => {
    const parsed = parseLocally(`Scene1 home
mayan 8:00
Scene 1 normal country side dogs cats old man Ousep
Scene 2 arun on bike ridig to old mans house`);

    expect(parsed.scenes).toEqual([
      {
        number: '01',
        description: 'home — normal country side dogs cats old man Ousep',
        time: '',
      },
      { number: '02', description: 'arun on bike ridig to old mans house', time: '' },
    ]);
    expect(parsed.cast).toEqual([{ name: 'mayan', character: '', time: '08:00' }]);
  });

  it('accepts scene prefixes without spaces, punctuation, or a time', () => {
    expect(parseLocally('Scene1 home').scenes).toEqual([
      { number: '01', description: 'home', time: '' },
    ]);
    expect(parseLocally('SC2: kitchen argument').scenes).toEqual([
      { number: '02', description: 'kitchen argument', time: '' },
    ]);
    expect(parseLocally('Shot 12A - rooftop, dawn - 6:05am').scenes).toEqual([
      { number: '12A', description: 'rooftop, dawn', time: '06:05' },
    ]);
  });

  it('keeps repeated scene numbers together unless their times conflict', () => {
    const merged = parseLocally(`Scene 1 home
Scene 1 — kitchen argument — 09:00`);
    expect(merged.scenes).toEqual([
      { number: '01', description: 'home — kitchen argument', time: '09:00' },
    ]);

    const split = parseLocally(`Scene 1 home — 08:00
Scene 1 kitchen argument — 10:00`);
    expect(split.scenes).toEqual([
      { number: '01', description: 'home', time: '08:00' },
      { number: '02', description: 'kitchen argument', time: '10:00' },
    ]);

    const tripled = parseLocally(`Scene 1 home — 08:00
Scene 1 kitchen — 10:00
Scene 1 garden — 12:00`);
    expect(tripled.scenes.map((scene) => scene.number)).toEqual(['01', '02', '03']);
  });

  it('reads simple name-and-time cast lines and keeps descriptive timed lines as scenes', () => {
    const parsed = parseLocally(`Maya Chen 7:45
mayan 8:00
Rooftop standoff 06:45
Drone shot over the river 10:00
Lunch is at 13:00`);
    expect(parsed.cast).toEqual([
      { name: 'Maya Chen', character: '', time: '07:45' },
      { name: 'mayan', character: '', time: '08:00' },
    ]);
    expect(parsed.scenes).toEqual([
      { number: '01', description: 'Rooftop standoff', time: '06:45' },
      { number: '02', description: 'Drone shot over the river', time: '10:00' },
    ]);
  });

  it('accepts untimed lines inside sections and ignores untimed prose', () => {
    const parsed = parseLocally(`Scenes
Opening wide
Kitchen argument

Cast
Maya Chen as Maya
Jonah Reed

Everyone meet at the pub. Bring warm coats.`);
    expect(parsed.scenes).toEqual([
      { number: '01', description: 'Opening wide', time: '' },
      { number: '02', description: 'Kitchen argument', time: '' },
    ]);
    expect(parsed.cast).toEqual([
      { name: 'Maya Chen', character: 'Maya', time: '' },
      { name: 'Jonah Reed', character: '', time: '' },
    ]);
  });

  it('handles a Cast: prefix and timed as-lines without sections', () => {
    const parsed = parseLocally(`Cast: Maya Chen as Maya — 07:45
Theo Marsh (Eli) 07:30`);
    expect(parsed.scenes).toEqual([]);
    expect(parsed.cast).toEqual([
      { name: 'Maya Chen', character: 'Maya', time: '07:45' },
      { name: 'Theo Marsh', character: 'Eli', time: '07:30' },
    ]);
  });

  it('numbers scene lines without numbers inside a scenes block', () => {
    const parsed = parseLocally(`Scenes
Platform at dawn — 08:15
The letter arrives — 09:30`);
    expect(parsed.scenes.map((scene) => scene.number)).toEqual(['01', '02']);
  });

  it('returns empty arrays when there is nothing useful', () => {
    const parsed = parseLocally('Everyone meet at the pub. Bring warm coats.');
    expect(parsed.scenes).toEqual([]);
    expect(parsed.cast).toEqual([]);
  });
});

describe('normalizeParsed', () => {
  it('accepts aliases, wrapped objects and loose times from an LLM', () => {
    const parsed = normalizeParsed({
      callSheet: {
        production: 'Paper Moon',
        shoot_date: '19/12/2026',
        address: 'Hackney Downs',
        general_call: '7.30 am',
        shots: [
          { scene: 'SC-03', summary: 'Kitchen argument', shoot_time: '6:05 pm' },
          { number: 4, title: 'Cutaway', time: 930 },
        ],
        talent: [{ actor: 'Maya Chen', role: 'Maya', call_time: '07:45' }],
      },
    });
    expect(parsed.title).toBe('Paper Moon');
    expect(parsed.date).toBe('2026-12-19');
    expect(parsed.location).toBe('Hackney Downs');
    expect(parsed.callTime).toBe('07:30');
    expect(parsed.scenes).toEqual([
      { number: 'SC-03', description: 'Kitchen argument', time: '18:05' },
      { number: '04', description: 'Cutaway', time: '09:30' },
    ]);
    expect(parsed.cast).toEqual([{ name: 'Maya Chen', character: 'Maya', time: '07:45' }]);
  });

  it('drops invalid rows and caps string lengths', () => {
    const parsed = normalizeParsed({
      title: `  ${'x'.repeat(300)}  `,
      scenes: [null, 42, { description: 'Keep me', time: 'nonsense' }, { description: '' }],
      cast: [{ name: '', character: 'Nobody' }, { name: '  Jo  ', character: '  Kit  ', time: '08:00' }],
    });
    expect(parsed.title).toHaveLength(120);
    expect(parsed.scenes).toEqual([{ number: '03', description: 'Keep me', time: '' }]);
    expect(parsed.cast).toEqual([{ name: 'Jo', character: 'Kit', time: '08:00' }]);
    expect(normalizeParsed('nonsense')).toEqual({
      title: '',
      date: '',
      location: '',
      callTime: '',
      scenes: [],
      cast: [],
    });
  });
});

describe('extractJson', () => {
  it('reads plain, fenced and surrounded JSON', () => {
    expect(extractJson('{"shoot":{"scenes":[]}}')).toEqual({ shoot: { scenes: [] } });
    expect(extractJson('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(extractJson('Here you go: {"a":1} — enjoy')).toEqual({ a: 1 });
  });

  it('returns null when there is no JSON', () => {
    expect(extractJson('No JSON today')).toBeNull();
    expect(extractJson('')).toBeNull();
    expect(extractJson('{broken')).toBeNull();
  });
});
