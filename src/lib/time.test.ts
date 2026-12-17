import { describe, expect, it } from 'vitest';
import {
  formatDateParts,
  formatTime,
  formatTimeParts,
  isValidISODate,
  isValidTime,
  parseISODate,
  timeAgo,
  timeToMinutes,
  upcomingSaturday,
} from './time';

describe('time helpers', () => {
  it('formats 24-hour times for a call sheet', () => {
    expect(formatTimeParts('07:30')).toEqual({ clock: '7:30', period: 'AM' });
    expect(formatTimeParts('13:05')).toEqual({ clock: '1:05', period: 'PM' });
    expect(formatTimeParts('00:00')).toEqual({ clock: '12:00', period: 'AM' });
    expect(formatTimeParts('12:00')).toEqual({ clock: '12:00', period: 'PM' });
    expect(formatTime('19:45')).toBe('7:45 PM');
  });

  it('shows a placeholder for missing or invalid times', () => {
    expect(formatTimeParts('')).toEqual({ clock: '--:--', period: '' });
    expect(formatTimeParts('25:00')).toEqual({ clock: '--:--', period: '' });
    expect(formatTime('not a time')).toBe('--:--');
  });

  it('sorts valid times and pushes untimed values last', () => {
    expect(timeToMinutes('06:30')).toBe(390);
    expect(timeToMinutes('23:59')).toBe(1439);
    expect(timeToMinutes('')).toBe(Number.POSITIVE_INFINITY);
    expect(timeToMinutes('99:99')).toBe(Number.POSITIVE_INFINITY);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('08:15')).toBe(true);
  });

  it('formats an ISO date without time-zone drift', () => {
    const parts = formatDateParts('2026-12-19');
    expect(parts).not.toBeNull();
    expect(parts?.weekday).toBe('Saturday');
    expect(parts?.long).toBe('Saturday 19 December 2026');
    expect(parts?.short).toBe('Sat 19 Dec 2026');
    expect(parts?.medium).toBe('19 Dec 2026');
  });

  it('rejects dates that do not exist', () => {
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('2026-12-19')).toBe(true);
    expect(parseISODate('2026-02-30')).toBeNull();
    expect(formatDateParts('')).toBeNull();
  });

  it('finds the upcoming Saturday, including today', () => {
    expect(upcomingSaturday(new Date(2026, 11, 17, 9))).toBe('2026-12-19');
    expect(upcomingSaturday(new Date(2026, 11, 19, 9))).toBe('2026-12-19');
    expect(upcomingSaturday(new Date(2026, 11, 20, 9))).toBe('2026-12-26');
  });

  it('describes recent edit times', () => {
    const now = Date.parse('2026-12-17T12:00:00Z');
    expect(timeAgo('2026-12-17T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-12-17T11:45:00Z', now)).toBe('15 min ago');
    expect(timeAgo('2026-12-17T09:00:00Z', now)).toBe('3 hr ago');
    expect(timeAgo('not-a-date', now)).toBe('');
  });
});
