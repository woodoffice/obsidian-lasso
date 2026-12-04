"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => TempoPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/dates.ts
var DAY_MS = 864e5;
var MIN_YEAR = -1e5;
var MAX_YEAR = 1e5;
function yearLabel(astronomicalYear) {
  return astronomicalYear <= 0 ? `${1 - astronomicalYear} BCE` : String(astronomicalYear);
}
function civilDate(year, month, day) {
  if (year < MIN_YEAR || year > MAX_YEAR) return;
  const date = /* @__PURE__ */ new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
    return date.getTime() / DAY_MS;
  }
}
function yearStart(astronomicalYear) {
  const date = /* @__PURE__ */ new Date(0);
  return date.setUTCFullYear(astronomicalYear, 0, 1) / DAY_MS;
}
function dateAt(day) {
  return new Date(Math.floor(day) * DAY_MS);
}
function historicalYear(input) {
  if (!Number.isInteger(input) || input === 0 || input < MIN_YEAR || input > MAX_YEAR) return;
  const year = input < 0 ? input + 1 : input;
  return { day: yearStart(year), label: yearLabel(year) };
}
function parseDate(input) {
  if (typeof input === "number") return historicalYear(input);
  const text = input?.trim();
  if (!text) return;
  if (/^[+-]?\d+$/.test(text)) return historicalYear(Number(text));
  const era = /^(\d+)\s*(BCE|BC|CE|AD)$/i.exec(text);
  if (era) return historicalYear(Number(era[1]) * (/^B/i.test(era[2]) ? -1 : 1));
  const iso = /^(\d{4}|[+-]\d{6})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(text);
  if (!iso) return;
  const [, yearText, month, dayOfMonth, hour = "0", minute = "0", second = "0", fraction = "", zone = "Z"] = iso;
  const year = Number(yearText);
  const day = civilDate(year, Number(month), Number(dayOfMonth));
  if (day === void 0 || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return;
  let offset = 0;
  if (zone.toUpperCase() !== "Z") {
    const digits = zone.replace(":", "");
    const zoneHour = Number(digits.slice(1, 3));
    const zoneMinute = Number(digits.slice(3));
    if (zoneHour > 23 || zoneMinute > 59) return;
    offset = (zoneHour * 60 + zoneMinute) * (digits[0] === "-" ? -1 : 1);
  }
  const elapsed = Number(hour) / 24 + (Number(minute) - offset) / 1440 + (Number(second) + Number(`0.${fraction}`)) / 86400;
  const label = year <= 0 ? `${yearLabel(year)} \xB7 ${text.slice(yearText.length + 1)}` : text;
  return { day: day + elapsed, label };
}
function hasValue(value2) {
  return value2 !== void 0 && value2 !== null && (typeof value2 !== "string" || value2.trim() !== "");
}
function resolveDating(fields, today) {
  const { point, start, end, label = "", ongoing = false } = fields;
  const first = parseDate(start);
  const last = parseDate(end);
  const event = parseDate(point);
  const qualified = /\b(?:c(?:a)?\.|circa\b|approx(?:\.|imately\b)|before\b|after\b|possibly\b|estimated\b|uncertain\b|disputed\b|probably\b|century\b)|\?/.test(label.toLowerCase());
  if (first && last && first.day > last.day) return { label, qualified, issue: "End precedes start" };
  const invalid = hasValue(start) && !first || hasValue(end) && !last || !first && !last && hasValue(point) && !event;
  const issue = invalid ? "Invalid date" : void 0;
  if (first && last) {
    return { mark: { kind: "range", start: first, end: last, ongoing: false }, label: label || `${first.label}\u2013${last.label}`, qualified, issue };
  }
  if (first && ongoing && !hasValue(end) && first.day <= today) {
    return {
      mark: { kind: "range", start: first, end: { day: today, label: "" }, ongoing: true },
      label: label || `Since ${first.label}`,
      qualified
    };
  }
  if (first || last) {
    const date = first || last;
    if (!date) return { label, qualified, issue };
    const missing = first ? "end" : "start";
    return { mark: { kind: "incomplete", date, missing, ongoing }, label: label || date.label, qualified, issue };
  }
  if (event) return { mark: { kind: "point", date: event }, label: label || event.label, qualified, issue };
  return { label, qualified, issue: issue ?? (label ? "No numeric date for this label" : "No date") };
}
function markBounds(mark) {
  return mark.kind === "range" ? [mark.start.day, mark.end.day] : [mark.date.day, mark.date.day];
}

// src/exploration.ts
var MODES = {
  timeline: "Timeline",
  durations: "Lifespans & durations",
  overview: "Overview"
};
function modeOf(value2) {
  return value2 === "durations" || value2 === "overview" ? value2 : "timeline";
}
function knownDuring(mark, year) {
  if (mark.kind !== "range") return false;
  return mark.start.day < yearStart(year + 1) && mark.end.day >= yearStart(year);
}
function approximateAge(birth, year) {
  if (!birth) return;
  const age = year - dateAt(birth.day).getUTCFullYear();
  if (age >= 0) return age;
}
function orderDurations(items, order) {
  const values = [...items];
  if (order === "base") return values;
  return values.sort((a, b) => {
    const [aStart, aEnd] = markBounds(a.mark);
    const [bStart, bEnd] = markBounds(b.mark);
    if (order === "start") {
      return Number(a.mark.kind === "incomplete" && a.mark.missing === "start") - Number(b.mark.kind === "incomplete" && b.mark.missing === "start") || aStart - bStart;
    }
    if (order === "end") {
      return Number(a.mark.kind === "incomplete" && a.mark.missing === "end") - Number(b.mark.kind === "incomplete" && b.mark.missing === "end") || aEnd - bEnd;
    }
    return Number(b.mark.kind === "range") - Number(a.mark.kind === "range") || bEnd - bStart - (aEnd - aStart);
  });
}
function histogram(range, width, marks) {
  const desired = Math.max(4, Math.min(48, Math.floor(width / 30)));
  const span = range.end - range.start;
  const bins = [];
  if (span >= 370) {
    const ideal = span / (365.2425 * desired);
    const order = Math.pow(10, Math.floor(Math.log10(Math.max(1, ideal))));
    const step = ([1, 2, 5, 10].find((n) => n * order >= ideal) ?? 10) * order;
    const first = Math.floor(dateAt(range.start).getUTCFullYear() / step) * step;
    for (let year = first; yearStart(year) < range.end; year += step) {
      bins.push({ start: Math.max(range.start, yearStart(year)), end: Math.min(range.end, yearStart(year + step)), count: 0 });
    }
  } else {
    const ideal = span / desired;
    const step = [1 / 1440, 1 / 288, 1 / 48, 1 / 24, 1 / 6, 0.5, 1, 2, 5, 7, 14, 30, 60, 90].find((n) => n >= ideal) ?? 120;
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
var DAY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
var TIME_FORMAT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
function intervalLabel(range, includeEnd = false) {
  const first = dateAt(range.start);
  const last = dateAt(Math.max(range.start, includeEnd ? range.end : range.end - 1e-7));
  const firstYear = yearLabel(first.getUTCFullYear());
  const lastYear = yearLabel(last.getUTCFullYear());
  if (firstYear !== lastYear) return `${firstYear}\u2013${lastYear}`;
  if (range.end - range.start < 1 && first.getTime() === last.getTime()) {
    const format = (day) => TIME_FORMAT.format(new Date(Math.round(day * 864e5)));
    return `${DAY_FORMAT.format(first)}, ${format(range.start)}\u2013${format(range.end)}`;
  }
  if (range.end - range.start >= 180) return firstYear;
  if (first.getTime() === last.getTime()) return `${DAY_FORMAT.format(first)} ${firstYear}`;
  return `${DAY_FORMAT.format(first)}\u2013${DAY_FORMAT.format(last)} ${lastYear}`;
}
function placeLabels(anchors, left, right) {
  const labels = [];
  const hidden = [];
  const laneEnds = Array(6).fill(-Infinity);
  const candidates = anchors.map((anchor) => ({
    ...anchor,
    left: Math.max(left, Math.min(anchor.x - anchor.width / 2, right - anchor.width))
  })).sort((a, b) => a.left - b.left);
  for (const [index, anchor] of candidates.entries()) {
    const order = index % 2 ? [1, 0, 3, 2, 5, 4] : [0, 1, 2, 3, 4, 5];
    const lane = order.find((slot) => laneEnds[slot] <= anchor.left);
    if (lane === void 0) hidden.push(anchor.item);
    else {
      laneEnds[lane] = anchor.left + anchor.width + 10;
      labels.push({ item: anchor.item, x: anchor.x, left: anchor.left, lane });
    }
  }
  return { labels, hidden };
}

// src/layout.ts
var AXIS_GUTTER = 28;
var MIN_SPAN = 1 / 24;
var MAX_SPAN = 8e7;
var MAX_DAY = 8e7;
var MONTH_LABEL = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
function parseDateRange(first, last) {
  const start = parseDate(first);
  const end = parseDate(last);
  if (start && end && start.day < end.day) return { start: start.day, end: end.day };
}
function fitRange(bounds) {
  const centre = (bounds.start + bounds.end) / 2;
  const span = bounds.end - bounds.start;
  const padded = Math.min(MAX_SPAN, Math.max(2, span * 1.18));
  return { start: centre - padded / 2, end: centre + padded / 2 };
}
function zoomRange(range, factor, anchor) {
  const span = range.end - range.start;
  const newSpan = Math.min(MAX_SPAN, Math.max(MIN_SPAN, span * factor));
  const start = range.start + (span - newSpan) * anchor;
  return moveRange({ start, end: start + newSpan }, 0);
}
function moveRange(range, days) {
  const span = range.end - range.start;
  const start = Math.max(-MAX_DAY, Math.min(MAX_DAY - span, range.start + days));
  return { start, end: start + span };
}
function timeScale(range, width, left = AXIS_GUTTER) {
  const pixelsPerDay = Math.max(1, width - left - AXIS_GUTTER) / (range.end - range.start);
  return {
    pixelsPerDay,
    x: (day) => left + (day - range.start) * pixelsPerDay
  };
}
function niceStep(raw) {
  const order = 10 ** Math.floor(Math.log10(Math.max(1, raw)));
  return ([1, 2, 5, 10].find((step) => step * order >= raw) ?? 10) * order;
}
function makeTicks(range, width) {
  const desired = Math.max(2, Math.floor((width - AXIS_GUTTER * 2) / 105));
  const span = range.end - range.start;
  const ticks = [];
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
    while (date.getTime() / 864e5 <= range.end) {
      const day = date.getTime() / 864e5;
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
      const date = new Date(Math.round(day * 864e5));
      ticks.push({ day, label: date.toISOString().slice(11, 16) });
    }
  }
  return ticks;
}

// src/timeline.ts
var PAGE = 30;
var OVERVIEW_HEIGHT = 184;
var Timeline = class {
  constructor(parent, openNote, previewNote) {
    this.openNote = openNote;
    this.previewNote = previewNote;
    this.window = parent.ownerDocument.defaultView;
    this.events = new this.window.AbortController();
    this.root = this.element(parent, "section", "chrono");
    this.root.setAttribute("aria-label", "Tempo");
    const header = this.element(this.root, "header", "chrono-header");
    const heading = this.element(header, "div", "chrono-heading");
    this.viewName = this.element(heading, "span", "chrono-name");
    this.count = this.element(heading, "span", "chrono-count");
    const tabs = this.element(header, "div", "chrono-modes");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Ways to view time");
    for (const [mode, label] of Object.entries(MODES)) {
      const button = this.button(tabs, label, label, () => this.setMode(mode));
      this.modes.set(mode, button);
    }
    const toolbar = this.element(this.root, "div", "chrono-toolbar");
    const rangeMenu = this.element(toolbar, "details", "chrono-range");
    this.rangeSummary = this.element(rangeMenu, "summary", "", "Time range");
    const rangeActions = this.element(rangeMenu, "div", "chrono-range-menu");
    const presets = this.element(rangeActions, "div", "chrono-presets");
    this.openingRangeButton = this.button(presets, "Opening range", "Return to opening range", () => {
      if (!this.settings.openingRange) return;
      this.setRange(this.settings.openingRange);
      rangeMenu.open = false;
      this.rangeSummary.focus();
    });
    this.openingRangeError = this.element(
      rangeActions,
      "div",
      "chrono-secondary",
      "Check the opening dates in the view settings. The end must follow the start."
    );
    this.button(presets, "19th century", "19th century", () => {
      this.setRange({ start: yearStart(1800), end: yearStart(1900) });
      rangeMenu.open = false;
    });
    this.button(presets, "20th century", "20th century", () => {
      this.setRange({ start: yearStart(1900), end: yearStart(2e3) });
      rangeMenu.open = false;
    });
    const dates = this.element(rangeActions, "form", "chrono-range-form");
    const from = this.input(dates, "Start year or date", "From");
    const to = this.input(dates, "End year or date", "To");
    this.listen(from, "input", () => to.setCustomValidity(""));
    this.element(dates, "button", "", "Apply").type = "submit";
    this.listen(dates, "submit", (event) => {
      event.preventDefault();
      const range = parseDateRange(from.value, to.value);
      if (!range) {
        to.setCustomValidity("Enter two valid dates, with the end after the start.");
        to.reportValidity();
        return;
      }
      this.setRange(range);
      rangeMenu.open = false;
      this.rangeSummary.focus();
    });
    const actions = this.element(toolbar, "div", "chrono-actions");
    const zoomOut = this.button(actions, "\u2212", "Zoom out", () => this.zoom(1.6));
    const zoomIn = this.button(actions, "+", "Zoom in", () => this.zoom(1 / 1.6));
    const fit = this.button(actions, "Fit", "Fit all dated records", () => this.fit());
    this.controls = [zoomOut, zoomIn, fit];
    this.contextToggle = this.button(actions, "Context", "Show historical context", () => {
      this.contextVisible = !this.contextVisible;
      this.rebuildRows();
      this.schedule();
    });
    const jumpForm = this.element(actions, "form", "chrono-jump");
    const jump = this.input(jumpForm, "Jump to year or date", "Year or date");
    this.controls.push(this.element(jumpForm, "button", "", "Go"));
    this.controls.at(-1).type = "submit";
    this.listen(jumpForm, "submit", (event) => {
      event.preventDefault();
      const date = parseDate(jump.value);
      if (!date) {
        jump.setCustomValidity("Enter a year such as 1950 or 300 BCE, or a date such as 1923-08-15.");
        jump.reportValidity();
        return;
      }
      if (!this.range) return;
      if (this.settings.mode === "durations") this.setYear(dateAt(date.day).getUTCFullYear());
      const centre = (this.range.start + this.range.end) / 2;
      this.setRange(moveRange(this.range, date.day - centre));
      this.viewport.focus({ preventScroll: true });
    });
    this.empty = this.element(this.root, "p", "chrono-empty");
    this.viewport = this.element(this.root, "div", "chrono-viewport");
    this.viewport.tabIndex = 0;
    this.viewport.setAttribute("role", "region");
    this.viewport.setAttribute("aria-label", "Time plot. Arrow keys pan, plus and minus zoom, and home fits all.");
    this.axis = this.element(this.viewport, "div", "chrono-axis");
    this.axis.setAttribute("aria-hidden", "true");
    this.plot = this.element(this.viewport, "div", "chrono-plot");
    this.backdrop = this.element(this.plot, "div", "chrono-backdrop");
    this.backdrop.setAttribute("aria-hidden", "true");
    this.marks = this.element(this.plot, "div", "chrono-marks");
    this.yearLine = this.element(this.plot, "div", "chrono-year-line");
    this.yearLine.hidden = true;
    this.yearLine.setAttribute("aria-hidden", "true");
    this.overview = this.element(this.plot, "div", "chrono-overview");
    this.overview.setAttribute("aria-label", "Dated records by period");
    this.listen(this.overview, "click", (event) => {
      const bin = event.target.closest(".chrono-bin");
      if (!bin) return;
      this.setRange({ start: Number(bin.dataset.start), end: Number(bin.dataset.end) });
      this.setMode("timeline");
      this.viewport.focus({ preventScroll: true });
    });
    this.measure = this.window.createEl("canvas").getContext("2d");
    this.details = this.element(this.root, "section", "chrono-year");
    this.details.setAttribute("aria-label", "Records overlapping a year");
    const yearRow = this.element(this.details, "div", "chrono-year-heading");
    this.yearHeading = this.element(yearRow, "strong");
    this.activeHeading = this.element(yearRow, "span", "chrono-secondary");
    const cursor = this.element(this.details, "form", "chrono-cursor");
    this.yearSlider = this.element(cursor, "input");
    this.yearSlider.type = "range";
    this.yearSlider.step = "1";
    this.yearSlider.setAttribute("aria-label", "Move the year cursor");
    this.listen(this.yearSlider, "input", () => this.setYear(Number(this.yearSlider.value)));
    this.yearInput = this.input(cursor, "Inspect year", "Year");
    this.element(cursor, "button", "", "Go").type = "submit";
    this.listen(cursor, "submit", (event) => {
      event.preventDefault();
      const date = parseDate(this.yearInput.value);
      if (!date) {
        this.yearInput.setCustomValidity("Enter a year such as 1950 or 300 BCE.");
        this.yearInput.reportValidity();
        return;
      }
      const year = dateAt(date.day).getUTCFullYear();
      this.setYear(year);
      if (this.range && (date.day < this.range.start || date.day > this.range.end)) {
        const centre = (this.range.start + this.range.end) / 2;
        this.setRange(moveRange(this.range, date.day - centre));
      }
    });
    this.activeList = this.element(this.details, "ul", "chrono-record-list");
    this.activeMore = this.button(this.details, "Show more", "Show more overlapping records", () => {
      this.activeLimit += PAGE;
      this.activeKey = "";
      this.schedule();
    });
    this.overflow = this.element(this.root, "details", "chrono-disclosure");
    this.overflowCaption = this.element(this.overflow, "summary");
    this.overflowList = this.element(this.overflow, "ul", "chrono-record-list");
    this.overflowMore = this.button(this.overflow, "Show more", "Show more records", () => {
      this.overflowLimit += PAGE;
      this.renderOverflow();
    });
    this.listen(this.overflow, "toggle", () => {
      if (this.overflow.open) this.renderOverflow();
    });
    this.unresolved = this.element(this.root, "details", "chrono-disclosure");
    this.summary = this.element(this.unresolved, "summary");
    this.unresolvedList = this.element(this.unresolved, "ul", "chrono-record-list");
    this.more = this.button(this.unresolved, "Show more", "Show more date issues", () => {
      this.issueLimit += PAGE;
      this.renderIssues();
    });
    this.listen(this.unresolved, "toggle", () => {
      if (this.unresolved.open) this.renderIssues();
    });
    this.listen(this.root, "click", (event) => this.handleLink(event));
    this.listen(this.root, "auxclick", (event) => {
      if (event.button === 1) this.handleLink(event);
    });
    this.listen(this.root, "mouseover", (event) => {
      const mouse = event;
      const link = mouse.target.closest("a[data-chrono-path]");
      const path = link?.dataset.chronoPath;
      if (!link || !path) return;
      if (mouse.relatedTarget instanceof this.window.Node && link.contains(mouse.relatedTarget)) return;
      this.previewNote(path, link, mouse);
    });
    this.listen(this.viewport, "scroll", () => this.schedule());
    this.listen(this.viewport, "keydown", (event) => this.keydown(event));
    this.viewport.addEventListener("wheel", (event) => this.wheel(event), { passive: false, signal: this.events.signal });
    this.listen(this.viewport, "pointerdown", (event) => this.pointerDown(event));
    this.listen(this.viewport, "pointermove", (event) => this.pointerMove(event));
    this.listen(this.viewport, "lostpointercapture", () => {
      this.drag = void 0;
      this.viewport.classList.remove("is-panning");
    });
    this.observer = new this.window.ResizeObserver(() => this.schedule());
    this.observer.observe(this.viewport);
  }
  root;
  viewport;
  axis;
  plot;
  backdrop;
  marks;
  overview;
  yearLine;
  count;
  viewName;
  empty;
  contextToggle;
  rangeSummary;
  openingRangeButton;
  openingRangeError;
  modes = /* @__PURE__ */ new Map();
  details;
  yearHeading;
  yearSlider;
  yearInput;
  activeHeading;
  activeList;
  activeMore;
  unresolved;
  summary;
  unresolvedList;
  more;
  overflow;
  overflowCaption;
  overflowList;
  overflowMore;
  controls = [];
  window;
  events;
  observer;
  frame = 0;
  range;
  bounds;
  width = 0;
  left = AXIS_GUTTER;
  year;
  contextVisible = true;
  configuredMode;
  settings = {
    mode: "timeline",
    name: "",
    compact: false,
    thumbnailSize: 0,
    ageMapped: false,
    dateMapped: false,
    durationOrder: "base"
  };
  items = [];
  context = [];
  groups = [];
  rows = [];
  plotHeight = 0;
  issues = [];
  hidden = [];
  issueLimit = PAGE;
  activeLimit = PAGE;
  overflowLimit = PAGE;
  activeKey = "";
  visible = /* @__PURE__ */ new Map();
  selectedPath;
  drag;
  measure;
  labelFont = "";
  update(groups, settings) {
    const mode = this.configuredMode === settings.mode ? this.settings.mode : settings.mode;
    const changedMode = this.settings.mode !== mode;
    this.configuredMode = settings.mode;
    if (settings.initialYear?.day !== this.settings.initialYear?.day) {
      this.year = settings.initialYear && dateAt(settings.initialYear.day).getUTCFullYear();
    }
    if (settings.openingRange?.start !== this.settings.openingRange?.start || settings.openingRange?.end !== this.settings.openingRange?.end) {
      this.range = settings.openingRange;
    }
    this.settings = { ...settings, mode };
    this.viewName.textContent = settings.name;
    this.root.classList.toggle("is-compact", settings.compact);
    this.items = [];
    this.context = [];
    this.issues = [];
    const primary = /* @__PURE__ */ new Map();
    const context = /* @__PURE__ */ new Map();
    const issues = /* @__PURE__ */ new Map();
    this.groups = groups.map((group) => {
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      for (const record of group.records) {
        const { mark, issue } = record.dating;
        if (issue) issues.set(record.path, record);
        if (!mark || seen.has(record.path)) continue;
        seen.add(record.path);
        const collection = record.context ? context : primary;
        const item = collection.get(record.path) ?? { ...record, mark, labelWidth: 0 };
        collection.set(record.path, item);
        if (!item.context) items.push(item);
      }
      return { title: group.title, items };
    });
    this.items = [...primary.values()];
    this.context = [...context.values()];
    this.issues = [...issues.values()];
    this.measureLabels();
    this.issueLimit = PAGE;
    this.overflowLimit = PAGE;
    this.activeLimit = PAGE;
    this.activeKey = "";
    if (changedMode) this.viewport.scrollTop = 0;
    this.updateMode();
    this.unresolved.hidden = !this.issues.length;
    this.summary.textContent = `Date issues \xB7 ${this.number(this.issues.length)}`;
    if (this.unresolved.open) this.renderIssues();
  }
  destroy() {
    this.events.abort();
    this.observer.disconnect();
    this.window.cancelAnimationFrame(this.frame);
    this.root.remove();
    this.visible.clear();
  }
  element(parent, tag, className = "", text) {
    const element = this.window.createEl(tag);
    if (className) element.className = className;
    if (text !== void 0) element.textContent = text;
    parent.append(element);
    return element;
  }
  listen(element, name, handler) {
    element.addEventListener(name, handler, { signal: this.events.signal });
  }
  button(parent, label, name, action) {
    const button = this.element(parent, "button", "", label);
    button.type = "button";
    button.setAttribute("aria-label", name);
    button.title = name;
    this.listen(button, "click", action);
    return button;
  }
  input(parent, name, placeholder) {
    const input = this.element(parent, "input");
    input.type = "text";
    input.placeholder = placeholder;
    input.setAttribute("aria-label", name);
    this.listen(input, "input", () => input.setCustomValidity(""));
    return input;
  }
  number(value2) {
    return value2.toLocaleString("en-GB");
  }
  noteLink(parent, item, cls) {
    const link = this.element(parent, "a", cls);
    link.href = "#";
    link.dataset.chronoPath = item.path;
    return link;
  }
  handleLink(event) {
    const mouse = event;
    const link = mouse.target.closest("a[data-chrono-path]");
    const path = link?.dataset.chronoPath;
    if (!path) return;
    mouse.preventDefault();
    this.selectedPath = path;
    this.schedule();
    this.openNote(path, mouse);
  }
  label(item) {
    const { mark, dating } = item;
    const status = mark.kind === "incomplete" ? `${mark.missing === "start" ? "Start" : "End"} unknown` : mark.kind === "range" && mark.ongoing ? "Ongoing" : "";
    return [dating.label, status].filter(Boolean).join(" \xB7 ");
  }
  measureLabels() {
    const font = this.window.getComputedStyle(this.root).fontFamily;
    this.labelFont = font;
    if (this.measure) this.measure.font = `500 13px ${font}`;
    for (const item of [...this.items, ...this.context]) {
      const width = this.measure?.measureText(item.title).width ?? item.title.length * 7;
      const date = this.measure?.measureText(this.label(item)).width ?? this.label(item).length * 6;
      item.labelWidth = Math.min(196, Math.ceil(Math.max(width, date)) + 15);
    }
  }
  renderList(list, records, limit, more, detail) {
    list.replaceChildren();
    for (const item of records.slice(0, limit)) {
      const row = this.element(list, "li");
      this.noteLink(row, item, "chrono-record-link").textContent = item.title;
      this.element(row, "span", "chrono-secondary", detail(item));
    }
    const remaining = records.length - limit;
    if (remaining <= 0 && list.ownerDocument.activeElement === more) {
      list.querySelector("li:last-child a")?.focus({ preventScroll: true });
    }
    more.hidden = remaining <= 0;
    more.textContent = `Show ${Math.min(remaining, PAGE)} more`;
  }
  renderIssues() {
    this.renderList(
      this.unresolvedList,
      this.issues,
      this.issueLimit,
      this.more,
      (item) => [item.dating.label, item.dating.issue].filter(Boolean).join(" \xB7 ")
    );
  }
  renderOverflow() {
    this.renderList(this.overflowList, this.hidden, this.overflowLimit, this.overflowMore, (item) => item.dating.label);
  }
  setMode(mode) {
    if (mode === this.settings.mode) return;
    this.settings = { ...this.settings, mode };
    this.viewport.scrollTop = 0;
    this.updateMode();
  }
  updateMode() {
    const mode = this.settings.mode;
    this.root.dataset.mode = mode;
    this.modes.forEach((button, key) => button.setAttribute("aria-pressed", String(mode === key)));
    let start = Infinity;
    let end = -Infinity;
    let count = 0;
    for (const item of this.items) {
      if (mode === "durations" && item.mark.kind === "point") continue;
      const [from, to] = markBounds(item.mark);
      start = Math.min(start, from);
      end = Math.max(end, to);
      count++;
    }
    this.bounds = count ? { start, end } : void 0;
    if (!this.range && this.bounds) this.range = fitRange(this.bounds);
    this.openingRangeButton.hidden = !this.settings.openingRange;
    this.openingRangeError.hidden = !this.settings.invalidOpeningRange;
    this.count.textContent = `${this.number(count)} dated ${count === 1 ? "record" : "records"}`;
    this.empty.hidden = count > 0;
    this.empty.textContent = mode === "durations" && this.items.length ? "Map start or end dates in the view settings to compare durations." : this.settings.dateMapped ? "No plottable dates in this view." : "Choose a point date, start or end in the view settings.";
    this.viewport.hidden = !count;
    this.overflow.hidden = true;
    this.details.hidden = mode !== "durations" || !count;
    this.overview.hidden = mode !== "overview";
    this.yearLine.hidden = mode !== "durations";
    this.contextToggle.hidden = !this.context.length || mode === "overview" || !count;
    this.rangeSummary.parentElement.hidden = !count;
    for (const control of this.controls) control.disabled = !count;
    this.rebuildRows();
    this.schedule();
  }
  rebuildRows() {
    const timeline = this.settings.mode === "timeline";
    const compact = this.settings.compact;
    const timelineHeight = compact ? 248 : 292;
    const durationHeight = Math.max(compact ? 31 : 40, this.settings.thumbnailSize ? this.settings.thumbnailSize + 8 : 0);
    this.rows = [];
    let top = this.contextVisible && this.context.length ? 24 : 0;
    this.groups.forEach((group, index) => {
      const items = timeline ? group.items : group.items.filter((item) => item.mark.kind !== "point");
      if (!items.length) return;
      if (group.title) {
        this.rows.push({ key: `h${index}`, title: group.title, top, height: 24, items: [] });
        top += 24;
      }
      if (timeline) {
        this.rows.push({ key: `t${index}`, top, height: timelineHeight, items });
        top += timelineHeight;
      } else {
        for (const [i, item] of orderDurations(items, this.settings.durationOrder).entries()) {
          this.rows.push({ key: `d${index}-${i}`, top, height: durationHeight, items: [item] });
          top += durationHeight;
        }
      }
    });
    this.plotHeight = this.settings.mode === "overview" ? OVERVIEW_HEIGHT : Math.max(108, top);
  }
  fit() {
    if (!this.bounds) return;
    this.viewport.scrollTop = 0;
    this.setRange(fitRange(this.bounds));
  }
  setRange(range) {
    this.range = range;
    this.schedule();
  }
  setYear(year) {
    if (this.year === year) return;
    this.year = year;
    this.activeLimit = PAGE;
    this.schedule();
  }
  zoom(factor, anchor = 0.5) {
    if (this.range) this.setRange(zoomRange(this.range, factor, anchor));
  }
  keydown(event) {
    const range = this.range;
    if (!range || event.metaKey || event.ctrlKey || event.altKey || event.target !== this.viewport) return;
    const step = (range.end - range.start) * (event.shiftKey ? 0.5 : 0.12);
    switch (event.key) {
      case "ArrowLeft":
        this.setRange(moveRange(range, -step));
        break;
      case "ArrowRight":
        this.setRange(moveRange(range, step));
        break;
      case "=":
      case "+":
        this.zoom(1 / 1.6);
        break;
      case "-":
        this.zoom(1.6);
        break;
      case "Home":
        this.fit();
        break;
      default:
        return;
    }
    event.preventDefault();
  }
  plotWidth() {
    return Math.max(1, this.width - this.left - AXIS_GUTTER);
  }
  wheel(event) {
    if (!this.range) return;
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.width : 1;
    const plotWidth = this.plotWidth();
    if (event.ctrlKey) {
      event.preventDefault();
      const pointer = event.clientX - this.viewport.getBoundingClientRect().left - this.left;
      this.zoom(Math.exp(Math.max(-150, Math.min(150, event.deltaY * multiplier)) * 0.012), Math.min(1, Math.max(0, pointer / plotWidth)));
    } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey) {
      event.preventDefault();
      const pixels = (event.deltaX || event.deltaY) * multiplier;
      this.setRange(moveRange(this.range, pixels * (this.range.end - this.range.start) / plotWidth));
    }
  }
  pointerDown(event) {
    if (event.pointerType === "touch" || event.button !== 0 || !this.range || event.target.closest("a, button")) return;
    this.drag = { pointer: event.pointerId, startX: event.clientX, range: this.range };
    this.viewport.setPointerCapture(event.pointerId);
    this.viewport.classList.add("is-panning");
    event.preventDefault();
    this.viewport.focus({ preventScroll: true });
  }
  pointerMove(event) {
    const drag = this.drag;
    if (drag?.pointer !== event.pointerId || !event.buttons) return;
    const span = drag.range.end - drag.range.start;
    const pixels = drag.startX - event.clientX;
    this.setRange(moveRange(drag.range, pixels * span / this.plotWidth()));
  }
  schedule() {
    if (this.frame) return;
    this.frame = this.window.requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }
  box(parent, cls, x, y, width, height) {
    const shape = this.element(parent, "span", cls);
    shape.style.left = `${x}px`;
    shape.style.top = `${y}px`;
    if (width !== void 0) shape.style.width = `${width}px`;
    if (height !== void 0) shape.style.height = `${height}px`;
    return shape;
  }
  render() {
    const range = this.range;
    const width = this.viewport.clientWidth;
    if (!range || !this.bounds || width === 0) return;
    const mode = this.settings.mode;
    this.width = width;
    this.contextToggle.setAttribute("aria-pressed", String(this.contextVisible));
    this.rangeSummary.textContent = intervalLabel(range, true);
    this.left = mode === "durations" ? Math.min(192, Math.max(108, Math.round(width * 0.34))) : AXIS_GUTTER;
    const right = width - AXIS_GUTTER;
    const { x } = timeScale(range, width, this.left);
    const clampX = (value2) => Math.min(right, Math.max(this.left, value2));
    const clipVisible = (from, to) => to >= this.left && from <= right;
    if (this.labelFont !== this.window.getComputedStyle(this.root).fontFamily) this.measureLabels();
    this.plot.style.height = `${this.plotHeight}px`;
    this.axis.replaceChildren();
    this.backdrop.replaceChildren();
    const axisWidth = this.plotWidth() + AXIS_GUTTER * 2;
    for (const tick of makeTicks(range, axisWidth)) {
      const tickX = x(tick.day);
      this.box(this.axis, "chrono-tick", tickX, 9).textContent = tick.label;
      this.box(this.backdrop, "chrono-grid-line", tickX, 0, 1, this.plotHeight);
    }
    if (mode === "overview") {
      this.syncLinks([]);
      this.renderHistogram(range, x, this.left, right);
      return;
    }
    const placements = [];
    const hidden = /* @__PURE__ */ new Map();
    if (this.contextVisible && this.context.length) {
      const contextual = this.context.filter((item) => {
        const [start, end] = markBounds(item.mark);
        return clipVisible(x(start), x(end));
      });
      const limit = 60;
      for (const item of contextual.slice(0, limit)) {
        const [start, end] = markBounds(item.mark);
        const from = clampX(x(start));
        const to = clampX(x(end));
        const isRange = item.mark.kind === "range";
        this.box(this.backdrop, isRange ? "chrono-context-band" : "chrono-context-line", from, 0, Math.max(2, to - from), this.plotHeight);
      }
      const tags = placeLabels(contextual.slice(0, limit).map((item) => {
        const [start, end] = markBounds(item.mark);
        return { item, x: (clampX(x(start)) + clampX(x(end))) / 2, width: Math.min(item.labelWidth || 120, 132) };
      }), this.left, right);
      for (const tag of tags.labels.filter((value2) => value2.lane === 0)) {
        placements.push({ key: `context:${tag.item.path}`, item: tag.item, type: "context", x: tag.left, y: 3, width: Math.min(tag.item.labelWidth, 132) });
      }
      for (const item of contextual) {
        if (!placements.some((p) => p.item === item)) hidden.set(item.path, item);
      }
    }
    const durationMode = mode === "durations";
    const visibleStart = Math.max(0, this.viewport.scrollTop - 48);
    const visibleEnd = this.viewport.scrollTop + this.viewport.clientHeight + 48;
    const firstYear = dateAt(range.start).getUTCFullYear();
    const lastYear = dateAt(range.end).getUTCFullYear();
    if (durationMode && this.year === void 0) this.year = dateAt((range.start + range.end) / 2).getUTCFullYear();
    for (const row of this.rows) {
      if (row.top + row.height < visibleStart || row.top > visibleEnd) continue;
      if (row.title) {
        this.box(this.backdrop, "chrono-group-heading", 10, row.top + 4, width - 20).textContent = row.title;
        continue;
      }
      if (durationMode) {
        const item = row.items[0];
        const [start, end] = markBounds(item.mark);
        placements.push({
          key: row.key + ":" + item.path,
          item,
          type: "duration",
          x: 8,
          y: row.top,
          width: this.left - 13,
          height: row.height,
          active: knownDuring(item.mark, this.year)
        });
        if (clipVisible(x(start), x(end))) {
          const from = clampX(x(start));
          const to = clampX(x(end));
          placements.push({
            key: row.key + ":bar:" + item.path,
            item,
            type: "point",
            x: from,
            y: row.top + row.height / 2,
            width: Math.max(1, to - from),
            active: knownDuring(item.mark, this.year)
          });
          this.drawUncertainty(item, x, clampX, row.top + row.height / 2);
        }
        continue;
      }
      const baseline = row.top + row.height / 2;
      this.box(this.backdrop, "chrono-baseline", this.left, baseline, right - this.left);
      const anchors = [];
      for (const item of row.items) {
        const [start, end] = markBounds(item.mark);
        if (!clipVisible(x(start), x(end))) continue;
        const startX = clampX(x(start));
        const endX = clampX(x(end));
        anchors.push({ item, x: (startX + endX) / 2, width: Math.min(item.labelWidth, this.plotWidth() / 2) });
        this.drawUncertainty(item, x, clampX, baseline);
      }
      const packed = placeLabels(anchors, this.left, right);
      const admitted = new Set(packed.labels.map((label) => label.item));
      const occupied = /* @__PURE__ */ new Set();
      for (const anchor of anchors) {
        const item = anchor.item;
        const [start, end] = markBounds(item.mark);
        const from = clampX(x(start));
        const to = clampX(x(end));
        if (admitted.has(item)) {
          placements.push({ key: row.key + ":mark:" + item.path, item, type: "point", x: from, y: baseline, width: Math.max(1, to - from) });
        } else {
          const pixel = Math.round(anchor.x);
          if (!occupied.has(pixel)) {
            occupied.add(pixel);
            this.box(this.backdrop, "chrono-dot-extra", pixel, baseline);
          }
          hidden.set(item.path, item);
        }
      }
      const step = this.settings.compact ? 33 : 39;
      for (const label of packed.labels) {
        const above = label.lane % 2 === 0;
        const layer = Math.floor(label.lane / 2);
        const y = above ? baseline - 48 - layer * step : baseline + 13 + layer * step;
        this.box(this.backdrop, "chrono-stem", label.x, above ? y + 32 : baseline, 1, above ? baseline - y - 32 : y - baseline);
        placements.push({
          key: row.key + ":label:" + label.item.path,
          item: label.item,
          type: "caption",
          x: label.left,
          y,
          width: Math.min(label.item.labelWidth, this.plotWidth() / 2)
        });
      }
    }
    if (durationMode && this.year !== void 0) {
      const yearX = x(yearStart(this.year));
      this.yearLine.hidden = yearX < this.left || yearX > right;
      this.yearLine.style.left = `${yearX}px`;
      this.renderYear(this.year, firstYear, lastYear);
    }
    this.syncLinks(placements);
    this.hidden = [...hidden.values()];
    this.overflow.hidden = !this.hidden.length;
    this.overflowCaption.textContent = `More at this zoom \xB7 ${this.number(this.hidden.length)}`;
    if (this.overflow.open) this.renderOverflow();
  }
  drawUncertainty(item, x, clip, baseline) {
    if (!item.uncertainty) return;
    const left = clip(x(item.uncertainty.start));
    const right = clip(x(item.uncertainty.end));
    if (right > left) this.box(this.backdrop, "chrono-uncertainty", left, baseline - 5, right - left, 10);
  }
  renderHistogram(range, x, left, right) {
    const bins = histogram(range, this.plotWidth(), this.items.map((item) => item.mark));
    const highest = Math.max(1, ...bins.map((bin) => bin.count));
    this.overview.replaceChildren();
    this.box(this.overview, "chrono-baseline", left, OVERVIEW_HEIGHT - 32, right - left);
    for (const bin of bins) {
      if (!bin.count) continue;
      const label = `${intervalLabel(bin)}, ${this.number(bin.count)} ${bin.count === 1 ? "record" : "records"}`;
      const bar = this.element(this.overview, "button", "chrono-bin");
      bar.type = "button";
      bar.title = label;
      bar.setAttribute("aria-label", label);
      bar.dataset.start = String(bin.start);
      bar.dataset.end = String(bin.end === range.end ? bin.end : bin.end - 1e-8);
      bar.style.left = `${x(bin.start) + 1}px`;
      bar.style.width = `${Math.max(1, x(bin.end) - x(bin.start) - 2)}px`;
      bar.style.height = `${Math.max(3, (OVERVIEW_HEIGHT - 54) * bin.count / highest)}px`;
    }
    this.element(this.overview, "p", "chrono-density-caption", "Dated records in this collection. Select a period to see its notes.");
  }
  renderYear(year, first, last) {
    this.yearSlider.min = String(first);
    this.yearSlider.max = String(Math.max(first + 1, last));
    this.yearSlider.value = String(year);
    this.yearSlider.setAttribute("aria-valuetext", yearLabel(year));
    this.yearHeading.textContent = yearLabel(year);
    if (this.yearInput.ownerDocument.activeElement !== this.yearInput) this.yearInput.value = yearLabel(year);
    const key = `${year}:${this.activeLimit}`;
    if (key === this.activeKey) return;
    this.activeKey = key;
    const eligible = this.items.filter((item) => item.mark.kind === "range");
    const active = eligible.filter((item) => knownDuring(item.mark, year));
    this.activeHeading.textContent = `${this.number(active.length)} of ${this.number(eligible.length)} ${this.settings.ageMapped ? "lifespans" : "durations"} overlap ${yearLabel(year)}`;
    this.renderList(this.activeList, active, this.activeLimit, this.activeMore, (item) => {
      const age = approximateAge(item.birth, year);
      return age === void 0 ? item.dating.label : `Age \u2248 ${this.number(age)}`;
    });
  }
  syncLinks(placements) {
    const next = /* @__PURE__ */ new Set();
    const focused = this.root.ownerDocument.activeElement;
    for (const placement of placements) {
      const { item, key, type, x, y, width, height, active } = placement;
      next.add(key);
      const link = this.visible.get(key) ?? this.createMark(placement);
      const position = this.marks.children[next.size - 1];
      if (position !== link && link !== focused) this.marks.insertBefore(link, position ?? null);
      link.className = `chrono-mark chrono-${type} is-${item.mark.kind}`;
      link.classList.toggle("is-qualified", item.dating.qualified);
      link.classList.toggle("is-ongoing", item.mark.kind === "range" && item.mark.ongoing);
      link.classList.toggle("is-active", Boolean(active) || item.path === this.selectedPath);
      if (item.mark.kind === "incomplete" && item.mark.missing === "start") link.classList.add("missing-start");
      const date = this.label(item);
      const label = [item.title, date, item.category, item.description, item.dating.issue].filter(Boolean).join(" \xB7 ");
      link.setAttribute("aria-label", label);
      link.title = label;
      link.tabIndex = type === "point" ? -1 : 0;
      if (type === "point") link.setAttribute("aria-hidden", "true");
      link.style.left = `${x}px`;
      link.style.top = `${y}px`;
      link.style.width = `${width}px`;
      if (height !== void 0) link.style.height = `${height}px`;
      if (item.colour) link.style.setProperty("--chrono-item", item.colour);
      else link.style.removeProperty("--chrono-item");
      if (type !== "point") {
        link.querySelector(".chrono-title").textContent = item.title;
        link.querySelector(".chrono-date").textContent = date;
      }
    }
    for (const [key, link] of this.visible) {
      if (next.has(key)) continue;
      if (link === focused) this.viewport.focus({ preventScroll: true });
      link.remove();
      this.visible.delete(key);
    }
  }
  createMark({ item, key, type }) {
    const link = this.noteLink(this.marks, item, "chrono-mark");
    if (type !== "point") {
      const image = this.settings.thumbnailSize && type === "duration" ? item.image?.() : void 0;
      if (image) {
        const thumbnail = this.element(link, "img", "chrono-thumbnail");
        thumbnail.alt = "";
        thumbnail.loading = "lazy";
        thumbnail.width = this.settings.thumbnailSize;
        thumbnail.height = this.settings.thumbnailSize;
        thumbnail.src = image;
        thumbnail.addEventListener("error", () => thumbnail.remove(), { once: true });
      }
      const label = this.element(link, "span", "chrono-label");
      this.element(label, "span", "chrono-title");
      this.element(label, "span", "chrono-date");
    }
    this.visible.set(key, link);
    return link;
  }
};

// src/main.ts
var TYPE = "chrono-timeline";
var properties = {
  titleProperty: "Title",
  pointProperty: "Point date",
  startProperty: "Start date",
  endProperty: "End date",
  labelProperty: "Display date label",
  birthProperty: "Birth date for ages",
  contextProperty: "Historical context (checkbox or formula)",
  ongoingProperty: "Ongoing status (checkbox or formula)",
  earliestProperty: "Earliest supported date",
  latestProperty: "Latest supported date",
  categoryProperty: "Category",
  colourProperty: "Colour (hex)",
  imageProperty: "Image (vault attachment)",
  descriptionProperty: "Description"
};
var TempoPlugin = class extends import_obsidian.Plugin {
  onload() {
    this.registerHoverLinkSource(TYPE, { display: "Tempo for Bases", defaultMod: true });
    this.registerBasesView(TYPE, {
      name: "Tempo",
      icon: "lucide-chart-no-axes-gantt",
      factory: (controller, container) => new TempoView(controller, container),
      options: () => [
        { type: "dropdown", key: "mode", displayName: "Mode", default: "timeline", options: MODES },
        {
          type: "dropdown",
          key: "durationOrder",
          displayName: "Duration order",
          default: "base",
          options: { base: "Base order", start: "Start date", end: "End date", longest: "Longest first" }
        },
        {
          type: "dropdown",
          key: "density",
          displayName: "Spacing",
          default: "comfortable",
          options: { comfortable: "Comfortable", compact: "Compact" }
        },
        {
          type: "dropdown",
          key: "thumbnails",
          displayName: "Lifespan thumbnails",
          default: "off",
          options: { off: "Off", small: "Small", large: "Large" }
        },
        { type: "text", key: "initialYear", displayName: "Initial year cursor" },
        { type: "text", key: "openingStart", displayName: "Opening range start" },
        { type: "text", key: "openingEnd", displayName: "Opening range end" },
        ...Object.entries(properties).map(([key, displayName]) => ({
          type: "property",
          key,
          displayName,
          ...key === "titleProperty" ? { default: "file.name" } : {}
        }))
      ]
    });
  }
};
var TempoView = class extends import_obsidian.BasesView {
  type = TYPE;
  hoverPopover = null;
  timeline;
  constructor(controller, container) {
    super(controller);
    this.timeline = new Timeline(container, (path, event) => {
      const target = import_obsidian.Keymap.isModEvent(event) || (event.button === 1 ? "tab" : false);
      void this.app.workspace.openLinkText(path, "", target);
    }, (path, targetEl, event) => {
      this.app.workspace.trigger("hover-link", {
        event,
        targetEl,
        linktext: path,
        sourcePath: "",
        source: TYPE,
        hoverParent: this
      });
    });
  }
  onDataUpdated() {
    const property = (key) => this.config.getAsPropertyId(key);
    const title = property("titleProperty");
    const point = property("pointProperty");
    const start = property("startProperty");
    const end = property("endProperty");
    const label = property("labelProperty");
    const ongoing = property("ongoingProperty");
    const birth = property("birthProperty");
    const context = property("contextProperty");
    const earliest = property("earliestProperty");
    const latest = property("latestProperty");
    const category = property("categoryProperty");
    const colour = property("colourProperty");
    const image = property("imageProperty");
    const description = property("descriptionProperty");
    const today = Date.now() / 864e5;
    const records = /* @__PURE__ */ new Map();
    const normalise = (entry) => {
      const path = entry.file.path;
      const cached = records.get(path);
      if (cached) return cached;
      const dating = resolveDating({
        point: dateInput(value(entry, point)),
        start: dateInput(value(entry, start)),
        end: dateInput(value(entry, end)),
        label: readable(value(entry, label)),
        ongoing: checked(value(entry, ongoing))
      }, today);
      const lower = parseDate(dateInput(value(entry, earliest)))?.day;
      const upper = parseDate(dateInput(value(entry, latest)))?.day;
      const record = {
        path,
        title: readable(value(entry, title)) || entry.file.basename,
        dating,
        birth: parseDate(dateInput(value(entry, birth))),
        context: checked(value(entry, context)),
        category: readable(value(entry, category)),
        colour: hex(readable(value(entry, colour))),
        description: readable(value(entry, description))
      };
      if (dating.mark && (lower !== void 0 || upper !== void 0)) {
        const [from, to] = markBounds(dating.mark);
        if ((lower === void 0 || lower <= from) && (upper === void 0 || upper >= to)) {
          record.uncertainty = { start: lower ?? from, end: upper ?? to };
        } else {
          dating.issue ??= "Uncertainty bounds exclude the mapped date";
        }
      }
      const imageRef = readable(value(entry, image));
      if (imageRef) record.image = () => this.localImage(imageRef, path);
      records.set(path, record);
      return record;
    };
    const grouped = this.data.groupedData;
    const groups = grouped.length ? grouped.map((group) => ({
      title: group.hasKey() ? group.key?.toString() || "Ungrouped" : grouped.length > 1 ? "Ungrouped" : "",
      records: group.entries.map(normalise)
    })) : [{ title: "", records: this.data.data.map(normalise) }];
    const order = this.config.get("durationOrder");
    const durationOrder = order === "start" || order === "end" || order === "longest" ? order : "base";
    const thumbnail = this.config.get("thumbnails");
    const openingStart = configuredDate(this.config.get("openingStart"));
    const openingEnd = configuredDate(this.config.get("openingEnd"));
    const openingRange = parseDateRange(openingStart, openingEnd);
    this.timeline.update(groups, {
      mode: modeOf(this.config.get("mode")),
      name: this.config.name,
      compact: this.config.get("density") === "compact",
      ageMapped: Boolean(birth),
      dateMapped: Boolean(point || start || end),
      durationOrder,
      thumbnailSize: thumbnail === "small" ? 23 : thumbnail === "large" ? 39 : 0,
      initialYear: parseDate(configuredDate(this.config.get("initialYear"))),
      openingRange,
      invalidOpeningRange: (openingStart !== void 0 || openingEnd !== void 0) && !openingRange
    });
  }
  onunload() {
    this.hoverPopover?.unload();
    this.timeline.destroy();
  }
  localImage(ref, sourcePath) {
    const linked = /^(?:!)?\[\[([^|\]]+)(?:\|[^\]]*)?\]\]$/.exec(ref.trim());
    const path = (0, import_obsidian.parseLinktext)(linked?.[1] ?? ref.trim()).path;
    if (!path || /^[a-z][a-z\d+.-]*:|^\/\//i.test(path)) return;
    const file = this.app.vault.getFileByPath(path) ?? this.app.metadataCache.getFirstLinkpathDest(path, sourcePath);
    if (file && /^(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(file.extension)) return this.app.vault.getResourcePath(file);
  }
};
function value(entry, property) {
  return property ? entry.getValue(property) : null;
}
function dateInput(input) {
  if (input instanceof import_obsidian.NumberValue) return Number(input.toString());
  if (input instanceof import_obsidian.StringValue || input instanceof import_obsidian.DateValue) return input.toString();
  if (!input || input instanceof import_obsidian.NullValue) return null;
  return "Invalid date property";
}
function readable(input) {
  return input instanceof import_obsidian.StringValue || input instanceof import_obsidian.DateValue || input instanceof import_obsidian.NumberValue ? input.toString() : "";
}
function checked(input) {
  return input instanceof import_obsidian.BooleanValue && input.isTruthy();
}
function configuredDate(value2) {
  if (typeof value2 === "number") return value2;
  if (typeof value2 === "string") return value2.trim() || void 0;
}
function hex(value2) {
  return /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value2) ? value2 : void 0;
}
