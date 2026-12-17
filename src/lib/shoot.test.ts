import { describe, expect, it } from 'vitest';
import { normalizeParsed } from './parse';
import {
  emptyShoot,
  mergeParsed,
  mergeTimeline,
  nextSceneNumber,
  normalizeShoot,
  sampleShoot,
} from './shoot';

describe('sample shoot', () => {
  it('is dated for the upcoming Saturday and has scenes and cast', () => {
    const shoot = sampleShoot(new Date(2026, 11, 17, 9));
    expect(shoot.date).toBe('2026-12-19');
    expect(shoot.callTime).toBe('07:30');
    expect(shoot.scenes).toHaveLength(4);
    expect(shoot.cast).toHaveLength(3);
  });
});

describe('mergeTimeline', () => {
  it('merges scenes and cast in time order', () => {
    const timeline = mergeTimeline(sampleShoot(new Date(2026, 11, 17)));
    expect(timeline.map((item) => `${item.time}:${item.kind}`)).toEqual([
      '07:45:cast',
      '08:15:scene',
      '08:30:cast',
      '09:30:scene',
      '11:00:scene',
      '12:30:cast',
      '13:45:scene',
    ]);
  });

  it('puts scenes before cast at the same time, and untimed items last', () => {
    const shoot = emptyShoot();
    shoot.scenes = [
      { id: 's1', number: '01', description: 'Late scene', time: '' },
      { id: 's2', number: '02', description: 'Morning scene', time: '08:00' },
    ];
    shoot.cast = [
      { id: 'c1', name: 'Zed', character: '', time: '08:00' },
      { id: 'c2', name: 'Una', character: '', time: '07:00' },
    ];
    const timeline = mergeTimeline(shoot);
    expect(timeline.map((item) => item.id)).toEqual(['c2', 's2', 'c1', 's1']);
  });
});

describe('scene numbering', () => {
  it('continues after the highest numeric scene number', () => {
    expect(nextSceneNumber([])).toBe('01');
    expect(
      nextSceneNumber([
        { id: 'a', number: '02', description: '', time: '' },
        { id: 'b', number: '12A', description: '', time: '' },
      ]),
    ).toBe('13');
    expect(nextSceneNumber([{ id: 'c', number: 'A1', description: '', time: '' }])).toBe('01');
  });
});

describe('normalizeShoot', () => {
  it('rejects values that are not objects', () => {
    expect(normalizeShoot(null)).toBeNull();
    expect(normalizeShoot('nope')).toBeNull();
    expect(normalizeShoot([])).toBeNull();
  });

  it('cleans untrusted data instead of trusting it', () => {
    const cleaned = normalizeShoot({
      title: `  ${'A'.repeat(200)}  `,
      date: 'tomorrow',
      callTime: '25:61',
      location: '  Stage   4  ',
      updatedAt: 'yesterday',
      scenes: [
        null,
        { id: 'same', number: '1', description: '  Wide   shot ', time: '08:15' },
        { id: 'same', number: '2', description: 'Bad time', time: '8:15' },
        { number: '', description: '', time: '09:00' },
      ],
      cast: [
        { name: 'Maya', character: 'Maya', time: '07:45' },
        { name: '', character: '', time: '08:00' },
      ],
    });
    expect(cleaned).not.toBeNull();
    expect(cleaned?.title).toHaveLength(120);
    expect(cleaned?.date).toBe('');
    expect(cleaned?.callTime).toBe('');
    expect(cleaned?.location).toBe('Stage 4');
    expect(cleaned?.scenes).toHaveLength(2);
    expect(cleaned?.scenes[0].description).toBe('Wide shot');
    expect(cleaned?.scenes[1].time).toBe('');
    expect(cleaned?.scenes[0].id).not.toBe(cleaned?.scenes[1].id);
    expect(cleaned?.cast).toHaveLength(1);
    expect(Number.isNaN(Date.parse(cleaned?.updatedAt ?? ''))).toBe(false);
  });
});

describe('mergeParsed', () => {
  const parsed = normalizeParsed({
    title: 'Paper Moon',
    date: '2026-12-19',
    location: 'Hackney Downs Studios',
    callTime: '07:30',
    scenes: [
      { number: '1', description: 'Platform at dawn', time: '08:15' },
      { number: '2', description: 'The letter arrives', time: '09:30' },
    ],
    cast: [
      { name: 'Maya Chen', character: 'Maya', time: '07:45' },
      { name: 'Jonah Reed', character: 'Kit', time: '08:30' },
    ],
  });

  it('fills blank shoot details and appends scenes and cast', () => {
    const result = mergeParsed(emptyShoot(), parsed, new Date('2026-12-17T10:00:00Z'));
    expect(result.addedScenes).toBe(2);
    expect(result.addedCast).toBe(2);
    expect(result.filled).toEqual(['title', 'date', 'location', 'call time']);
    expect(result.shoot.title).toBe('Paper Moon');
    expect(result.shoot.date).toBe('2026-12-19');
    expect(result.shoot.callTime).toBe('07:30');
    expect(result.shoot.scenes.map((scene) => scene.number)).toEqual(['01', '02']);
    expect(result.shoot.cast[0]).toMatchObject({ name: 'Maya Chen', character: 'Maya', time: '07:45' });
  });

  it('renumbers clashing new scenes but still spots them as duplicates on re-import', () => {
    const base = emptyShoot();
    base.scenes = [{ id: 's1', number: '01', description: 'Existing opener', time: '08:00' }];
    const parsed = normalizeParsed({
      scenes: [
        { number: '1', description: 'Rooftop standoff', time: '06:45' },
        { number: '2', description: 'The morning after', time: '09:15' },
        { number: '1', description: 'Existing opener', time: '08:00' },
      ],
    });

    const first = mergeParsed(base, parsed);
    expect(first.addedScenes).toBe(2);
    expect(first.renumberedScenes).toBe(2);
    expect(first.skippedScenes).toBe(1);
    expect(first.shoot.scenes.map((scene) => `${scene.number}:${scene.description}`)).toEqual([
      '01:Existing opener',
      '02:Rooftop standoff',
      '03:The morning after',
    ]);

    const second = mergeParsed(first.shoot, parsed);
    expect(second.addedScenes).toBe(0);
    expect(second.skippedScenes).toBe(3);
    expect(second.shoot).toBe(first.shoot);
  });

  it('keeps existing shoot details and skips duplicates on a second import', () => {
    const first = mergeParsed(emptyShoot(), parsed);
    const second = mergeParsed(first.shoot, parsed);
    expect(second.addedScenes).toBe(0);
    expect(second.addedCast).toBe(0);
    expect(second.skippedScenes).toBe(2);
    expect(second.skippedCast).toBe(2);
    expect(second.shoot).toBe(first.shoot);

    const custom = { ...first.shoot, title: 'My title', callTime: '06:00' };
    const third = mergeParsed(custom, normalizeParsed({ title: 'Other', callTime: '09:00' }));
    expect(third.shoot.title).toBe('My title');
    expect(third.shoot.callTime).toBe('06:00');
    expect(third.filled).toEqual([]);
  });
});
