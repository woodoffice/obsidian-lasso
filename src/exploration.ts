import { dateAt, markBounds, yearLabel, yearStart, type ChronoDate, type Mark } from './dates.ts';
import type { Range } from './layout.ts';

export const MODES = {
  timeline: 'Timeline',
  durations: 'Lifespans & durations',
  overview: 'Overview',
} as const;

export type Mode = keyof typeof MODES;
export type DurationOrder = 'base' | 'start' | 'end' | 'longest';

export function modeOf(value: unknown): Mode {
  return value === 'durations' || value === 'overview' ? value : 'timeline';
}

export function knownDuring(mark: Mark, year: number): boolean {
  if (mark.kind !== 'range') return false;
  return mark.start.day < yearStart(year + 1) && mark.end.day >= yearStart(year);
}

export function approximateAge(birth: ChronoDate | undefined, year: number): number | undefined {
  if (!birth) return;
  const age = year - dateAt(birth.day).getUTCFullYear();
  if (age >= 0) return age;
}

export function orderDurations<T extends { mark: Mark }>(items: readonly T[], order: DurationOrder): T[] {
  const values = [...items];
  if (order === 'base') return values;
  return values.sort((a, b) => {
    const [aStart, aEnd] = markBounds(a.mark);
    const [bStart, bEnd] = markBounds(b.mark);
    if (order === 'start') {
      return Number(a.mark.kind === 'incomplete' && a.mark.missing === 'start')
        - Number(b.mark.kind === 'incomplete' && b.mark.missing === 'start') || aStart - bStart;
    }
    if (order === 'end') {
      return Number(a.mark.kind === 'incomplete' && a.mark.missing === 'end')
        - Number(b.mark.kind === 'incomplete' && b.mark.missing === 'end') || aEnd - bEnd;
    }
    return Number(b.mark.kind === 'range') - Number(a.mark.kind === 'range')
      || (bEnd - bStart) - (aEnd - aStart);
  });
}

export interface Bin extends Range {
  count: number;
}

export function histogram(range: Range, width: number, marks: Iterable<Mark>): Bin[] {
  const desired = Math.max(4, Math.min(48, Math.floor(width / 30)));
  const span = range.end - range.start;
  const bins: Bin[] = [];

  if (span >= 370) {
    const ideal = span / (365.2425 * desired);
    const order = Math.pow(10, Math.floor(Math.log10(Math.max(1, ideal))));
    const step = ([1, 2, 5, 10].find(n => n * order >= ideal) ?? 10) * order;
    const first = Math.floor(dateAt(range.start).getUTCFullYear() / step) * step;
    for (let year = first; yearStart(year) < range.end; year += step) {
      bins.push({ start: Math.max(range.start, yearStart(year)), end: Math.min(range.end, yearStart(year + step)), count: 0 });
    }
  } else {
    const ideal = span / desired;
    const step = [1 / 1440, 1 / 288, 1 / 48, 1 / 24, 1 / 6, 0.5, 1, 2, 5, 7, 14, 30, 60, 90].find(n => n >= ideal) ?? 120;
    const first = Math.floor(range.start / step);
    for (let index = first; index * step < range.end; index++) {
      bins.push({ start: Math.max(range.start, index * step), end: Math.min(range.end, (index + 1) * step), count: 0 });
    }
  }

  for (const mark of marks) {
    const [day] = markBounds(mark);
    if (day < range.start || day > range.end) continue;
    let left = 0;
    let right = bins.length - 1;
    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      if (day < bins[mid].end) right = mid;
      else left = mid + 1;
    }
    if (bins[left]) bins[left].count++;
  }
  return bins;
}

const DAY_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export function intervalLabel(range: Range, includeEnd = false): string {
  const first = dateAt(range.start);
  const last = dateAt(Math.max(range.start, includeEnd ? range.end : range.end - 0.0000001));
  const firstYear = yearLabel(first.getUTCFullYear());
  const lastYear = yearLabel(last.getUTCFullYear());
  if (firstYear !== lastYear) return `${firstYear}–${lastYear}`;
  if (range.end - range.start < 1 && first.getTime() === last.getTime()) {
    const format = (day: number) => TIME_FORMAT.format(new Date(Math.round(day * 86_400_000)));
    return `${DAY_FORMAT.format(first)}, ${format(range.start)}–${format(range.end)}`;
  }
  if (range.end - range.start >= 180) return firstYear;
  if (first.getTime() === last.getTime()) return `${DAY_FORMAT.format(first)} ${firstYear}`;
  return `${DAY_FORMAT.format(first)}–${DAY_FORMAT.format(last)} ${lastYear}`;
}

export interface PointLabel<T> {
  item: T;
  x: number;
  left: number;
  lane: number;
}

export function placeLabels<T>(anchors: ReadonlyArray<{ item: T; x: number; width: number }>, left: number, right: number) {
  const labels: PointLabel<T>[] = [];
  const hidden: T[] = [];
  const laneEnds = Array<number>(6).fill(-Infinity);
  const candidates = anchors.map(anchor => ({
    ...anchor,
    left: Math.max(left, Math.min(anchor.x - anchor.width / 2, right - anchor.width)),
  })).sort((a, b) => a.left - b.left);
  for (const [index, anchor] of candidates.entries()) {
    const order = index % 2 ? [1, 0, 3, 2, 5, 4] : [0, 1, 2, 3, 4, 5];
    const lane = order.find(slot => laneEnds[slot] <= anchor.left);
    if (lane === undefined) hidden.push(anchor.item);
    else {
      laneEnds[lane] = anchor.left + anchor.width + 10;
      labels.push({ item: anchor.item, x: anchor.x, left: anchor.left, lane });
    }
  }
  return { labels, hidden };
}
