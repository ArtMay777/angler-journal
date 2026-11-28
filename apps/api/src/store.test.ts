import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetStoreForTests,
  ensureStoreInitialized,
  getSeedPath,
  getStorePath,
  readStore,
  StoreError,
  writeStore,
} from './store.ts';
import type { Store } from './types.ts';

const repoStorePath = path.resolve(process.cwd(), '../../data/store.json');

let dataDir: string;
let originalDataDir: string | undefined;
let repoStoreExisted: boolean;
let repoStoreContent: string | undefined;

beforeEach(() => {
  repoStoreExisted = existsSync(repoStorePath);
  repoStoreContent = repoStoreExisted ? readFileSync(repoStorePath, 'utf8') : undefined;
  originalDataDir = process.env.DATA_DIR;
  dataDir = mkdtempSync(path.join(tmpdir(), 'angler-store-'));
  process.env.DATA_DIR = dataDir;
  __resetStoreForTests();
});

afterEach(() => {
  __resetStoreForTests();
  if (originalDataDir === undefined) {
    delete process.env.DATA_DIR;
  } else {
    process.env.DATA_DIR = originalDataDir;
  }
  rmSync(dataDir, { recursive: true, force: true });
  expect(existsSync(repoStorePath)).toBe(repoStoreExisted);
  if (repoStoreExisted) {
    expect(readFileSync(repoStorePath, 'utf8')).toBe(repoStoreContent);
  }
  vi.restoreAllMocks();
});

function readSeedSessions() {
  const seed = JSON.parse(readFileSync(getSeedPath(), 'utf8')) as {
    fishingSessions: Array<Record<string, unknown>>;
  };
  return seed.fishingSessions;
}

describe('store initialization and seeding', () => {
  it('initializes store from seed on first use with deterministic session and row IDs', async () => {
    await ensureStoreInitialized();

    const storePath = getStorePath();
    expect(storePath).toBe(path.join(dataDir, 'store.json'));
    expect(existsSync(storePath)).toBe(true);

    const store = JSON.parse(readFileSync(storePath, 'utf8')) as Store;
    const seedSessions = readSeedSessions();

    expect(store.fishingSessions).toHaveLength(seedSessions.length);
    expect(store.fishingSessions.map((session) => session.id)).toEqual(
      seedSessions.map((_, index) => `seed-session-${index + 1}`),
    );
    store.fishingSessions.forEach((session, sessionIndex) => {
      const seedSession = seedSessions[sessionIndex] as {
        caughtFish: unknown[];
        anglerName: string;
        date: string;
        waterBodyType: string;
        waterBodyName: string;
      };
      expect(session.caughtFish.map((row) => row.id)).toEqual(
        seedSession.caughtFish.map((_, rowIndex) => `seed-session-${sessionIndex + 1}-fish-${rowIndex + 1}`),
      );
      expect({
        anglerName: session.anglerName,
        date: session.date,
        waterBodyType: session.waterBodyType,
        waterBodyName: session.waterBodyName,
        caughtFish: session.caughtFish.map(({ id, ...rest }) => {
          void id;
          return rest;
        }),
      }).toEqual(seedSession);
    });
  });

  it('is idempotent', async () => {
    await ensureStoreInitialized();
    const first = JSON.parse(readFileSync(getStorePath(), 'utf8')) as Store;
    await ensureStoreInitialized();
    const second = JSON.parse(readFileSync(getStorePath(), 'utf8')) as Store;
    expect(second).toEqual(first);
  });

  it('reads an existing valid new-shaped store', async () => {
    const existing: Store = {
      fishingSessions: [
        {
          id: 'session-1',
          anglerName: 'Oleksii',
          date: '2026-06-01',
          waterBodyType: 'lake',
          waterBodyName: 'Lake Test',
          caughtFish: [
            {
              id: 'row-1',
              fishCategory: 'predatory',
              fishSpecies: 'pike',
              fishCount: 1,
              totalWeightKg: 2.5,
            },
          ],
        },
      ],
    };
    writeFileSync(getStorePath(), JSON.stringify(existing), 'utf8');
    await expect(readStore()).resolves.toEqual(existing);
  });

  it('returns safe 500 for corrupt new-shaped store and does not overwrite it', async () => {
    const storePath = getStorePath();
    writeFileSync(storePath, '{not-json', 'utf8');
    await expect(readStore()).rejects.toMatchObject({ status: 500, body: { message: 'Internal server error' } });
    await expect(readStore()).rejects.toBeInstanceOf(StoreError);
    expect(readFileSync(storePath, 'utf8')).toBe('{not-json');
  });

  it('clears rejected initialization cache so a later retry can succeed', async () => {
    rmSync(dataDir, { recursive: true, force: true });
    writeFileSync(dataDir, 'not a directory', 'utf8');
    await expect(ensureStoreInitialized()).rejects.toBeInstanceOf(StoreError);
    rmSync(dataDir, { force: true });
    await expect(ensureStoreInitialized()).resolves.toBeUndefined();
    const store = await readStore();
    expect(store.fishingSessions).toHaveLength(5);
  });
});

