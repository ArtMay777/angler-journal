import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from './server.ts';
import { __resetStoreForTests, getSeedPath } from './store.ts';
import type { FishingSession, FishingSessionInput } from './types.ts';

const repoStorePath = path.resolve(process.cwd(), '../../data/store.json');

let dataDir: string;
let originalDataDir: string | undefined;

beforeEach(() => {
  originalDataDir = process.env.DATA_DIR;
  dataDir = mkdtempSync(path.join(tmpdir(), 'angler-api-'));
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
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function readSeedSessions(): FishingSession[] {
  const seed = JSON.parse(readFileSync(getSeedPath(), 'utf8')) as {
    fishingSessions: Array<Omit<FishingSession, 'id' | 'caughtFish'> & { caughtFish: Array<Omit<FishingSession['caughtFish'][number], 'id'>> }>;
  };
  return seed.fishingSessions.map((session, sessionIndex) => ({
    id: `seed-session-${sessionIndex + 1}`,
    anglerName: session.anglerName,
    date: session.date,
    waterBodyType: session.waterBodyType,
    waterBodyName: session.waterBodyName,
    caughtFish: session.caughtFish.map((row, rowIndex) => ({
      id: `seed-session-${sessionIndex + 1}-fish-${rowIndex + 1}`,
      ...row,
    })),
  }));
}

const validInput: FishingSessionInput = {
  anglerName: 'Oleksii',
  date: '2026-04-12',
  waterBodyType: 'lake',
  waterBodyName: 'Lake Svityaz',
  caughtFish: [
    {
      fishCategory: 'predatory',
      fishSpecies: 'pike',
      fishCount: 2,
      totalWeightKg: 3.4,
    },
  ],
};

function postSession(input: unknown = validInput) {
  return request(app).post('/api/fishing-sessions').send(input as object);
}

describe('GET /api/version and unknown routes', () => {
  it('responds with API name and semantic version', async () => {
    const response = await request(app).get('/api/version');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      name: 'api',
      version: expect.stringMatching(/^\d+\.\d+\.\d+/),
    });
  });

  it('returns 404 for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist');
    expect(response.status).toBe(404);
  });
});

describe('GET /api/fishing-sessions', () => {
  it('returns seeded fishing sessions with deterministic IDs on first use', async () => {
    const response = await request(app).get('/api/fishing-sessions');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual(readSeedSessions());
  });

  it('seeds through imported app/Supertest and does not write real repo store', async () => {
    const hadRepoStore = existsSync(repoStorePath);
    const repoStoreBefore = hadRepoStore ? readFileSync(repoStorePath, 'utf8') : null;

    const response = await request(app).get('/api/fishing-sessions');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(5);
    expect(readFileSync(path.join(dataDir, 'store.json'), 'utf8')).toContain('"fishingSessions"');

    const hasRepoStoreAfter = existsSync(repoStorePath);
    expect(hasRepoStoreAfter).toBe(hadRepoStore);
    if (hadRepoStore) {
      expect(readFileSync(repoStorePath, 'utf8')).toBe(repoStoreBefore);
    }
  });

  it('returns safe 500 for corrupt store', async () => {
    writeFileSync(path.join(dataDir, 'store.json'), '{not-json', 'utf8');
    const response = await request(app).get('/api/fishing-sessions');
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Internal server error' });
  });
});

