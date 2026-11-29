import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ApiRequestError,
  createFishingSession,
  deleteFishingSession,
  fetchFishingSessions,
  isApiFieldError,
  updateFishingSession,
} from './api.ts';
import type {
  CaughtFishRowInput,
  FishCategory,
  FishCategoryFilter,
  FishingSession,
  FishingSessionInput,
  WaterBodyType,
} from './types.ts';
import { DateInput } from './components/DateInput.tsx';
import { formatIsoToVisibleDate, visibleDateToIso } from './utils/date.ts';
import {
  calculateVisibleCatchStatistics,
  filterVisibleFishingSessions,
  formatSessionDate,
  formatTotalWeightKg,
  sortFishingSessions,
} from './utils/fishingJournal.ts';

const FISH_CATEGORY_FILTER_OPTIONS: Array<{ value: FishCategoryFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'predatory', label: 'Predatory' },
  { value: 'non-predatory', label: 'Non-predatory' },
];

const WATER_BODY_OPTIONS: Array<{ value: WaterBodyType; label: string }> = [
  { value: 'pond', label: 'Pond' },
  { value: 'river', label: 'River' },
  { value: 'lake', label: 'Lake' },
];

const FISH_CATEGORY_OPTIONS: Array<{ value: FishCategory; label: string }> = [
  { value: 'predatory', label: 'Predatory' },
  { value: 'non-predatory', label: 'Non-predatory' },
];

const FISH_SPECIES_OPTIONS: Record<FishCategory, Array<{ value: string; label: string }>> = {
  predatory: [
    { value: 'pike', label: 'Pike' },
    { value: 'perch', label: 'Perch' },
    { value: 'zander', label: 'Zander' },
  ],
  'non-predatory': [
    { value: 'crucian carp', label: 'Crucian carp' },
    { value: 'carp', label: 'Carp' },
    { value: 'bream', label: 'Bream' },
    { value: 'silver carp', label: 'Silver carp' },
  ],
};

const BUTTON_BASE =
  'rounded-md text-sm font-medium transition duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-inherit disabled:hover:text-inherit disabled:active:scale-100 disabled:shadow-none';
const BUTTON_PRIMARY = `${BUTTON_BASE} bg-teal-800 px-3.5 py-2 text-white shadow-sm hover:bg-teal-700 focus-visible:ring-teal-600`;
const BUTTON_SECONDARY = `${BUTTON_BASE} border border-slate-300 bg-white px-3.5 py-2 text-slate-700 hover:bg-slate-50 focus-visible:ring-slate-400`;
const BUTTON_DANGER = `${BUTTON_BASE} border border-rose-300 bg-white px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-50 focus-visible:ring-rose-400`;
const BUTTON_DANGER_SMALL = `${BUTTON_BASE} border border-rose-300 bg-white px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-50 focus-visible:ring-rose-400`;
const BUTTON_SECONDARY_SMALL = `${BUTTON_BASE} border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 focus-visible:ring-slate-400`;
const INPUT_BASE =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';
const PANEL_BASE =
  'aj-fade-up rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm backdrop-blur-sm sm:p-6';

interface CaughtFishRowFormValue {
  id?: string;
  fishCategory: FishCategory;
  fishSpecies: string;
  fishCount: string;
  totalWeightKg: string;
}

interface FishingSessionFormValues {
  anglerName: string;
  date: string;
  waterBodyType: WaterBodyType;
  waterBodyName: string;
  caughtFish: CaughtFishRowFormValue[];
}

function createEmptyCaughtFishRow(): CaughtFishRowFormValue {
  return {
    fishCategory: 'predatory',
    fishSpecies: '',
    fishCount: '',
    totalWeightKg: '',
  };
}

const EMPTY_FORM: FishingSessionFormValues = {
  anglerName: '',
  date: '',
  waterBodyType: 'pond',
  waterBodyName: '',
  caughtFish: [createEmptyCaughtFishRow()],
};

function formatFishCategory(category: FishCategory): string {
  return category === 'predatory' ? 'Predatory' : 'Non-predatory';
}