describe('D2 legacy migration', () => {
  it('moves legacy catchRecords+fishingTrips store to store.legacy.json and seeds new store', async () => {
    const legacy = { catchRecords: [{ id: 'c1' }], fishingTrips: [{ id: 't1' }] };
    writeFileSync(getStorePath(), JSON.stringify(legacy), 'utf8');

    const store = await readStore();

    expect(store.fishingSessions).toHaveLength(5);
    expect(store.fishingSessions[0].id).toBe('seed-session-1');
    const backupPath = path.join(dataDir, 'store.legacy.json');
    expect(existsSync(backupPath)).toBe(true);
    expect(JSON.parse(readFileSync(backupPath, 'utf8'))).toEqual(legacy);
  });

  it('detects legacy store missing fishingTrips', async () => {
    const legacy = { catchRecords: [] };
    writeFileSync(getStorePath(), JSON.stringify(legacy), 'utf8');

    const store = await readStore();
    expect(store.fishingSessions).toHaveLength(5);
    expect(JSON.parse(readFileSync(path.join(dataDir, 'store.legacy.json'), 'utf8'))).toEqual(legacy);
  });

  it('uses first free numbered backup name and never overwrites existing backups', async () => {
    const legacy = { catchRecords: [{ id: 'legacy' }], fishingTrips: [] };
    const backup0 = path.join(dataDir, 'store.legacy.json');
    const backup1 = path.join(dataDir, 'store.legacy.1.json');
    const backup2 = path.join(dataDir, 'store.legacy.2.json');
    writeFileSync(backup0, JSON.stringify({ keep: 0 }), 'utf8');
    writeFileSync(backup1, JSON.stringify({ keep: 1 }), 'utf8');
    writeFileSync(getStorePath(), JSON.stringify(legacy), 'utf8');

    const store = await readStore();

    expect(store.fishingSessions[0].id).toBe('seed-session-1');
    expect(JSON.parse(readFileSync(backup0, 'utf8'))).toEqual({ keep: 0 });
    expect(JSON.parse(readFileSync(backup1, 'utf8'))).toEqual({ keep: 1 });
    expect(JSON.parse(readFileSync(backup2, 'utf8'))).toEqual(legacy);
  });

  it('rejects invalid/corrupt new-shaped store without overwriting it', async () => {
    const invalid = {
      fishingSessions: [
        {
          id: 's1',
          anglerName: 'A',
          date: '2026-06-01',
          waterBodyType: 'lake',
          waterBodyName: 'L',
          caughtFish: [
            { id: 'r1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 1, totalWeightKg: 1 },
            { id: 'r1', fishCategory: 'predatory', fishSpecies: 'perch', fishCount: 1, totalWeightKg: 1 },
          ],
        },
      ],
    };
    const storePath = getStorePath();
    writeFileSync(storePath, JSON.stringify(invalid), 'utf8');

    await expect(readStore()).rejects.toMatchObject({ status: 500, body: { message: 'Internal server error' } });
    expect(JSON.parse(readFileSync(storePath, 'utf8'))).toEqual(invalid);
  });
});

describe('store validation and writes', () => {
  it('rejects duplicate caught-fish row IDs across entire store', async () => {
    const invalid: Store = {
      fishingSessions: [
        {
          id: 's1',
          anglerName: 'A',
          date: '2026-06-01',
          waterBodyType: 'lake',
          waterBodyName: 'L1',
          caughtFish: [{ id: 'dup', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 1, totalWeightKg: 1 }],
        },
        {
          id: 's2',
          anglerName: 'B',
          date: '2026-06-02',
          waterBodyType: 'river',
          waterBodyName: 'R1',
          caughtFish: [{ id: 'dup', fishCategory: 'predatory', fishSpecies: 'perch', fishCount: 1, totalWeightKg: 1 }],
        },
      ],
    };

    await expect(writeStore(invalid)).rejects.toBeInstanceOf(StoreError);
  });

  it('writes a validated store atomically', async () => {
    await ensureStoreInitialized();
    const next: Store = {
      fishingSessions: [
        {
          id: 'session-1',
          anglerName: 'Oleksii',
          date: '2026-06-01',
          waterBodyType: 'lake',
          waterBodyName: 'Lake Test',
          caughtFish: [
            { id: 'row-1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 1, totalWeightKg: 2.5 },
          ],
        },
      ],
    };
    await writeStore(next);
    expect(JSON.parse(readFileSync(getStorePath(), 'utf8')) as Store).toEqual(next);
  });
});
