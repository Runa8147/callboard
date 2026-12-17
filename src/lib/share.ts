import { normalizeShoot } from './shoot';
import type { Shoot } from './types';

/**
 * A shared sheet is encoded into the URL fragment. The fragment is never sent
 * to a server, so a share link works without a backend or an account.
 */
const PREFIX = 's1.';
const MAX_ENCODED_LENGTH = 120_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(binary: string): Uint8Array {
  const decoded = atob(binary);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) {
    bytes[index] = decoded.charCodeAt(index);
  }
  return bytes;
}

export function encodeShare(shoot: Shoot): string {
  const clean = normalizeShoot(shoot);
  if (!clean) throw new Error('Nothing to share.');
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  const base64 = bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `${PREFIX}${base64}`;
}

export function decodeShare(value: string): Shoot | null {
  if (!value.startsWith(PREFIX) || value.length > MAX_ENCODED_LENGTH) return null;
  try {
    const base64 = value.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const bytes = base64ToBytes(padded);
    const json = new TextDecoder().decode(bytes);
    return normalizeShoot(JSON.parse(json));
  } catch {
    return null;
  }
}

export function buildShareUrl(shoot: Shoot, baseUrl: string): string {
  return `${baseUrl.split('#')[0]}#${encodeShare(shoot)}`;
}

/** Reads `#s1....` from a location hash. Returns null when absent or invalid. */
export function readShareHash(hash: string): Shoot | null {
  const match = /^#(s1\.[A-Za-z0-9_-]+)$/.exec(hash);
  return match ? decodeShare(match[1]) : null;
}
