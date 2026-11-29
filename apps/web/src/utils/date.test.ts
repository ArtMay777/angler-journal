import { describe, expect, it } from 'vitest';
import {
  formatDateDigitsToVisible,
  formatIsoToVisibleDate,
  getCalendarDays,
  visibleDateToIso,
} from './date.ts';

describe('date utils', () => {
  it('formats typed digits to DD.MM.YY', () => {
    expect(formatDateDigitsToVisible('111126')).toBe('11.11.26');
    expect(formatDateDigitsToVisible('1')).toBe('1');
    expect(formatDateDigitsToVisible('1111')).toBe('11.11');
    expect(formatDateDigitsToVisible('11.11.26')).toBe('11.11.26');
  });

  it('converts ISO to visible DD.MM.YY without Date parsing', () => {
    expect(formatIsoToVisibleDate('2026-11-11')).toBe('11.11.26');
  });

  it('converts complete visible date to ISO with 20YY year', () => {
    expect(visibleDateToIso('11.11.26')).toBe('2026-11-11');
    expect(visibleDateToIso('111126')).toBe('2026-11-11');
  });

  it('preserves incomplete visible value for backend validation', () => {
    expect(visibleDateToIso('11.11.')).toBe('11.11.');
    expect(visibleDateToIso('11.11.2')).toBe('11.11.2');
  });

  it('builds UTC-safe calendar grid', () => {
    const days = getCalendarDays(2026, 10); // Nov 2026
    const realDays = days.filter((d): d is Date => d !== null);
    expect(realDays).toHaveLength(30);
    expect(realDays[0].toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(realDays[29].toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });
});
