import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CaughtFishRow, FishCategory, FishingSession, Store, WaterBodyType } from './types.ts';
import { validateIsoDateString } from './validation/date.ts';

const SEED_PATH = fileURLToPath(new URL('../../../data/seed.json', import.meta.url));
const DEFAULT_DATA_DIR = fileURLToPath(new URL('../../../data', import.meta.url));
const STORE_FILE_NAME = 'store.json';
const LEGACY_BACKUP_BASE = 'store.legacy.json';
const STORE_ERROR_MESSAGE = 'Internal server error';

const FISH_SPECIES_BY_CATEGORY: Record<FishCategory, readonly string[]> = {
  predatory: ['pike', 'perch', 'zander'],
  'non-predatory': ['crucian carp', 'carp', 'bream', 'silver carp'],
};

interface SeedCaughtFishRow {
  fishCategory: FishCategory;
  fishSpecies: string;
  fishCount: number;
  totalWeightKg: number;
}

interface SeedFishingSession {
  anglerName: string;
  date: string;
  waterBodyType: WaterBodyType;
  waterBodyName: string;
  caughtFish: SeedCaughtFishRow[];
}

interface SeedFile {
  fishingSessions: SeedFishingSession[];
}

export class StoreError extends Error {
  readonly status = 500;
  readonly body = { message: STORE_ERROR_MESSAGE };

  constructor(cause?: unknown) {
    super(STORE_ERROR_MESSAGE);
    this.name = 'StoreError';
    this.cause = cause;
  }
}

let initializationPromise: Promise<void> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function getDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  return configured ? path.resolve(configured) : DEFAULT_DATA_DIR;
}

export function getStorePath(): string {
  return path.join(getDataDir(), STORE_FILE_NAME);
}

export function getSeedPath(): string {
  return SEED_PATH;
}

export async function ensureStoreInitialized(): Promise<void> {
  if (!initializationPromise) {
    initializationPromise = initializeStore().catch((error: unknown) => {
      initializationPromise = null;
      throw error;
    });
  }
  await initializationPromise;
}

export async function readStore(): Promise<Store> {
  await ensureStoreInitialized();
  return readValidatedStore();
}

export async function writeStore(store: Store): Promise<void> {
  assertValidStore(store);
  await enqueueWrite(async () => {
    await writeStoreFile(store);
  });
}

export function __resetStoreForTests(): void {
  initializationPromise = null;
  writeQueue = Promise.resolve();
}

async function initializeStore(): Promise<void> {
  try {
    await readValidatedStore();
  } catch (error: unknown) {
    if (!isMissingStoreError(error)) {
      throw error;
    }
    const seededStore = await readSeedStore();
    await enqueueWrite(async () => {
      try {
        await readValidatedStore();
      } catch (readError: unknown) {
        if (!isMissingStoreError(readError)) {
          throw readError;
        }
        await writeStoreFile(seededStore);
      }
    });
  }
}

async function readSeedStore(): Promise<Store> {
  try {
    const content = await readFile(SEED_PATH, 'utf8');
    const parsed = JSON.parse(content) as unknown;
    if (!isSeedFile(parsed)) {
      throw new StoreError(new Error('Invalid seed file'));
    }

    const fishingSessions = parsed.fishingSessions.map((session, sessionIndex) =>
      createSeedSession(session, sessionIndex),
    );
    const store: Store = { fishingSessions };
    assertValidStore(store);
    return store;
  } catch (error: unknown) {
    if (error instanceof StoreError) throw error;
    throw new StoreError(error);
  }
}

function createSeedSession(session: SeedFishingSession, sessionIndex: number): FishingSession {
  const sessionId = `seed-session-${sessionIndex + 1}`;
  return {
    id: sessionId,
    anglerName: session.anglerName,
    date: session.date,
    waterBodyType: session.waterBodyType,
    waterBodyName: session.waterBodyName,
    caughtFish: session.caughtFish.map((row, rowIndex) =>
      createSeedCaughtFishRow(sessionId, row, rowIndex),
    ),
  };
}

