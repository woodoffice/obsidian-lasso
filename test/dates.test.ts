import assert from 'node:assert/strict';
import test from 'node:test';
import { markBounds, parseDate, resolveDating } from '../src/dates.ts';

const today = parseDate('2026-12-04')!.day;

void test('historical BCE years and astronomical ISO meet at 1 BCE', () => {
  assert.deepEqual(parseDate(-1), parseDate('1 BCE'));
  assert.equal(parseDate(-1)?.day, parseDate('0000-01-01')?.day);
  assert.equal(parseDate(-2)?.day, parseDate('-000001-01-01')?.day);
  assert.equal(parseDate(1)!.day - parseDate(-1)!.day, 366);
  assert.equal(parseDate(1)?.label, '1');
  assert.equal(parseDate(0), undefined);
  assert.equal(parseDate(-100_001), undefined);
});

void test('parses calendar dates and clock precision with optional offsets', () => {
  assert.equal(parseDate('0099-01-01')?.day, parseDate(99)?.day);
  assert.equal(parseDate('2000-02-29')?.label, '2000-02-29');
  assert.equal(parseDate('1923-08-15T15:00:00+02:00')?.day, parseDate('1923-08-15 13:00Z')?.day);
  for (const invalid of ['1900-02-29', '2000-02-30', '2001-13-02', '1923-08-15T24:00', '1923-08-15T12:66', '1923-08-15T12:00+99:00', 'middle ages', 'c. 1840']) {
    assert.equal(parseDate(invalid), undefined, invalid);
  }
});

void test('preserves qualified labels without extracting guessed dates', () => {
  assert.deepEqual(resolveDating({ label: 'c. 1624' }, today), {
    label: 'c. 1624', qualified: true, issue: 'No numeric date for this label',
  });
  const result = resolveDating({ point: 1624, label: 'c. 1624' }, today);
  assert.equal(result.mark?.kind, 'point');
  assert.equal(result.label, 'c. 1624');
  assert.equal(result.qualified, true);
});

void test('valid duration takes precedence over a point', () => {
  const result = resolveDating({ point: 1930, start: 1902, end: 1974 }, today);
  assert.deepEqual(markBounds(result.mark!), [parseDate(1902)!.day, parseDate(1974)!.day]);
  assert.equal(result.label, '1902–1974');
  assert.equal(resolveDating({ start: 1974, end: 1902, point: 1930 }, today).issue, 'End precedes start');
});

void test('missing endpoints and confirmed ongoing status stay distinct', () => {
  const partial = resolveDating({ start: 1956 }, today);
  assert.equal(partial.mark?.kind, 'incomplete');
  assert.equal(resolveDating({ end: 1956 }, today).mark?.kind, 'incomplete');
  const ongoing = resolveDating({ start: 1956, ongoing: true }, today);
  assert.equal(ongoing.mark?.kind, 'range');
  assert.equal(markBounds(ongoing.mark)[1], today);
  assert.equal(resolveDating({ start: 1956, end: 'invalid', ongoing: true }, today).mark?.kind, 'incomplete');
  assert.equal(resolveDating({ start: 2080, ongoing: true }, today).mark?.kind, 'incomplete');
  assert.equal(resolveDating({ start: 1956, end: 1970, ongoing: true }, today).label, '1956–1970');
});
