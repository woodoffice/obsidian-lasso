import { dateAt, parseDate, yearLabel, yearStart, type DateInput } from './dates.ts';

export interface Range {
  start: number;
  end: number;
}

export const AXIS_GUTTER = 28;
const MIN_SPAN = 1 / 24;
const MAX_SPAN = 80_000_000;
const MAX_DAY = 80_000_000;
const MONTH_LABEL = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });

export function parseDateRange(first: DateInput, last: DateInput): Range | undefined {
  const start = parseDate(first);
  const end = parseDate(last);
  if (start && end && start.day < end.day) return { start: start.day, end: end.day };
}

export function fitRange(bounds: Range): Range {
  const centre = (bounds.start + bounds.end) / 2;
  const span = bounds.end - bounds.start;
  const padded = Math.min(MAX_SPAN, Math.max(2, span * 1.18));
  return { start: centre - padded / 2, end: centre + padded / 2 };
}

export function zoomRange(range: Range, factor: number, anchor: number): Range {
  const span = range.end - range.start;
  const newSpan = Math.min(MAX_SPAN, Math.max(MIN_SPAN, span * factor));
  const start = range.start + (span - newSpan) * anchor;
  return moveRange({ start, end: start + newSpan }, 0);
}

export function moveRange(range: Range, days: number): Range {
  const span = range.end - range.start;
  const start = Math.max(-MAX_DAY, Math.min(MAX_DAY - span, range.start + days));
  return { start, end: start + span };
}

export function timeScale(range: Range, width: number, left = AXIS_GUTTER) {
  const pixelsPerDay = Math.max(1, width - left - AXIS_GUTTER) / (range.end - range.start);
  return {
    pixelsPerDay,
    x: (day: number) => left + (day - range.start) * pixelsPerDay,
  };
}

interface Tick {
  day: number;
  label: string;
}

function niceStep(raw: number): number {
  const order = 10 ** Math.floor(Math.log10(Math.max(1, raw)));
  return ([1, 2, 5, 10].find(step => step * order >= raw) ?? 10) * order;
}

export function makeTicks(range: Range, width: number): Tick[] {
  const desired = Math.max(2, Math.floor((width - AXIS_GUTTER * 2) / 105));
  const span = range.end - range.start;
  const ticks: Tick[] = [];
  if (span >= 370) {
    const step = niceStep(span / (365.2425 * desired));
    const startYear = dateAt(range.start).getUTCFullYear();
    const endYear = dateAt(range.end).getUTCFullYear();
    const first = Math.ceil((startYear <= 0 ? startYear - 1 : startYear) / step) * step;
    const last = endYear <= 0 ? endYear - 1 : endYear;
    for (let historical = first; historical <= last; historical += step) {
      if (historical === 0) continue;
      const year = historical < 0 ? historical + 1 : historical;
      const day = yearStart(year);
      if (day >= range.start && day <= range.end) ticks.push({ day, label: yearLabel(year) });
    }
  } else if (span > 38) {
    const step = Math.max(1, Math.ceil(span / (30.4 * desired)));
    const date = dateAt(range.start);
    date.setUTCDate(1);
    while (date.getTime() / 86400000 <= range.end) {
      const day = date.getTime() / 86400000;
      if (day >= range.start) ticks.push({ day, label: `${MONTH_LABEL.format(date)} ${yearLabel(date.getUTCFullYear())}` });
      date.setUTCMonth(date.getUTCMonth() + step);
    }
  } else if (span >= 2) {
    const step = niceStep(span / desired);
    for (let day = Math.ceil(range.start / step) * step; day <= range.end; day += step) {
      const date = dateAt(day);
      ticks.push({ day, label: `${date.getUTCDate()} ${MONTH_LABEL.format(date)}` });
    }
  } else {
    const step = niceStep(span * 24 / desired) / 24;
    for (let day = Math.ceil(range.start / step) * step; day <= range.end; day += step) {
      const date = new Date(Math.round(day * 86400000));
      ticks.push({ day, label: date.toISOString().slice(11, 16) });
    }
  }
  return ticks;
}
