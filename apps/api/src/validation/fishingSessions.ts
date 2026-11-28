import type { CaughtFishRowInput, FishCategory, FishingSessionInput, WaterBodyType } from '../types.ts';
import { validateIsoDateString } from './date.ts';

const SESSION_FIELD_ORDER = ['anglerName', 'date', 'waterBodyType', 'waterBodyName', 'caughtFish'] as const;
const ROW_FIELD_ORDER = ['fishCategory', 'fishSpecies', 'fishCount', 'totalWeightKg'] as const;
const PUT_ROW_FIELD_ORDER = ['id', ...ROW_FIELD_ORDER] as const;

const FISH_SPECIES_BY_CATEGORY: Record<FishCategory, readonly string[]> = {
  predatory: ['pike', 'perch', 'zander'],
  'non-predatory': ['crucian carp', 'carp', 'bream', 'silver carp'],
};

const WATER_BODY_TYPES: readonly WaterBodyType[] = ['pond', 'river', 'lake'];

export class ValidationError extends Error {
  readonly status = 400;
  readonly body: { field: string; message: string };

  constructor(field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.body = { field, message };
  }
}

export function validateFishingSessionInput(body: unknown, mode: 'post' | 'put'): FishingSessionInput {
  if (!isJsonObject(body)) {
    throw new ValidationError('body', 'Invalid request body');
  }

  if (Object.keys(body).length === 0) {
    throw new ValidationError('body', 'Invalid request body');
  }

  rejectUnknownFields(body, SESSION_FIELD_ORDER);

  for (const field of SESSION_FIELD_ORDER) {
    if (!(field in body)) {
      throw new ValidationError(field, missingSessionFieldMessage(field));
    }
  }

  const record = body as Record<string, unknown>;
  const anglerName = validateAnglerName(record.anglerName);
  const date = validateDate(record.date);
  const waterBodyType = validateWaterBodyType(record.waterBodyType);
  const waterBodyName = validateWaterBodyName(record.waterBodyName);
  const caughtFish = validateCaughtFish(record.caughtFish, mode);

  return { anglerName, date, waterBodyType, waterBodyName, caughtFish };
}

function validateCaughtFish(value: unknown, mode: 'post' | 'put'): CaughtFishRowInput[] {
  if (value === undefined || value === null || !Array.isArray(value)) {
    throw new ValidationError('caughtFish', 'Caught fish must be an array');
  }
  if (value.length === 0) {
    throw new ValidationError('caughtFish', 'At least one caught-fish row is required');
  }

  return value.map((row, index) => validateCaughtFishRow(row, index, mode));
}

function validateCaughtFishRow(value: unknown, index: number, mode: 'post' | 'put'): CaughtFishRowInput {
  const path = `caughtFish.${index}`;
  if (!isJsonObject(value)) {
    throw new ValidationError(path, 'Caught-fish row must be an object');
  }

  const allowedFields = mode === 'put' ? PUT_ROW_FIELD_ORDER : ROW_FIELD_ORDER;
  rejectUnknownFields(value, allowedFields);

  for (const field of ROW_FIELD_ORDER) {
    if (!(field in value)) {
      throw new ValidationError(`${path}.${field}`, missingRowFieldMessage(field));
    }
  }

  const record = value as Record<string, unknown>;
  const fishCategory = validateFishCategory(record.fishCategory, path);
  const fishSpecies = validateFishSpecies(record.fishSpecies, fishCategory, path);
  const fishCount = validateFishCount(record.fishCount, path);
  const totalWeightKg = validateTotalWeightKg(record.totalWeightKg, path);

  const row: CaughtFishRowInput = { fishCategory, fishSpecies, fishCount, totalWeightKg };
  if (mode === 'put' && 'id' in record) {
    row.id = validateRowId(record.id, path);
  }
  return row;
}

function rejectUnknownFields(value: Record<string, unknown>, allowed: readonly string[]): void {
  const unknownFields = Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (unknownFields.length > 0) {
    throw new ValidationError('body', `Unexpected field: ${unknownFields[0]}`);
  }
}

function missingSessionFieldMessage(
  field: (typeof SESSION_FIELD_ORDER)[number],
): string {
  switch (field) {
    case 'anglerName':
      return 'Your name is required';
    case 'date':
      return 'Date is required';
    case 'waterBodyType':
      return 'Water body type must be pond, river, or lake';
    case 'waterBodyName':
      return 'Water body name is required';
    case 'caughtFish':
      return 'Caught fish must be an array';
  }
}

