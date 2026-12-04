import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<div id="wide"></div><div id="narrow"></div><div id="people"></div>', { pretendToBeVisual: true });
const { window } = dom;
window.createEl = tag => window.document.createElement(tag);
const frameTasks = new Map();
let frameId = 0;
window.requestAnimationFrame = callback => (frameTasks.set(++frameId, callback), frameId);
window.cancelAnimationFrame = id => frameTasks.delete(id);
window.ResizeObserver = class { observe() {} disconnect() {} };
window.HTMLCanvasElement.prototype.getContext = () => ({ measureText: text => ({ width: text.length * 6.5 }) });
window.HTMLElement.prototype.setPointerCapture = () => {};
Object.defineProperties(window.HTMLElement.prototype, {
  clientWidth: { get() { return this.closest('#narrow') ? 345 : 900; } },
  clientHeight: { get() { return 455; } },
});
function flush() {
  const callbacks = Array.from(frameTasks.values());
  frameTasks.clear();
  callbacks.forEach(callback => callback());
}

class Value {
  constructor(value) { this.value = value; }
  toString() { return String(this.value); }
  isTruthy() { return Boolean(this.value); }
}
class NumberValue extends Value {}
class StringValue extends Value {}
class DateValue extends Value {}
class BooleanValue extends Value {}
class NullValue extends Value {}
let registration;
let hoverSource;
const opened = [];
const previews = [];
class Plugin {
  registerBasesView(id, options) { registration = { id, ...options }; }
  registerHoverLinkSource(id, options) { hoverSource = { id, ...options }; }
}
class BasesView {
  constructor({ mappings, entries, groups, options = {} }) {
    this.config = {
      name: 'Tempo example',
      getAsPropertyId: name => mappings[name] ?? null,
      get: key => options[key],
      set: (key, value) => (options[key] = value),
    };
    this.data = { data: entries, groupedData: groups ?? [] };
    this.app = {
      workspace: { openLinkText: (...args) => opened.push(args), trigger: (...args) => previews.push(args) },
      vault: {
        getFileByPath: path => path === 'People/portrait.jpg' ? { extension: 'jpg' } : null,
        getResourcePath: () => 'app://local/portrait.jpg',
      },
      metadataCache: { getFirstLinkpathDest: () => null },
    };
  }
}
const obsidian = {
  Plugin, BasesView, NumberValue, StringValue, DateValue, BooleanValue, NullValue,
  Keymap: { isModEvent: evt => evt.metaKey ? 'tab' : false },
  parseLinktext: input => ({ path: input.split('#')[0] }),
};
const mod = { exports: {} };
const bundle = await readFile(new URL('../main.js', import.meta.url), 'utf8');
runInNewContext(bundle, { module: mod, require: name => {
  assert.equal(name, 'obsidian');
  return obsidian;
} });
new mod.exports.default().onload();
assert.equal(registration.id, 'chrono-timeline');
assert.equal(registration.name, 'Tempo');
assert.equal(hoverSource.id, registration.id);
assert.equal(hoverSource.defaultMod, true);
assert.deepEqual(Object.keys(registration.options().find(option => option.key === 'mode').options), ['timeline', 'durations', 'overview']);

