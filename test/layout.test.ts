import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDate, yearStart, type Mark } from '../src/dates.ts';
import { approximateAge, histogram, knownDuring, orderDurations, placeLabels } from '../src/exploration.ts';
import { fitRange, makeTicks, moveRange, parseDateRange, timeScale, zoomRange } from '../src/layout.ts';

function point(input: number | string): Mark {
  return { kind: 'point', date: parseDate(input)! };
}

function duration(first: number | string, last: number | string): Mark {
  return { kind: 'range', start: parseDate(first)!, end: parseDate(last)!, ongoing: false };
}

void test('fit area has room for a single point and intervals have a proportional scale', () => {
  assert.deepEqual(fitRange({ start: 10, end: 10 }), { start: 9, end: 11 });
  const { x } = timeScale({ start: 0, end: 40 }, 500, 140);
  assert.equal(x(0), 140);
  assert.equal(x(40), 472);
  assert.equal(x(20) - x(10), 2 * (x(10) - x(5)));
});

void test('zoom preserves the coordinate below the pointer and pan preserves span', () => {
  const source = { start: 0, end: 100 };
  assert.deepEqual(zoomRange(source, 0.5, 0.2), { start: 10, end: 60 });
  assert.deepEqual(moveRange(source, 35), { start: 35, end: 135 });
  const moved = moveRange({ start: 0, end: 80_000_000 }, 100_000_000);
  assert.equal(moved.end - moved.start, 80_000_000);
  assert(Number.isFinite(makeTicks(moved, 900)[0]?.day));
});

void test('ticks use historical labels with no year zero', () => {
  const ticks = makeTicks({ start: parseDate(-2)!.day, end: parseDate(2)!.day }, 850);
  assert.deepEqual(ticks.map(tick => tick.label), ['2 BCE', '1 BCE', '1', '2']);
});

void test('opening ranges require two valid dates in chronological order', () => {
  assert.deepEqual(parseDateRange('1 BCE', '0001-01-01'), { start: yearStart(0), end: yearStart(1) });
  assert.equal(parseDateRange(undefined, 1950), undefined);
  assert.equal(parseDateRange(1950, 1950), undefined);
  assert.equal(parseDateRange(1950, '1900-02-29'), undefined);
  assert.equal(parseDateRange(1950, 1940), undefined);
});

void test('point labels avoid collision and retain the original date anchor at the edges', () => {
  const input = [
    { item: 'A', x: 28, width: 90 },
    { item: 'B', x: 28, width: 85 },
    { item: 'C', x: 110, width: 115 },
    { item: 'D', x: 299, width: 95 },
  ];
  const output = placeLabels(input, 28, 299);
  assert.equal(output.hidden.length, 0);
  assert.equal(output.labels.find(x => x.item === 'A')?.x, 28);
  assert.equal(output.labels.find(x => x.item === 'D')?.x, 299);
  assert.equal(output.labels.find(x => x.item === 'D')?.left, 204);
  assert.notEqual(output.labels[0].lane, output.labels[1].lane);
});

void test('dense timeline and histogram retain 100, 1,000 and 5,000 records', () => {
  for (const count of [100, 1_000, 5_000]) {
    const coincident = Array.from({ length: count }, (_, item) => ({ item, x: 55, width: 125 }));
    const result = placeLabels(coincident, 28, 700);
    assert.equal(result.labels.length, 6);
    assert.equal(new Set([...result.labels.map(label => label.item), ...result.hidden]).size, count);
    const marks = Array.from({ length: count }, () => point(1900));
    const bins = histogram({ start: yearStart(1800), end: yearStart(2000) }, 800, marks);
    assert.equal(bins.filter(bin => bin.count).length, 1);
    assert.equal(bins.reduce((sum, bin) => sum + bin.count, 0), count);
  }
});

void test('a range contributes once at its known start and bin boundaries do not duplicate records', () => {
  const range = { start: yearStart(1900), end: yearStart(1920) };
  const bins = histogram(range, 50, [duration(1905, 1915), point(1910), point(1920), duration(1899, 1905)]);
  assert.equal(bins.reduce((sum, bin) => sum + bin.count, 0), 3);
  assert.equal(bins.find(bin => bin.start === yearStart(1905))?.count, 1);
  assert.equal(bins.find(bin => bin.start === yearStart(1910))?.count, 1);
});

void test('a year includes recorded lifespans intersecting any part of it and excludes unknown ends', () => {
  assert(knownDuring(duration('1900-06-01', '1950-01-01'), 1950));
  assert(knownDuring(duration('1950-12-31', 1960), 1950));
  assert(!knownDuring(duration(1900, '1949-12-31'), 1950));
  assert(!knownDuring({ kind: 'incomplete', date: parseDate(1900)!, missing: 'end', ongoing: false }, 1950));
  assert(!knownDuring(point(1950), 1950));
  assert.equal(approximateAge(parseDate(1899), 1950), 51);
  assert.equal(approximateAge(parseDate(-1), 1), 1);
  assert.equal(approximateAge(parseDate(1951), 1950), undefined);
});

void test('duration sorting respects Base order and puts unknown endpoints last', () => {
  const a = { mark: duration(1900, 1950) };
  const b = { mark: duration(1920, 1940) };
  const c = { mark: { kind: 'incomplete', date: parseDate(1901)!, missing: 'end', ongoing: false } as Mark };
  assert.deepEqual(orderDurations([b, a, c], 'base'), [b, a, c]);
  assert.deepEqual(orderDurations([b, a, c], 'end'), [b, a, c]);
  assert.deepEqual(orderDurations([b, a, c], 'start'), [a, c, b]);
  assert.deepEqual(orderDurations([b, a, c], 'longest'), [a, b, c]);
});
