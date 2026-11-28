export type IsoDateValidationResult = 'valid' | 'invalid' | 'future';

export function validateIsoDateString(value: string): IsoDateValidationResult {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'invalid';

  const [yearString, monthString, dayString] = value.split('-');
  const year = Number(yearString);
  const month = Number(monthString);
  const day = Number(dayString);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return 'invalid';
  }

  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (date.getTime() > todayUtc) {
    return 'future';
  }

  return 'valid';
}
