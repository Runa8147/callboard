import { describe, expect, it } from 'vitest';
import { buildShareUrl, decodeShare, encodeShare, readShareHash } from './share';
import { sampleShoot } from './shoot';

describe('share links', () => {
  it('round-trips a shoot through the URL fragment', () => {
    const shoot = sampleShoot(new Date(2026, 11, 17));
    shoot.title = 'Café & “quotes” — 测试';
    const encoded = encodeShare(shoot);
    expect(encoded.startsWith('s1.')).toBe(true);
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(encoded).not.toContain('=');

    const decoded = decodeShare(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe('Café & “quotes” — 测试');
    expect(decoded?.scenes).toHaveLength(4);
    expect(decoded?.cast).toHaveLength(3);
    expect(decoded?.date).toBe('2026-12-19');
  });

  it('returns null for damaged or foreign fragments', () => {
    expect(decodeShare('')).toBeNull();
    expect(decodeShare('s1.not-base64!!')).toBeNull();
    expect(decodeShare('s2.abc')).toBeNull();
    expect(decodeShare(`s1.${'A'.repeat(130_000)}`)).toBeNull();
    expect(readShareHash('#other')).toBeNull();
    expect(readShareHash('')).toBeNull();
  });

  it('builds a URL from the current page and replaces an old hash', () => {
    const shoot = sampleShoot(new Date(2026, 11, 17));
    const url = buildShareUrl(shoot, 'https://example.com/first-call/?utm=1#old');
    expect(url.startsWith('https://example.com/first-call/?utm=1#s1.')).toBe(true);
    const hash = url.slice(url.indexOf('#'));
    expect(readShareHash(hash)?.title).toBe('The Long Way Home');
  });
});