function formatWaterBodyType(type: WaterBodyType): string {
  return WATER_BODY_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

function toFormValues(session: FishingSession): FishingSessionFormValues {
  return {
    anglerName: session.anglerName,
    date: formatIsoToVisibleDate(session.date),
    waterBodyType: session.waterBodyType,
    waterBodyName: session.waterBodyName,
    caughtFish: session.caughtFish.map((row) => ({
      id: row.id,
      fishCategory: row.fishCategory,
      fishSpecies: row.fishSpecies,
      fishCount: String(row.fishCount),
      totalWeightKg: String(row.totalWeightKg),
    })),
  };
}

function parseTotalWeightKgInput(value: string): number {
  const trimmed = value.trim();
  if (trimmed === '') return Number.NaN;
  const normalized = trimmed.replace(',', '.');
  return Number(normalized);
}

function toInput(values: FishingSessionFormValues): FishingSessionInput {
  return {
    anglerName: values.anglerName,
    date: visibleDateToIso(values.date),
    waterBodyType: values.waterBodyType,
    waterBodyName: values.waterBodyName,
    caughtFish: values.caughtFish.map((row): CaughtFishRowInput => {
      const input: CaughtFishRowInput = {
        fishCategory: row.fishCategory,
        fishSpecies: row.fishSpecies,
        fishCount: row.fishCount.trim() === '' ? Number.NaN : Number(row.fishCount),
        totalWeightKg: parseTotalWeightKgInput(row.totalWeightKg),
      };
      if (row.id) {
        input.id = row.id;
      }
      return input;
    }),
  };
}

function getMutationErrorMessage(error: unknown, action: 'save' | 'delete'): string {
  if (error instanceof ApiRequestError && error.status === 404) {
    return 'Fishing session not found';
  }
  return action === 'delete'
    ? 'Could not delete fishing session. Please try again.'
    : 'Could not save fishing session. Please try again.';
}

function getFieldError(errors: Record<string, string>, field: string): string | undefined {
  return errors[field];
}

export default function App() {
  const [sessions, setSessions] = useState<FishingSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<FishCategoryFilter>('all');
  const [formValues, setFormValues] = useState<FishingSessionFormValues>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newRowIndex, setNewRowIndex] = useState<number | null>(null);
  const formSectionRef = useRef<HTMLElement | null>(null);
  const formHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const loadSessions = useCallback(
    async (options?: { signal?: AbortSignal; preserveData?: boolean }) => {
      const signal = options?.signal;
      const preserveData = options?.preserveData ?? false;
      if (!preserveData) {
        setIsLoading(true);
      }
      setLoadError(false);
      try {
        const nextSessions = await fetchFishingSessions(signal);
        if (signal?.aborted) return;
        setSessions(nextSessions);
      } catch {
        if (signal?.aborted) return;
        setLoadError(true);
      } finally {
        if (!signal?.aborted && !preserveData) {
          setIsLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial async load
    void loadSessions({ signal: controller.signal });
    return () => controller.abort();
  }, [loadSessions]);

  const visibleSessions = useMemo(() => {
    const sorted = sortFishingSessions(sessions);
    return filterVisibleFishingSessions(sorted, filter);
  }, [sessions, filter]);

  const statistics = useMemo(() => calculateVisibleCatchStatistics(visibleSessions), [visibleSessions]);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setFormValues({ ...EMPTY_FORM, caughtFish: [createEmptyCaughtFishRow()] });
    setFormErrors({});
    setFormMessage(null);
    setNewRowIndex(null);
  }, []);

  const clearFieldError = (field: string) => {
    setFormErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSessionFieldChange = (
    field: keyof Pick<FishingSessionFormValues, 'anglerName' | 'date' | 'waterBodyType' | 'waterBodyName'>,
    value: string,
  ) => {
    setFormValues((current) => ({ ...current, [field]: value }));
    clearFieldError(field);
  };

  const handleRowFieldChange = (
    index: number,
    field: keyof CaughtFishRowFormValue,
    value: string,
  ) => {
    setFormValues((current) => {
      const caughtFish = current.caughtFish.map((row, rowIndex) => {
        if (rowIndex !== index) return row;
        if (field === 'fishCategory') {
          return { ...row, fishCategory: value as FishCategory, fishSpecies: '' };
        }
        return { ...row, [field]: value };
      });
      return { ...current, caughtFish };
    });
    clearFieldError(`caughtFish.${index}.${field}`);
    if (field === 'fishCategory') {
      clearFieldError(`caughtFish.${index}.fishSpecies`);
    }
  };

  const clearCaughtFishErrors = () => {
    setFormErrors((current) => {
      let changed = false;
      const next: Record<string, string> = {};
      for (const [field, message] of Object.entries(current)) {
        if (field === 'caughtFish' || field.startsWith('caughtFish.')) {
          changed = true;
          continue;
        }
        next[field] = message;
      }
      return changed ? next : current;
    });
  };

  const handleAddFish = () => {
    setFormValues((current) => {
      const nextIndex = current.caughtFish.length;
      setNewRowIndex(nextIndex);
      return {
        ...current,
        caughtFish: [...current.caughtFish, createEmptyCaughtFishRow()],
      };
    });
    clearCaughtFishErrors();
  };

  const handleRemoveFish = (index: number) => {
    setFormValues((current) => {
      if (current.caughtFish.length <= 1) return current;
      return {
        ...current,
        caughtFish: current.caughtFish.filter((_, rowIndex) => rowIndex !== index),
      };
    });
    setNewRowIndex(null);
    clearCaughtFishErrors();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFormErrors({});
    setFormMessage(null);
    const input = toInput(formValues);

    try {
      if (editingId) {
        await updateFishingSession(editingId, input);
      } else {
        await createFishingSession(input);
      }
      resetForm();
      await loadSessions({ preserveData: sessions.length > 0 });
    } catch (error: unknown) {
      if (error instanceof ApiRequestError && error.status === 400 && isApiFieldError(error.body)) {
        if (error.body.field === 'body') {
          setFormMessage(error.body.message);
        } else {
          setFormErrors({ [error.body.field]: error.body.message });
        }
      } else {
        setFormMessage(getMutationErrorMessage(error, 'save'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (session: FishingSession) => {
    setEditingId(session.id);
    setFormValues(toFormValues(session));
    setFormErrors({});
    setFormMessage(null);
    setNewRowIndex(null);

    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        formHeadingRef.current?.focus();
      });
    } else {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      formHeadingRef.current?.focus();
    }
  };

  const handleDelete = async (session: FishingSession) => {
    const confirmed = window.confirm(
      'Delete this fishing session? All caught-fish rows inside it will be deleted.',
    );
    if (!confirmed) return;

    setIsSubmitting(true);
    setFormErrors({});
    setFormMessage(null);
    try {
      await deleteFishingSession(session.id);
      if (editingId === session.id) {
        resetForm();
      }
      await loadSessions({ preserveData: sessions.length > 0 });
    } catch (error: unknown) {
      setFormMessage(getMutationErrorMessage(error, 'delete'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const showSessions = !isLoading && (!loadError || sessions.length > 0) && visibleSessions.length > 0;
  const showEmptyNoSessions = !isLoading && !loadError && sessions.length === 0;
  const showEmptyCategory =
    !isLoading && !loadError && sessions.length > 0 && visibleSessions.length === 0 && filter !== 'all';

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#edf5f8_0%,#f7fbfd_45%,#eef4f7_100%)] px-4 py-8 text-slate-900 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="aj-fade-up mb-8 rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-sm backdrop-blur-sm sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">Fishing journal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Angler Journal</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Record sessions, track catches, and keep your fishing history clear and easy to review.
          </p>
        </header>

        <section
          ref={formSectionRef}
          aria-labelledby="session-form-heading"
          className={`${PANEL_BASE} aj-fade-delay-1`}
        >
          <div className="flex flex-col gap-1 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Session details</p>
              <h2
                id="session-form-heading"
                ref={formHeadingRef}
                tabIndex={-1}
                className="mt-1 text-xl font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                {editingId ? 'Edit fishing session' : 'Add fishing session'}
              </h2>
            </div>
            <p className="text-sm text-slate-500">Shared details apply to every fish in this session.</p>
          </div>
          <form className="mt-5 grid gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="anglerName">
                Your name
              </label>
              <input
                id="anglerName"
                name="anglerName"
                type="text"
                className={INPUT_BASE}
                value={formValues.anglerName}
                onChange={(event) => handleSessionFieldChange('anglerName', event.target.value)}
                aria-describedby={getFieldError(formErrors, 'anglerName') ? 'anglerName-error' : undefined}
              />
              {getFieldError(formErrors, 'anglerName') && (
                <p id="anglerName-error" className="mt-1 text-sm text-red-700">
                  {formErrors.anglerName}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="date">
                Date
              </label>
              <DateInput
                id="date"
                value={formValues.date}
                onChange={(value) => handleSessionFieldChange('date', value)}
                ariaDescribedBy={getFieldError(formErrors, 'date') ? 'date-error' : undefined}
                inputClassName={INPUT_BASE}
                buttonClassName={BUTTON_SECONDARY_SMALL}
              />
              {getFieldError(formErrors, 'date') && (
                <p id="date-error" className="mt-1 text-sm text-red-700">
                  {formErrors.date}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="waterBodyType">
                Water body type
              </label>
              <select
                id="waterBodyType"
                name="waterBodyType"
                className={INPUT_BASE}
                value={formValues.waterBodyType}
                onChange={(event) => handleSessionFieldChange('waterBodyType', event.target.value)}
                aria-describedby={getFieldError(formErrors, 'waterBodyType') ? 'waterBodyType-error' : undefined}
              >
                {WATER_BODY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {getFieldError(formErrors, 'waterBodyType') && (
                <p id="waterBodyType-error" className="mt-1 text-sm text-red-700">
                  {formErrors.waterBodyType}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700" htmlFor="waterBodyName">
                Water body name
              </label>
              <input
                id="waterBodyName"
                name="waterBodyName"
                type="text"
                className={INPUT_BASE}
                value={formValues.waterBodyName}
                onChange={(event) => handleSessionFieldChange('waterBodyName', event.target.value)}
                aria-describedby={getFieldError(formErrors, 'waterBodyName') ? 'waterBodyName-error' : undefined}
              />
              {getFieldError(formErrors, 'waterBodyName') && (
                <p id="waterBodyName-error" className="mt-1 text-sm text-red-700">
                  {formErrors.waterBodyName}
                </p>
              )}
            </div>

            <div className="sm:col-span-2 mt-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Caught fish</h3>
                  <p className="text-sm text-slate-500">Add one or more fish rows for this session.</p>
                </div>
              </div>
              {getFieldError(formErrors, 'caughtFish') && (
                <p id="caughtFish-error" className="mt-2 text-sm text-red-700">
                  {formErrors.caughtFish}
                </p>
              )}
              <div className="mt-4 space-y-4">
                {formValues.caughtFish.map((row, index) => {
                  const rowIdField = `caughtFish.${index}.id`;
                  const fishCategoryField = `caughtFish.${index}.fishCategory`;
                  const fishSpeciesField = `caughtFish.${index}.fishSpecies`;
                  const fishCountField = `caughtFish.${index}.fishCount`;
                  const totalWeightField = `caughtFish.${index}.totalWeightKg`;
                  const rowPrefix = `caughtFish-${index}`;
                  const canRemoveRow = formValues.caughtFish.length > 1;
                  return (
                    <div
                      key={row.id ?? `new-${index}`}
                      className={`aj-lift rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${index === newRowIndex ? 'aj-row-in' : ''}`}
                      aria-describedby={getFieldError(formErrors, rowIdField) ? `${rowPrefix}-id-error` : undefined}
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <h4 className="text-sm font-semibold text-slate-800">Fish {index + 1}</h4>
                        {canRemoveRow && (
                          <button
                            type="button"
                            className={BUTTON_DANGER_SMALL}
                            onClick={() => handleRemoveFish(index)}
                          >
                            Remove fish
                          </button>
                        )}
                      </div>
                      {getFieldError(formErrors, rowIdField) && (
                        <p id={`${rowPrefix}-id-error`} className="mt-1 text-sm text-red-700">
                          {formErrors[rowIdField]}
                        </p>
                      )}
                      <div className="mt-3 grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-sm font-medium text-slate-700" htmlFor={`${rowPrefix}-fishCategory`}>
                            Fish category
                          </label>
                          <select
                            id={`${rowPrefix}-fishCategory`}
                            className={INPUT_BASE}
                            value={row.fishCategory}
                            onChange={(event) => handleRowFieldChange(index, 'fishCategory', event.target.value)}
                            aria-describedby={getFieldError(formErrors, fishCategoryField) ? `${rowPrefix}-fishCategory-error` : undefined}
                          >
                            {FISH_CATEGORY_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {getFieldError(formErrors, fishCategoryField) && (
                            <p id={`${rowPrefix}-fishCategory-error`} className="mt-1 text-sm text-red-700">
                              {formErrors[fishCategoryField]}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700" htmlFor={`${rowPrefix}-fishSpecies`}>
                            Fish species
                          </label>
                          <select
                            id={`${rowPrefix}-fishSpecies`}
                            className={INPUT_BASE}
                            value={row.fishSpecies}
                            onChange={(event) => handleRowFieldChange(index, 'fishSpecies', event.target.value)}
                            aria-describedby={getFieldError(formErrors, fishSpeciesField) ? `${rowPrefix}-fishSpecies-error` : undefined}
                          >
                            <option value="">Select fish species</option>
                            {FISH_SPECIES_OPTIONS[row.fishCategory].map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {getFieldError(formErrors, fishSpeciesField) && (
                            <p id={`${rowPrefix}-fishSpecies-error`} className="mt-1 text-sm text-red-700">
                              {formErrors[fishSpeciesField]}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700" htmlFor={`${rowPrefix}-fishCount`}>
                            Fish count
                          </label>
                          <input
                            id={`${rowPrefix}-fishCount`}
                            type="text"
                            inputMode="numeric"
                            className={INPUT_BASE}
                            value={row.fishCount}
                            onChange={(event) => handleRowFieldChange(index, 'fishCount', event.target.value)}
                            aria-describedby={getFieldError(formErrors, fishCountField) ? `${rowPrefix}-fishCount-error` : undefined}
                          />
                          {getFieldError(formErrors, fishCountField) && (
                            <p id={`${rowPrefix}-fishCount-error`} className="mt-1 text-sm text-red-700">
                              {formErrors[fishCountField]}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700" htmlFor={`${rowPrefix}-totalWeightKg`}>
                            Total weight
                          </label>
                          <input
                            id={`${rowPrefix}-totalWeightKg`}
                            type="text"
                            inputMode="decimal"
                            className={INPUT_BASE}
                            value={row.totalWeightKg}
                            onChange={(event) => handleRowFieldChange(index, 'totalWeightKg', event.target.value)}
                            aria-describedby={getFieldError(formErrors, totalWeightField) ? `${rowPrefix}-totalWeightKg-error` : undefined}
                          />
                          {getFieldError(formErrors, totalWeightField) && (
                            <p id={`${rowPrefix}-totalWeightKg-error`} className="mt-1 text-sm text-red-700">
                              {formErrors[totalWeightField]}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3">
                <button
                  type="button"
                  className={BUTTON_SECONDARY}
                  onClick={handleAddFish}
                >
                  Add another fish
                </button>
              </div>
            </div>

            {formMessage && (
              <p className="sm:col-span-2 text-sm text-red-700" role="alert">
                {formMessage}
              </p>
            )}

            <div className="sm:col-span-2 flex gap-2">
              <button
                type="submit"
                className={BUTTON_PRIMARY}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Submitting...' : editingId ? 'Save changes' : 'Add fishing session'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className={BUTTON_SECONDARY}
                  onClick={resetForm}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section
          aria-labelledby="catch-statistics-heading"
          className={`${PANEL_BASE} aj-fade-delay-2 mt-6`}
        >
          <div className="flex flex-col gap-1 border-b border-slate-200 pb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Overview</p>
            <h2 id="catch-statistics-heading" className="text-xl font-semibold text-slate-900">
              Catch statistics
            </h2>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="aj-lift rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <dt className="text-sm font-medium text-teal-800">Total fish count</dt>
              <dd className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{statistics.totalFishCount}</dd>
              <p className="mt-1 text-xs text-slate-500">Fish currently in view</p>
            </div>
            <div className="aj-lift rounded-xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <dt className="text-sm font-medium text-amber-800">Total weight</dt>
              <dd className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{formatTotalWeightKg(statistics.totalWeightKg)}</dd>
              <p className="mt-1 text-xs text-slate-500">Combined weight in view</p>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="fishing-journal-heading"
          className={`${PANEL_BASE} aj-fade-delay-3 mt-6`}
        >
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">History</p>
              <h2 id="fishing-journal-heading" className="text-xl font-semibold text-slate-900">
                Fishing journal
              </h2>
            </div>
            <label className="text-sm font-medium text-slate-700">
              Fish category filter
              <select
                className={`${INPUT_BASE} mt-1 sm:min-w-52`}
                value={filter}
                onChange={(event) => setFilter(event.target.value as FishCategoryFilter)}
              >
                {FISH_CATEGORY_FILTER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div role="status" aria-live="polite" className="mt-4 text-sm text-slate-600">
            {isLoading && <p className="rounded-lg bg-slate-50 px-3 py-2">Loading fishing sessions...</p>}
            {loadError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
                <p>Could not load fishing sessions</p>
                <button
                  type="button"
                  className={`mt-2 ${BUTTON_PRIMARY}`}
                  onClick={() => void loadSessions()}
                >
                  Retry
                </button>
              </div>
            )}
            {showEmptyNoSessions && <p className="rounded-lg bg-slate-50 px-3 py-2">No fishing sessions yet</p>}
            {showEmptyCategory && <p className="rounded-lg bg-slate-50 px-3 py-2">No fishing sessions in this fish category</p>}
          </div>

          {showSessions && (
            <div className="mt-4 space-y-4">
              {visibleSessions.map((session) => (
                <article
                  key={session.id}
                  data-testid={`fishing-session-${session.id}`}
                  className="aj-lift rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold text-slate-900">{session.waterBodyName}</h3>
                      <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2">
                        <p className="whitespace-nowrap text-sm text-slate-700">
                          <span className="font-medium text-slate-600">Your name: </span>
                          {session.anglerName}
                          <span className="mx-2 text-slate-400">|</span>
                          <span className="font-medium text-slate-600">Date: </span>
                          {formatSessionDate(session.date)}
                          <span className="mx-2 text-slate-400">|</span>
                          <span className="font-medium text-slate-600">Water body type: </span>
                          {formatWaterBodyType(session.waterBodyType)}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className={BUTTON_SECONDARY_SMALL}
                        onClick={() => handleEdit(session)}
                        disabled={isSubmitting}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={BUTTON_DANGER}
                        onClick={() => void handleDelete(session)}
                        disabled={isSubmitting}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                    <table className="min-w-full border-collapse text-left text-sm">
                      <thead className="bg-slate-50 text-slate-700">
                        <tr className="border-b border-slate-200">
                          <th className="px-3 py-2.5 font-semibold">Fish category</th>
                          <th className="px-3 py-2.5 font-semibold">Fish species</th>
                          <th className="px-3 py-2.5 font-semibold">Fish count</th>
                          <th className="px-3 py-2.5 font-semibold">Total weight</th>
                        </tr>
                      </thead>
                      <tbody>
                        {session.caughtFish.map((row) => (
                          <tr key={row.id} className="border-b border-slate-100 last:border-b-0">
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                                  row.fishCategory === 'predatory'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {formatFishCategory(row.fishCategory)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-slate-800">{row.fishSpecies}</td>
                            <td className="px-3 py-2.5 text-slate-700">{row.fishCount}</td>
                            <td className="px-3 py-2.5 font-medium text-slate-800">{formatTotalWeightKg(row.totalWeightKg)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
