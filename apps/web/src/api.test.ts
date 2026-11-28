import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiRequestError,
  createFishingSession,
  deleteFishingSession,
  fetchFishingSessions,
  isApiFieldError,
  updateFishingSession,
} from './api.ts';
import type { FishingSession } from './types.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mockJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const session: FishingSession = {
  id: 's1',
  anglerName: 'Oleksii',
  date: '2026-04-12',
  waterBodyType: 'lake',
  waterBodyName: 'Lake Svityaz',
  caughtFish: [
    { id: 'r1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 2, totalWeightKg: 3.4 },
  ],
};

describe('api fishing sessions', () => {
  it('fetchFishingSessions uses relative URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockJsonResponse([session]));
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchFishingSessions();

    expect(fetchMock).toHaveBeenCalledWith('/api/fishing-sessions', { signal: undefined });
    expect(result).toEqual([session]);
  });

  it('createFishingSession posts JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockJsonResponse(session, 201));
    vi.stubGlobal('fetch', fetchMock);
    const input = {
      anglerName: 'Oleksii',
      date: '2026-04-12',
      waterBodyType: 'lake' as const,
      waterBodyName: 'Lake Svityaz',
      caughtFish: [{ fishCategory: 'predatory' as const, fishSpecies: 'pike', fishCount: 2, totalWeightKg: 3.4 }],
    };

    const result = await createFishingSession(input);

    expect(fetchMock).toHaveBeenCalledWith('/api/fishing-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    expect(result).toEqual(session);
  });

  it('updateFishingSession puts JSON to encoded URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockJsonResponse(session));
    vi.stubGlobal('fetch', fetchMock);
    const input = { ...session, caughtFish: session.caughtFish };

    const result = await updateFishingSession('id/1', input);

    expect(fetchMock).toHaveBeenCalledWith('/api/fishing-sessions/id%2F1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    expect(result).toEqual(session);
  });

  it('deleteFishingSession uses DELETE and throws ApiRequestError on failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => undefined } as Response)
      .mockResolvedValueOnce(mockJsonResponse({ message: 'Fishing session not found' }, 404));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteFishingSession('s1')).resolves.toBeUndefined();
    await expect(deleteFishingSession('missing')).rejects.toSatisfy((error: unknown) => {
      return error instanceof ApiRequestError && error.status === 404;
    });
  });

  it('isApiFieldError identifies field errors', () => {
    expect(isApiFieldError({ field: 'date', message: 'Date is required' })).toBe(true);
    expect(isApiFieldError({ message: 'Internal server error' })).toBe(false);
  });
});
