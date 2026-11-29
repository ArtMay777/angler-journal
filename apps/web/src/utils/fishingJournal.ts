import type {
  CatchStatistics,
  CaughtFishRow,
  FishCategoryFilter,
  FishingSession,
} from '../types.ts';

export interface VisibleFishingSession extends FishingSession {
  caughtFish: CaughtFishRow[];
}

export function sortFishingSessions(sessions: FishingSession[]): FishingSession[] {
  return [...sessions].sort((a, b) => {
    if (a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    return a.id.localeCompare(b.id);
  });
}

export function filterVisibleFishingSessions(
  sessions: FishingSession[],
  filter: FishCategoryFilter,
): VisibleFishingSession[] {
  if (filter === 'all') {
    return sessions.map((session) => ({ ...session, caughtFish: [...session.caughtFish] }));
  }

  return sessions.flatMap((session) => {
    const caughtFish = session.caughtFish.filter((row) => row.fishCategory === filter);
    if (caughtFish.length === 0) return [];
    return [{ ...session, caughtFish }];
  });
}

export function formatSessionDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}.${month}.${year.slice(-2)}`;
}

export function formatTotalWeightKg(totalWeightKg: number): string {
  const hundredths = Math.round(totalWeightKg * 100);
  const roundedTenths = Math.round(hundredths / 10);
  const whole = Math.trunc(roundedTenths / 10);
  const tenth = Math.abs(roundedTenths % 10);
  return `${whole}.${tenth} kg`;
}

export function calculateCatchStatistics(rows: CaughtFishRow[]): CatchStatistics {
  const totalFishCount = rows.reduce((sum, row) => sum + row.fishCount, 0);
  const totalHundredths = rows.reduce((sum, row) => sum + Math.round(row.totalWeightKg * 100), 0);

  return {
    totalFishCount,
    totalWeightKg: Math.round(totalHundredths / 10) / 10,
  };
}

export function calculateVisibleCatchStatistics(
  sessions: VisibleFishingSession[],
): CatchStatistics {
  return calculateCatchStatistics(sessions.flatMap((session) => session.caughtFish));
}