function createSeedCaughtFishRow(
  sessionId: string,
  row: SeedCaughtFishRow,
  rowIndex: number,
): CaughtFishRow {
  return {
    id: `${sessionId}-fish-${rowIndex + 1}`,
    fishCategory: row.fishCategory,
    fishSpecies: row.fishSpecies,
    fishCount: row.fishCount,
    totalWeightKg: row.totalWeightKg,
  };
}

async function readValidatedStore(): Promise<Store> {
  const storePath = getStorePath();
  try {
    const content = await readFile(storePath, 'utf8');
    const parsed = JSON.parse(content) as unknown;

    if (isLegacyStoreShape(parsed)) {
      await migrateLegacyStore(storePath);
      return readValidatedCanonicalStore();
    }

    assertValidStore(parsed);
    return parsed;
  } catch (error: unknown) {
    if (isMissingStoreError(error)) throw error;
    if (error instanceof StoreError) throw error;
    throw new StoreError(error);
  }
}

async function readValidatedCanonicalStore(): Promise<Store> {
  try {
    const content = await readFile(getStorePath(), 'utf8');
    const parsed = JSON.parse(content) as unknown;
    assertValidStore(parsed);
    return parsed;
  } catch (error: unknown) {
    if (error instanceof StoreError) throw error;
    throw new StoreError(error);
  }
}

async function migrateLegacyStore(storePath: string): Promise<void> {
  try {
    await enqueueWrite(async () => {
      try {
        const content = await readFile(storePath, 'utf8');
        const parsed = JSON.parse(content) as unknown;
        if (!isLegacyStoreShape(parsed)) {
          return;
        }

        const backupPath = await getAvailableLegacyBackupPath(path.dirname(storePath));
        await rename(storePath, backupPath);
        const seededStore = await readSeedStore();
        await writeStoreFile(seededStore);
      } catch (error: unknown) {
        if (isMissingStoreError(error)) return;
        throw error;
      }
    });
  } catch (error: unknown) {
    if (error instanceof StoreError) throw error;
    throw new StoreError(error);
  }
}

async function getAvailableLegacyBackupPath(dir: string): Promise<string> {
  const base = path.join(dir, LEGACY_BACKUP_BASE);
  if (!(await pathExists(base))) return base;
  for (let i = 1; ; i += 1) {
    const candidate = path.join(dir, `store.legacy.${i}.json`);
    if (!(await pathExists(candidate))) return candidate;
  }
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch (error: unknown) {
    if (isMissingStoreError(error)) return false;
    throw new StoreError(error);
  }
}

async function writeStoreFile(store: Store): Promise<void> {
  const storePath = getStorePath();
  const dir = path.dirname(storePath);
  const tempPath = path.join(
    dir,
    `${STORE_FILE_NAME}.${process.pid}.${Date.now()}.${randomUUID()}.tmp`,
  );

  try {
    await mkdir(dir, { recursive: true });
    await writeFile(tempPath, `${JSON.stringify(store, null, 2)}
`, 'utf8');
    await rename(tempPath, storePath);
  } catch (error: unknown) {
    throw new StoreError(error);
  }
}

function enqueueWrite(operation: () => Promise<void>): Promise<void> {
  const run = writeQueue.then(operation, operation);
  writeQueue = run.catch(() => undefined);
  return run;
}

function isMissingStoreError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

function isSeedFile(value: unknown): value is SeedFile {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.fishingSessions)) return false;
  return value.fishingSessions.every(isSeedFishingSession);
}

function isSeedFishingSession(value: unknown): value is SeedFishingSession {
  if (!isRecord(value)) return false;
  return (
    typeof value.anglerName === 'string' &&
    typeof value.date === 'string' &&
    isWaterBodyType(value.waterBodyType) &&
    typeof value.waterBodyName === 'string' &&
    Array.isArray(value.caughtFish) &&
    value.caughtFish.every(isSeedCaughtFishRow)
  );
}

function isSeedCaughtFishRow(value: unknown): value is SeedCaughtFishRow {
  if (!isRecord(value)) return false;
  return (
    isFishCategory(value.fishCategory) &&
    typeof value.fishSpecies === 'string' &&
    typeof value.fishCount === 'number' &&
    typeof value.totalWeightKg === 'number'
  );
}

function isLegacyStoreShape(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return 'catchRecords' in value;
}