describe('POST /api/fishing-sessions', () => {
  it('creates a session, trims strings, assigns UUIDs, returns 201', async () => {
    const response = await postSession({
      ...validInput,
      anglerName: '  Oleksii  ',
      waterBodyName: '  Lake Svityaz  ',
      caughtFish: [{ ...validInput.caughtFish[0], fishSpecies: '  pike  ' }],
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      anglerName: 'Oleksii',
      date: '2026-04-12',
      waterBodyType: 'lake',
      waterBodyName: 'Lake Svityaz',
    });
    expect(response.body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(response.body.caughtFish).toHaveLength(1);
    expect(response.body.caughtFish[0]).toMatchObject({ fishSpecies: 'pike' });
    expect(response.body.caughtFish[0].id).toMatch(/^[0-9a-f]{8}-/i);
  });

  it('allows duplicate identical sessions', async () => {
    const first = await postSession(validInput);
    const second = await postSession(validInput);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.id).not.toBe(first.body.id);
  });

  it('returns 400 Invalid JSON for malformed JSON with JSON content type', async () => {
    const response = await request(app)
      .post('/api/fishing-sessions')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ field: 'body', message: 'Invalid JSON' });
  });

  it('returns 400 Invalid request body for non-JSON/empty/null/array/non-object', async () => {
    const cases = [
      request(app).post('/api/fishing-sessions').type('form').send('a=b'),
      request(app).post('/api/fishing-sessions').set('Content-Type', 'application/json').send(''),
      request(app).post('/api/fishing-sessions').set('Content-Type', 'application/json').send('null'),
      request(app).post('/api/fishing-sessions').send([validInput]),
      request(app).post('/api/fishing-sessions').set('Content-Type', 'application/json').send('"x"'),
    ];
    for (const pending of cases) {
      const response = await pending;
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ field: 'body', message: 'Invalid request body' });
    }
  });

  it('rejects unknown session field with ASCII-alphabetically first name', async () => {
    const response = await postSession({ ...validInput, zzz: 1, aaa: 2 });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ field: 'body', message: 'Unexpected field: aaa' });
  });

  it('rejects session-level id as unexpected field', async () => {
    const response = await postSession({ ...validInput, id: 'mine' });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ field: 'body', message: 'Unexpected field: id' });
  });

  it('rejects POST row id as unexpected field', async () => {
    const response = await postSession({
      ...validInput,
      caughtFish: [{ id: 'row-1', ...validInput.caughtFish[0] }],
    });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ field: 'body', message: 'Unexpected field: id' });
  });

  it('validates missing fields in fixed session then row order', async () => {
    const missingSession = await postSession({
      date: validInput.date,
      waterBodyType: validInput.waterBodyType,
      waterBodyName: validInput.waterBodyName,
      caughtFish: validInput.caughtFish,
    });
    expect(missingSession.body).toEqual({ field: 'anglerName', message: 'Your name is required' });

    const missingRowField = await postSession({
      ...validInput,
      caughtFish: [{ fishSpecies: 'pike', fishCount: 1, totalWeightKg: 1 }],
    });
    expect(missingRowField.body).toEqual({
      field: 'caughtFish.0.fishCategory',
      message: 'Fish category must be predatory or non-predatory',
    });
  });

  it('validates caughtFish array/object rules', async () => {
    const missing = await postSession({ ...validInput, caughtFish: undefined });
    expect(missing.body).toEqual({ field: 'caughtFish', message: 'Caught fish must be an array' });

    const notArray = await postSession({ ...validInput, caughtFish: {} });
    expect(notArray.body).toEqual({ field: 'caughtFish', message: 'Caught fish must be an array' });

    const empty = await postSession({ ...validInput, caughtFish: [] });
    expect(empty.body).toEqual({ field: 'caughtFish', message: 'At least one caught-fish row is required' });

    const notObject = await postSession({ ...validInput, caughtFish: [null] });
    expect(notObject.body).toEqual({ field: 'caughtFish.0', message: 'Caught-fish row must be an object' });
  });

  it('validates exact session field messages', async () => {
    const cases: Array<[unknown, { field: string; message: string }]> = [
      [{ ...validInput, anglerName: '' }, { field: 'anglerName', message: 'Your name is required' }],
      [{ ...validInput, anglerName: '   ' }, { field: 'anglerName', message: 'Your name is required' }],
      [{ ...validInput, anglerName: 1 }, { field: 'anglerName', message: 'Your name must be a string' }],
      [{ ...validInput, anglerName: 'x'.repeat(101) }, { field: 'anglerName', message: 'Your name must be 100 characters or fewer' }],
      [{ ...validInput, date: '2026-02-30' }, { field: 'date', message: 'Date must be a valid date' }],
      [{ ...validInput, date: '2026-13-01' }, { field: 'date', message: 'Date must be a valid date' }],
      [{ ...validInput, waterBodyType: 'sea' }, { field: 'waterBodyType', message: 'Water body type must be pond, river, or lake' }],
      [{ ...validInput, waterBodyName: '' }, { field: 'waterBodyName', message: 'Water body name is required' }],
      [{ ...validInput, waterBodyName: 1 }, { field: 'waterBodyName', message: 'Water body name must be a string' }],
      [{ ...validInput, waterBodyName: 'x'.repeat(101) }, { field: 'waterBodyName', message: 'Water body name must be 100 characters or fewer' }],
    ];
    for (const [input, expected] of cases) {
      const response = await postSession(input);
      expect(response.status).toBe(400);
      expect(response.body).toEqual(expected);
    }
  });

  it('validates date future with server UTC boundary and accepts today', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-22T12:00:00Z'));
    const future = await postSession({ ...validInput, date: '2026-06-23' });
    expect(future.body).toEqual({ field: 'date', message: 'Date cannot be in the future' });
    const today = await postSession({ ...validInput, date: '2026-06-22' });
    expect(today.status).toBe(201);
  });

  it('validates row fields with exact messages and dot/index paths', async () => {
    const mismatch = await postSession({
      ...validInput,
      caughtFish: [{ ...validInput.caughtFish[0], fishCategory: 'non-predatory', fishSpecies: 'perch' }],
    });
    expect(mismatch.body).toEqual({
      field: 'caughtFish.0.fishSpecies',
      message: 'Fish species does not match the selected category',
    });

    const count = await postSession({
      ...validInput,
      caughtFish: [{ ...validInput.caughtFish[0], fishCount: 0 }],
    });
    expect(count.body).toEqual({ field: 'caughtFish.0.fishCount', message: 'Fish count must be an integer of at least 1' });

    const weight = await postSession({
      ...validInput,
      caughtFish: [{ ...validInput.caughtFish[0], totalWeightKg: -1 }],
    });
    expect(weight.body).toEqual({ field: 'caughtFish.0.totalWeightKg', message: 'Total weight must be a number greater than 0' });

    const decimals = await postSession({
      ...validInput,
      caughtFish: [{ ...validInput.caughtFish[0], totalWeightKg: 1.234 }],
    });
    expect(decimals.body).toEqual({
      field: 'caughtFish.0.totalWeightKg',
      message: 'Total weight can have at most two decimal places',
    });

    const exponent = await postSession({
      ...validInput,
      caughtFish: [{ ...validInput.caughtFish[0], totalWeightKg: 1e-2 }],
    });
    expect(exponent.status).toBe(201);
  });
});