const fixtures = JSON.parse(await readFile(new URL('records.json', import.meta.url), 'utf8'));
function entries(items) {
  return items.map(({ name, properties }) => ({
    file: { path: `Records/${name}.md`, basename: name },
    getValue: key => {
      const field = key === 'formula.event' ? properties.published : properties[key];
      if (field == null) return new NullValue(null);
      if (typeof field === 'number') return new NumberValue(field);
      if (typeof field === 'boolean') return new BooleanValue(field);
      return key === 'formula.event' && /^\d{4}-/.test(field) ? new DateValue(field) : new StringValue(field);
    },
  }));
}
const mappings = {
  pointProperty: 'formula.event', startProperty: 'from', endProperty: 'to',
  labelProperty: 'caption', ongoingProperty: 'stillActive', birthProperty: 'born',
  contextProperty: 'context', imageProperty: 'image', earliestProperty: 'earliest', latestProperty: 'latest',
};
const wide = window.document.querySelector('#wide');
const narrow = window.document.querySelector('#narrow');
const people = window.document.querySelector('#people');
const cohort = [
  ['Josef Albers', 1888, 1976], ['Walter Gropius', 1883, 1969], ['Jan Tschichold', 1902, 1974],
  ['Paul Rand', 1914, 1996], ['Hermann Zapf', 1918, 2015], ['Adrian Frutiger', 1928, 2015], ['Wolfgang Weingart', 1941, 2021],
].map(([name, from, to]) => ({ name, properties: { from, to, born: from } }));
cohort[0].properties.image = '[[People/portrait.jpg]]';
cohort[1].properties.image = 'https://example.invalid/blocked.jpg';
cohort[3].properties.earliest = 1913;
cohort[3].properties.latest = 1997;
const cohortEntries = entries([
  ...cohort,
  { name: 'Bauhaus', properties: { from: 1919, to: 1933, context: true } },
  { name: 'Unconfirmed endpoint', properties: { from: 1900, born: 1900 } },
]);
const groups = [
  { key: new StringValue('First group'), hasKey: () => true, entries: cohortEntries },
  { key: new StringValue('Second group'), hasKey: () => true, entries: [cohortEntries[0]] },
];
const views = [
  registration.factory({ mappings, entries: entries(fixtures) }, wide),
  registration.factory({ mappings, entries: entries(fixtures.filter(item => item.properties.kind === 'point')) }, narrow),
  registration.factory({ mappings, entries: cohortEntries, groups, options: { mode: 'durations', initialYear: '1950', thumbnails: 'small' } }, people),
];
for (const view of views) view.onDataUpdated();
flush();

assert.equal(wide.querySelector('.chrono-count').textContent, '14 dated records');
assert.equal(narrow.querySelector('.chrono-count').textContent, '7 dated records');
assert.equal(wide.querySelector('.chrono-disclosure:last-child summary').textContent, 'Date issues · 3');
assert(wide.querySelector('.chrono-point.is-incomplete.missing-start'));
assert(wide.querySelector('.chrono-point.is-range.is-ongoing'));
assert(wide.querySelector('.chrono-point.is-point.is-qualified'));

assert.match(people.textContent, /7 of 7 lifespans overlap 1950/);
assert.match(people.querySelector('.chrono-year').textContent, /Wolfgang WeingartAge ≈ 9/);
assert(people.querySelector('.chrono-context-band'));
assert(people.querySelector('.chrono-year-line'));
assert(people.querySelector('.chrono-uncertainty'));
assert.equal(people.querySelectorAll('img[src="app://local/portrait.jpg"]').length, 2);
assert.equal(people.querySelectorAll('img[src^="http"]').length, 0);
assert.deepEqual([...people.querySelectorAll('.chrono-group-heading')].map(node => node.textContent), ['First group', 'Second group']);
const toggle = people.querySelector('[aria-label="Show historical context"]');
toggle.click();
flush();
assert(!people.querySelector('.chrono-context-band'));
toggle.click();
flush();
assert(people.querySelector('.chrono-context-band'));
const slider = people.querySelector('[aria-label="Move the year cursor"]');
slider.value = '1905';
slider.dispatchEvent(new window.Event('input', { bubbles: true }));
flush();
assert.match(people.textContent, /3 of 7 lifespans overlap 1905/);
assert(!people.querySelector('.chrono-year').textContent.includes('Unconfirmed endpoint'));

function ticks(root) { return [...root.querySelectorAll('.chrono-tick')].map(e => `${e.textContent}@${e.style.left}`).join(','); }
const initial = ticks(wide);
const other = ticks(narrow);
wide.querySelector('[aria-label="Zoom in"]').click();
flush();
assert.notEqual(ticks(wide), initial);
assert.equal(ticks(narrow), other);
const afterZoom = ticks(wide);
wide.querySelector('.chrono-viewport').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
flush();
assert.notEqual(ticks(wide), afterZoom);
const afterKey = ticks(wide);
wide.querySelector('.chrono-viewport').dispatchEvent(new window.WheelEvent('wheel', { deltaX: 140, bubbles: true, cancelable: true }));
flush();
assert.notEqual(ticks(wide), afterKey);
const afterPan = ticks(wide);

views[0].data.data = entries(fixtures.filter(item => item.properties.published !== -300));
views[0].onDataUpdated();
flush();
assert.equal(ticks(wide), afterPan);
assert.equal(wide.querySelector('.chrono-count').textContent, '13 dated records');