function assertValidStore(value: unknown): asserts value is Store {
  if (!isRecord(value)) throw new StoreError(new Error('Store must be an object'));
  const keys = Object.keys(value);
  if (keys.length !== 1 || !keys.includes('fishingSessions')) {
    throw new StoreError(new Error('Store must contain fishingSessions'));
  }
  if (!Array.isArray(value.fishingSessions)) {
    throw new StoreError(new Error('fishingSessions must be an array'));
  }

  const sessionIds = new Set<string>();
  const rowIds = new Set<string>();
  for (const session of value.fishingSessions) {
    assertValidFishingSession(session);
    if (sessionIds.has(session.id)) {
      throw new StoreError(new Error('Duplicate fishing session id'));
    }
    sessionIds.add(session.id);

    for (const row of session.caughtFish) {
      if (rowIds.has(row.id)) {
        throw new StoreError(new Error('Duplicate caught-fish row id'));
      }
      rowIds.add(row.id);
    }
  }
}

function assertValidFishingSession(value: unknown): asserts value is FishingSession {
  if (!isRecord(value)) throw new StoreError(new Error('Fishing session must be an object'));
  const expectedKeys = ['id', 'anglerName', 'date', 'waterBodyType', 'waterBodyName', 'caughtFish'];
  const keys = Object.keys(value);
  if (keys.length !== expectedKeys.length || !expectedKeys.every((key) => keys.includes(key))) {
    throw new StoreError(new Error('Fishing session has invalid fields'));
  }

  const { id, anglerName, date, waterBodyType, waterBodyName, caughtFish } = value as Record<string, unknown>;
  if (!isNonEmptyString(id)) throw new StoreError(new Error('Invalid fishing session id'));
  if (!isValidName(anglerName)) throw new StoreError(new Error('Invalid anglerName'));
  if (!isValidDateString(date)) throw new StoreError(new Error('Invalid date'));
  if (!isWaterBodyType(waterBodyType)) throw new StoreError(new Error('Invalid waterBodyType'));
  if (!isValidName(waterBodyName)) throw new StoreError(new Error('Invalid waterBodyName'));
  if (!Array.isArray(caughtFish) || caughtFish.length === 0) {
    throw new StoreError(new Error('Invalid caughtFish'));
  }
  for (const row of caughtFish) {
    assertValidCaughtFishRow(row);
  }
}

function assertValidCaughtFishRow(value: unknown): asserts value is CaughtFishRow {
  if (!isRecord(value)) throw new StoreError(new Error('Caught-fish row must be an object'));
  const expectedKeys = ['id', 'fishCategory', 'fishSpecies', 'fishCount', 'totalWeightKg'];
  const keys = Object.keys(value);
  if (keys.length !== expectedKeys.length || !expectedKeys.every((key) => keys.includes(key))) {
    throw new StoreError(new Error('Caught-fish row has invalid fields'));
  }

  const { id, fishCategory, fishSpecies, fishCount, totalWeightKg } = value as Record<string, unknown>;
  if (!isNonEmptyString(id)) throw new StoreError(new Error('Invalid caught-fish row id'));
  if (!isFishCategory(fishCategory)) throw new StoreError(new Error('Invalid fishCategory'));
  if (!isValidFishSpecies(fishCategory, fishSpecies)) throw new StoreError(new Error('Invalid fishSpecies'));
  if (!isValidFishCount(fishCount)) throw new StoreError(new Error('Invalid fishCount'));
  if (!isValidTotalWeightKg(totalWeightKg)) throw new StoreError(new Error('Invalid totalWeightKg'));
}

function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && validateIsoDateString(value) === 'valid';
}

function isValidName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 1 && value.length <= 100;
}

function isFishCategory(value: unknown): value is FishCategory {
  return value === 'predatory' || value === 'non-predatory';
}

function isWaterBodyType(value: unknown): value is WaterBodyType {
  return value === 'pond' || value === 'river' || value === 'lake';
}

function isValidFishSpecies(category: FishCategory, value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.trim().length < 1 || value.length > 100) return false;
  return FISH_SPECIES_BY_CATEGORY[category].includes(value);
}

function isValidFishCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function isValidTotalWeightKg(value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return false;
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
