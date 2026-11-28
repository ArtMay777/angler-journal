import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { readStore, writeStore } from '../store.ts';
import type { CaughtFishRow, CaughtFishRowInput, FishingSession } from '../types.ts';
import { ValidationError, validateFishingSessionInput } from '../validation/fishingSessions.ts';

export async function getFishingSessions(_request: Request, response: Response): Promise<void> {
  const store = await readStore();
  response.json(store.fishingSessions);
}

export async function createFishingSession(request: Request, response: Response): Promise<void> {
  const input = validateFishingSessionInput(request.body, 'post');
  const store = await readStore();
  const session: FishingSession = {
    id: randomUUID(),
    anglerName: input.anglerName,
    date: input.date,
    waterBodyType: input.waterBodyType,
    waterBodyName: input.waterBodyName,
    caughtFish: input.caughtFish.map(toNewCaughtFishRow),
  };
  await writeStore({ fishingSessions: [...store.fishingSessions, session] });
  response.status(201).json(session);
}

export async function updateFishingSession(request: Request, response: Response): Promise<void> {
  const input = validateFishingSessionInput(request.body, 'put');
  const id = getIdParam(request);
  const store = await readStore();
  const index = store.fishingSessions.findIndex((session) => session.id === id);
  if (index < 0) {
    response.status(404).json({ message: 'Fishing session not found' });
    return;
  }

  const existing = store.fishingSessions[index];
  const caughtFish = resolveUpdatedCaughtFishRows(existing, input.caughtFish);
  const updated: FishingSession = {
    id,
    anglerName: input.anglerName,
    date: input.date,
    waterBodyType: input.waterBodyType,
    waterBodyName: input.waterBodyName,
    caughtFish,
  };

  const fishingSessions = [...store.fishingSessions];
  fishingSessions[index] = updated;
  await writeStore({ fishingSessions });
  response.json(updated);
}

export async function deleteFishingSession(request: Request, response: Response): Promise<void> {
  const id = getIdParam(request);
  const store = await readStore();
  const index = store.fishingSessions.findIndex((session) => session.id === id);
  if (index < 0) {
    response.status(404).json({ message: 'Fishing session not found' });
    return;
  }

  await writeStore({
    fishingSessions: store.fishingSessions.filter((session) => session.id !== id),
  });
  response.status(204).send();
}

function toNewCaughtFishRow(input: CaughtFishRowInput): CaughtFishRow {
  return {
    id: randomUUID(),
    fishCategory: input.fishCategory,
    fishSpecies: input.fishSpecies,
    fishCount: input.fishCount,
    totalWeightKg: input.totalWeightKg,
  };
}

function resolveUpdatedCaughtFishRows(
  existing: FishingSession,
  inputs: CaughtFishRowInput[],
): CaughtFishRow[] {
  const existingRowIds = new Set(existing.caughtFish.map((row) => row.id));
  const seenIds = new Set<string>();

  return inputs.map((input, index) => {
    if (input.id === undefined) {
      return toNewCaughtFishRow(input);
    }

    const path = `caughtFish.${index}.id`;
    if (seenIds.has(input.id)) {
      throw new ValidationError(path, 'Caught-fish row ID must not be duplicated');
    }
    seenIds.add(input.id);

    if (!existingRowIds.has(input.id)) {
      throw new ValidationError(path, 'Caught-fish row ID must belong to this fishing session');
    }

    return {
      id: input.id,
      fishCategory: input.fishCategory,
      fishSpecies: input.fishSpecies,
      fishCount: input.fishCount,
      totalWeightKg: input.totalWeightKg,
    };
  });
}

function getIdParam(request: Request): string {
  const param = request.params.id;
  if (typeof param !== 'string') {
    throw new Error('Invalid id param');
  }
  return param;
}
