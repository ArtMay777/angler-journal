export type FishCategory = 'predatory' | 'non-predatory';
export type WaterBodyType = 'pond' | 'river' | 'lake';

export interface CaughtFishRow {
  id: string;
  fishCategory: FishCategory;
  fishSpecies: string;
  fishCount: number;
  totalWeightKg: number;
}

export interface CaughtFishRowInput {
  id?: string;
  fishCategory: FishCategory;
  fishSpecies: string;
  fishCount: number;
  totalWeightKg: number;
}

export interface FishingSession {
  id: string;
  anglerName: string;
  date: string;
  waterBodyType: WaterBodyType;
  waterBodyName: string;
  caughtFish: CaughtFishRow[];
}

export interface FishingSessionInput {
  anglerName: string;
  date: string;
  waterBodyType: WaterBodyType;
  waterBodyName: string;
  caughtFish: CaughtFishRowInput[];
}

export interface Store {
  fishingSessions: FishingSession[];
}

export interface ApiErrorBody {
  message: string;
}

export interface ApiFieldErrorBody {
  field: string;
  message: string;
}
