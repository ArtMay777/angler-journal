import { describe, expect, it } from 'vitest';
import type { FishingSession } from '../types.ts';
import {
  calculateVisibleCatchStatistics,
  filterVisibleFishingSessions,
  formatTotalWeightKg,
  sortFishingSessions,
} from './fishingJournal.ts';

const sessions: FishingSession[] = [
  {
    id: 's2',
    anglerName: 'B',
    date: '2026-06-01',
    waterBodyType: 'river',
    waterBodyName: 'R',
    caughtFish: [
      { id: 'r2', fishCategory: 'non-predatory', fishSpecies: 'carp', fishCount: 3, totalWeightKg: 5.8 },
    ],
  },
  {
    id: 's1',
    anglerName: 'A',
    date: '2026-06-01',
    waterBodyType: 'lake',
    waterBodyName: 'L',
    caughtFish: [
      { id: 'r1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 2, totalWeightKg: 3.4 },
      { id: 'r1b', fishCategory: 'non-predatory', fishSpecies: 'carp', fishCount: 1, totalWeightKg: 1.1 },
    ],
  },
  {
    id: 's0',
    anglerName: 'C',
    date: '2026-05-01',
    waterBodyType: 'pond',
    waterBodyName: 'P',
    caughtFish: [{ id: 'r0', fishCategory: 'predatory', fishSpecies: 'perch', fishCount: 1, totalWeightKg: 0.5 }],
  },
];

describe('fishingJournal utils', () => {
  it('sorts sessions by date desc then id asc', () => {
    expect(sortFishingSessions(sessions).map((s) => s.id)).toEqual(['s1', 's2', 's0']);
  });

  it('filters option B: only matching sessions and rows', () => {
    const visible = filterVisibleFishingSessions(sortFishingSessions(sessions), 'predatory');
    expect(visible.map((s) => s.id)).toEqual(['s1', 's0']);
    expect(visible[0].caughtFish.map((r) => r.id)).toEqual(['r1']);
  });

  it('calculates statistics from visible rows only', () => {
    const visible = filterVisibleFishingSessions(sessions, 'non-predatory');
    expect(calculateVisibleCatchStatistics(visible)).toEqual({ totalFishCount: 4, totalWeightKg: 6.9 });
  });

  it('formats weight with one decimal and half-up', () => {
    expect(formatTotalWeightKg(3.46)).toBe('3.5 kg');
    expect(formatTotalWeightKg(0)).toBe('0.0 kg');
  });
});