function missingRowFieldMessage(field: (typeof ROW_FIELD_ORDER)[number]): string {
  switch (field) {
    case 'fishCategory':
      return 'Fish category must be predatory or non-predatory';
    case 'fishSpecies':
      return 'Fish species is required';
    case 'fishCount':
      return 'Fish count must be an integer of at least 1';
    case 'totalWeightKg':
      return 'Total weight must be a number greater than 0';
  }
}

function validateAnglerName(value: unknown): string {
  if (value === undefined || value === null) {
    throw new ValidationError('anglerName', 'Your name is required');
  }
  if (typeof value !== 'string') {
    throw new ValidationError('anglerName', 'Your name must be a string');
  }
  const normalized = value.trim();
  if (normalized.length === 0 || normalized.length > 100) {
    if (normalized.length === 0) throw new ValidationError('anglerName', 'Your name is required');
    throw new ValidationError('anglerName', 'Your name must be 100 characters or fewer');
  }
  return normalized;
}

function validateDate(value: unknown): string {
  if (value === undefined || value === null) {
    throw new ValidationError('date', 'Date is required');
  }
  if (typeof value !== 'string') {
    throw new ValidationError('date', 'Date must be a valid date');
  }
  const result = validateIsoDateString(value);
  if (result === 'invalid') {
    throw new ValidationError('date', 'Date must be a valid date');
  }
  if (result === 'future') {
    throw new ValidationError('date', 'Date cannot be in the future');
  }
  return value;
}

function validateWaterBodyType(value: unknown): WaterBodyType {
  if (value === 'pond' || value === 'river' || value === 'lake') return value;
  if (value === undefined || value === null || typeof value !== 'string' || !WATER_BODY_TYPES.includes(value as WaterBodyType)) {
    throw new ValidationError('waterBodyType', 'Water body type must be pond, river, or lake');
  }
  return value as WaterBodyType;
}

function validateWaterBodyName(value: unknown): string {
  if (value === undefined || value === null) {
    throw new ValidationError('waterBodyName', 'Water body name is required');
  }
  if (typeof value !== 'string') {
    throw new ValidationError('waterBodyName', 'Water body name must be a string');
  }
  const normalized = value.trim();
  if (normalized.length === 0) {
    throw new ValidationError('waterBodyName', 'Water body name is required');
  }
  if (normalized.length > 100) {
    throw new ValidationError('waterBodyName', 'Water body name must be 100 characters or fewer');
  }
  return normalized;
}

function validateFishCategory(value: unknown, path: string): FishCategory {
  if (value !== 'predatory' && value !== 'non-predatory') {
    throw new ValidationError(`${path}.fishCategory`, 'Fish category must be predatory or non-predatory');
  }
  return value;
}

function validateFishSpecies(value: unknown, fishCategory: FishCategory, path: string): string {
  if (value === undefined || value === null) {
    throw new ValidationError(`${path}.fishSpecies`, 'Fish species is required');
  }
  if (typeof value !== 'string') {
    throw new ValidationError(`${path}.fishSpecies`, 'Fish species must be a string');
  }
  const normalized = value.trim();
  if (normalized.length === 0) {
    throw new ValidationError(`${path}.fishSpecies`, 'Fish species is required');
  }
  if (normalized.length > 100) {
    throw new ValidationError(`${path}.fishSpecies`, 'Fish species must be 100 characters or fewer');
  }
  if (!FISH_SPECIES_BY_CATEGORY[fishCategory].includes(normalized)) {
    throw new ValidationError(`${path}.fishSpecies`, 'Fish species does not match the selected category');
  }
  return normalized;
}

function validateFishCount(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new ValidationError(`${path}.fishCount`, 'Fish count must be an integer of at least 1');
  }
  return value;
}

function validateTotalWeightKg(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${path}.totalWeightKg`, 'Total weight must be a number greater than 0');
  }
  if (Math.abs(value * 100 - Math.round(value * 100)) >= 1e-9) {
    throw new ValidationError(`${path}.totalWeightKg`, 'Total weight can have at most two decimal places');
  }
  return value;
}

function validateRowId(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`${path}.id`, 'Caught-fish row ID is invalid');
  }
  return value;
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