wide.querySelector('[aria-label="Fit all dated records"]').click();
flush();
const link = wide.querySelector('.chrono-caption');
assert(link);
const hoverEvent = new window.MouseEvent('mouseover', { bubbles: true, metaKey: true });
link.dispatchEvent(hoverEvent);
assert.equal(previews.length, 1);
const [hoverType, hoverOptions] = previews[0];
assert.equal(hoverType, 'hover-link');
assert.equal(hoverOptions.event, hoverEvent);
assert.equal(hoverOptions.source, registration.id);
assert.equal(hoverOptions.linktext, link.dataset.chronoPath);
assert.equal(hoverOptions.targetEl, link);
assert.equal(hoverOptions.hoverParent, views[0]);
assert.equal(opened.length, 0);
link.querySelector('.chrono-title').dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true, relatedTarget: link }));
assert.equal(previews.length, 1);
link.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
assert.deepEqual(opened.at(-1), [link.dataset.chronoPath, '', 'tab']);
const disclosure = wide.querySelector('.chrono-disclosure:last-child');
disclosure.open = true;
disclosure.dispatchEvent(new window.Event('toggle'));
assert.match(disclosure.textContent, /Unresolved dates/);
assert.match(disclosure.textContent, /Mid-twentieth century/);

const opening = narrow.querySelector('.chrono-range summary');
views[1].config.set('openingStart', '1900');
views[1].config.set('openingEnd', '2000');
views[1].onDataUpdated();
flush();
assert.equal(opening.textContent, '1900–2000');
assert.equal(narrow.querySelector('.chrono-range-menu .chrono-secondary').hidden, true);
narrow.querySelector('[aria-label="Zoom in"]').click();
flush();
const zoomed = opening.textContent;
assert.notEqual(zoomed, '1900–2000');
views[1].onDataUpdated();
flush();
assert.equal(opening.textContent, zoomed);
narrow.querySelector('[aria-label="Return to opening range"]').click();
flush();
assert.equal(opening.textContent, '1900–2000');
views[1].config.set('openingEnd', '1800');
views[1].onDataUpdated();
flush();
assert.equal(narrow.querySelector('.chrono-range-menu .chrono-secondary').hidden, false);
assert.equal(narrow.querySelector('[aria-label="Return to opening range"]').hidden, true);

assert.equal(views[2].config.get('mode'), 'durations');
people.querySelector('.chrono-modes [aria-label="Overview"]').click();
flush();
assert.match(people.querySelector('.chrono-count').textContent, /^8 dated/);
assert(people.querySelector('.chrono-bin'));
assert.equal(people.querySelector('.chrono-year').hidden, true);
people.querySelector('.chrono-bin').click();
flush();
assert.equal(people.querySelector('.chrono').dataset.mode, 'timeline');
assert.equal(views[2].config.get('mode'), 'durations');
views[2].onDataUpdated();
flush();
assert.equal(people.querySelector('.chrono').dataset.mode, 'timeline');
assert.equal(people.querySelector('.chrono-overview').hidden, true);

const benchmark = [];
for (const count of [100, 1000, 5000]) {
  const dense = Array.from({ length: count }, (_, i) => ({ name: `Dense ${i}`, properties: { published: 1950 } }));
  views[0].data.data = entries(dense);
  const started = performance.now();
  views[0].onDataUpdated();
  const afterData = performance.now();
  wide.querySelector('[aria-label="Fit all dated records"]').click();
  flush();
  const rendered = wide.querySelectorAll('.chrono-mark').length;
  assert.equal(rendered, 12);
  assert.match(wide.textContent, new RegExp(`More at this zoom · ${(count - 6).toLocaleString('en-GB')}`));
  benchmark.push({ records: count, layoutAndMockDOMms: Math.round(performance.now() - started), dataMs: Math.round(afterData - started), rendered });
}
for (const view of views) view.onunload();
assert.equal(window.document.querySelectorAll('.chrono').length, 0);
assert.equal(frameTasks.size, 0);
dom.window.close();
console.log('Compiled plugin passed simulated Bases registration and all three interfaces, including 1950 and density drill-down.');
console.table(benchmark);
