const DAY_MS = 86_400_000;
const MIN_YEAR = -100_000;
const MAX_YEAR = 100_000;

export interface ChronoDate {
  day: number;
  label: string;
}

export type DateInput = number | string | null | undefined;

export type Mark =
  | { kind: 'point'; date: ChronoDate }
  | { kind: 'range'; start: ChronoDate; end: ChronoDate; ongoing: boolean }
  | { kind: 'incomplete'; date: ChronoDate; missing: 'start' | 'end'; ongoing: boolean };

export interface DateFields {
  point?: DateInput;
  start?: DateInput;
  end?: DateInput;
  label?: string;
  ongoing?: boolean;
}

export interface Dating {
  mark?: Mark;
  label: string;
  qualified: boolean;
  issue?: string;
}

export function yearLabel(astronomicalYear: number): string {
  return astronomicalYear <= 0 ? `${1 - astronomicalYear} BCE` : String(astronomicalYear);
}

function civilDate(year: number, month: number, day: number): number | undefined {
  if (year < MIN_YEAR || year > MAX_YEAR) return;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
    return date.getTime() / DAY_MS;
  }
}

export function yearStart(astronomicalYear: number): number {
  const date = new Date(0);
  return date.setUTCFullYear(astronomicalYear, 0, 1) / DAY_MS;
}

export function dateAt(day: number): Date {
  return new Date(Math.floor(day) * DAY_MS);
}

function historicalYear(input: number): ChronoDate | undefined {
  if (!Number.isInteger(input) || input === 0 || input < MIN_YEAR || input > MAX_YEAR) return;
  const year = input < 0 ? input + 1 : input;
  return { day: yearStart(year), label: yearLabel(year) };
}

// ISO 8601 uses astronomical year numbering. The authored time and offset remain in its label.
export function parseDate(input: DateInput): ChronoDate | undefined {
  if (typeof input === 'number') return historicalYear(input);
  const text = input?.trim();
  if (!text) return;
  if (/^[+-]?\d+$/.test(text)) return historicalYear(Number(text));
  const era = /^(\d+)\s*(BCE|BC|CE|AD)$/i.exec(text);
  if (era) return historicalYear(Number(era[1]) * (/^B/i.test(era[2]) ? -1 : 1));

  const iso = /^(\d{4}|[+-]\d{6})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(text);
  if (!iso) return;
  const [, yearText, month, dayOfMonth, hour = '0', minute = '0', second = '0', fraction = '', zone = 'Z'] = iso;
  const year = Number(yearText);
  const day = civilDate(year, Number(month), Number(dayOfMonth));
  if (day === undefined || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return;

  let offset = 0;
  if (zone.toUpperCase() !== 'Z') {
    const digits = zone.replace(':', '');
    const zoneHour = Number(digits.slice(1, 3));
    const zoneMinute = Number(digits.slice(3));
    if (zoneHour > 23 || zoneMinute > 59) return;
    offset = (zoneHour * 60 + zoneMinute) * (digits[0] === '-' ? -1 : 1);
  }
  const elapsed = Number(hour) / 24 + (Number(minute) - offset) / 1440
    + (Number(second) + Number(`0.${fraction}`)) / 86400;
  const label = year <= 0
    ? `${yearLabel(year)} · ${text.slice(yearText.length + 1)}`
    : text;
  return { day: day + elapsed, label };
}

function hasValue(value: DateInput): boolean {
  return value !== undefined && value !== null && (typeof value !== 'string' || value.trim() !== '');
}

export function resolveDating(fields: DateFields, today: number): Dating {
  const { point, start, end, label = '', ongoing = false } = fields;
  const first = parseDate(start);
  const last = parseDate(end);
  const event = parseDate(point);
  const qualified = /\b(?:c(?:a)?\.|circa\b|approx(?:\.|imately\b)|before\b|after\b|possibly\b|estimated\b|uncertain\b|disputed\b|probably\b|century\b)|\?/.test(label.toLowerCase());

  if (first && last && first.day > last.day) return { label, qualified, issue: 'End precedes start' };

  const invalid = (hasValue(start) && !first) || (hasValue(end) && !last)
    || (!first && !last && hasValue(point) && !event);
  const issue = invalid ? 'Invalid date' : undefined;

  if (first && last) {
    return { mark: { kind: 'range', start: first, end: last, ongoing: false }, label: label || `${first.label}–${last.label}`, qualified, issue };
  }
  if (first && ongoing && !hasValue(end) && first.day <= today) {
    return {
      mark: { kind: 'range', start: first, end: { day: today, label: '' }, ongoing: true },
      label: label || `Since ${first.label}`,
      qualified,
    };
  }
  if (first || last) {
    const date = first || last;
    if (!date) return { label, qualified, issue };
    const missing = first ? 'end' : 'start';
    return { mark: { kind: 'incomplete', date, missing, ongoing }, label: label || date.label, qualified, issue };
  }
  if (event) return { mark: { kind: 'point', date: event }, label: label || event.label, qualified, issue };
  return { label, qualified, issue: issue ?? (label ? 'No numeric date for this label' : 'No date') };
}

export function markBounds(mark: Mark): [number, number] {
  return mark.kind === 'range' ? [mark.start.day, mark.end.day] : [mark.date.day, mark.date.day];
}