describe('PUT /api/fishing-sessions/:id', () => {
  it('updates session, preserves session ID, preserves valid existing row IDs across reorder, assigns new UUID for row without id, removes omitted rows', async () => {
    const seeded = readSeedSessions()[0];
    const rowA = seeded.caughtFish[0];
    const rowB = seeded.caughtFish[1];

    const response = await request(app).put(`/api/fishing-sessions/${seeded.id}`).send({
      anglerName: '  Updated  ',
      date: '2026-05-04',
      waterBodyType: 'river',
      waterBodyName: '  New River  ',
      caughtFish: [
        {
          id: rowB.id,
          fishCategory: rowB.fishCategory,
          fishSpecies: rowB.fishSpecies,
          fishCount: rowB.fishCount,
          totalWeightKg: rowB.totalWeightKg,
        },
        {
          id: rowA.id,
          fishCategory: 'predatory',
          fishSpecies: 'zander',
          fishCount: 3,
          totalWeightKg: 5.25,
        },
        {
          fishCategory: 'non-predatory',
          fishSpecies: 'carp',
          fishCount: 1,
          totalWeightKg: 2,
        },
      ],
    });

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(seeded.id);
    expect(response.body.anglerName).toBe('Updated');
    expect(response.body.waterBodyName).toBe('New River');
    expect(response.body.caughtFish).toHaveLength(3);
    expect(response.body.caughtFish[0].id).toBe(rowB.id);
    expect(response.body.caughtFish[1].id).toBe(rowA.id);
    expect(response.body.caughtFish[1].fishSpecies).toBe('zander');
    expect(response.body.caughtFish[2].id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.body.caughtFish[2].id).not.toBe(rowA.id);
    expect(response.body.caughtFish[2].id).not.toBe(rowB.id);
  });

  it('returns 404 for missing session', async () => {
    const response = await request(app).put('/api/fishing-sessions/missing').send(validInput);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Fishing session not found' });
  });

  it('returns 400 for invalid body and does not change session', async () => {
    const before = await request(app).get('/api/fishing-sessions');
    const response = await request(app).put('/api/fishing-sessions/seed-session-1').send({
      ...validInput,
      date: 'bad-date',
    });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ field: 'date', message: 'Date must be a valid date' });
    const after = await request(app).get('/api/fishing-sessions');
    expect(after.body).toEqual(before.body);
  });

  it('validates PUT row id errors with exact messages and dot/index paths', async () => {
    const seeded = readSeedSessions()[0];

    const invalid = await request(app).put(`/api/fishing-sessions/${seeded.id}`).send({
      ...validInput,
      caughtFish: [{ id: 123, ...validInput.caughtFish[0] }],
    });
    expect(invalid.body).toEqual({ field: 'caughtFish.0.id', message: 'Caught-fish row ID is invalid' });

    const notBelonging = await request(app).put(`/api/fishing-sessions/${seeded.id}`).send({
      ...validInput,
      caughtFish: [{ id: 'seed-session-2-fish-1', ...validInput.caughtFish[0] }],
    });
    expect(notBelonging.body).toEqual({
      field: 'caughtFish.0.id',
      message: 'Caught-fish row ID must belong to this fishing session',
    });

    const duplicate = await request(app).put(`/api/fishing-sessions/${seeded.id}`).send({
      ...validInput,
      caughtFish: [
        { id: seeded.caughtFish[0].id, ...validInput.caughtFish[0] },
        { id: seeded.caughtFish[0].id, fishCategory: 'predatory', fishSpecies: 'perch', fishCount: 1, totalWeightKg: 1 },
      ],
    });
    expect(duplicate.body).toEqual({
      field: 'caughtFish.1.id',
      message: 'Caught-fish row ID must not be duplicated',
    });
  });
});

describe('DELETE /api/fishing-sessions/:id', () => {
  it('deletes existing session and returns 204', async () => {
    const response = await request(app).delete('/api/fishing-sessions/seed-session-1');
    expect(response.status).toBe(204);
    expect(response.text).toBe('');

    const list = await request(app).get('/api/fishing-sessions');
    expect(list.body).toHaveLength(4);
    expect((list.body as FishingSession[]).some((s) => s.id === 'seed-session-1')).toBe(false);
  });

  it('returns 404 for missing session', async () => {
    const response = await request(app).delete('/api/fishing-sessions/missing');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Fishing session not found' });
  });
});

describe('Legacy D2 migration through API', () => {
  it('migrates legacy store on first GET and preserves backup', async () => {
    const legacy = { catchRecords: [{ id: 'c1' }], fishingTrips: [] };
    writeFileSync(path.join(dataDir, 'store.json'), JSON.stringify(legacy), 'utf8');

    const response = await request(app).get('/api/fishing-sessions');

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(5);
    expect(JSON.parse(readFileSync(path.join(dataDir, 'store.legacy.json'), 'utf8'))).toEqual(legacy);
  });
});
