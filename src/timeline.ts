import { dateAt, markBounds, parseDate, yearLabel, yearStart, type ChronoDate, type Dating, type Mark } from './dates.ts';
import { approximateAge, histogram, intervalLabel, knownDuring, MODES, orderDurations, placeLabels, type DurationOrder, type Mode } from './exploration.ts';
import { AXIS_GUTTER, fitRange, makeTicks, moveRange, parseDateRange, timeScale, zoomRange, type Range } from './layout.ts';

export interface RecordItem {
  path: string;
  title: string;
  dating: Dating;
  birth?: ChronoDate;
  context?: boolean;
  category?: string;
  colour?: string;
  description?: string;
  image?: () => string | undefined;
  uncertainty?: Range;
}

export interface RecordGroup {
  title: string;
  records: RecordItem[];
}

export interface ViewSettings {
  mode: Mode;
  name: string;
  compact: boolean;
  thumbnailSize: number;
  ageMapped: boolean;
  dateMapped: boolean;
  durationOrder: DurationOrder;
  initialYear?: ChronoDate;
  openingRange?: Range;
  invalidOpeningRange?: boolean;
}

interface PlotItem extends RecordItem {
  mark: Mark;
  labelWidth: number;
}

interface ChartRow {
  key: string;
  top: number;
  height: number;
  title?: string;
  items: PlotItem[];
}

interface Drag {
  pointer: number;
  startX: number;
  range: Range;
}

interface LinkPlacement {
  key: string;
  item: PlotItem;
  type: 'caption' | 'duration' | 'point' | 'context';
  x: number;
  y: number;
  width: number;
  height?: number;
  active?: boolean;
}

const PAGE = 30;
const OVERVIEW_HEIGHT = 184;

export class Timeline {
  private root: HTMLElement;
  private viewport: HTMLElement;
  private axis: HTMLElement;
  private plot: HTMLElement;
  private backdrop: HTMLElement;
  private marks: HTMLElement;
  private overview: HTMLElement;
  private yearLine: HTMLElement;
  private count: HTMLElement;
  private viewName: HTMLElement;
  private empty: HTMLElement;
  private contextToggle: HTMLButtonElement;
  private rangeSummary: HTMLElement;
  private openingRangeButton: HTMLButtonElement;
  private openingRangeError: HTMLElement;
  private modes = new Map<Mode, HTMLButtonElement>();
  private details: HTMLElement;
  private yearHeading: HTMLElement;
  private yearSlider: HTMLInputElement;
  private yearInput: HTMLInputElement;
  private activeHeading: HTMLElement;
  private activeList: HTMLUListElement;
  private activeMore: HTMLButtonElement;
  private unresolved: HTMLDetailsElement;
  private summary: HTMLElement;
  private unresolvedList: HTMLUListElement;
  private more: HTMLButtonElement;
  private overflow: HTMLDetailsElement;
  private overflowCaption: HTMLElement;
  private overflowList: HTMLUListElement;
  private overflowMore: HTMLButtonElement;
  private controls: HTMLButtonElement[] = [];

  private window: NonNullable<Document['defaultView']>;
  private events: AbortController;
  private observer: ResizeObserver;
  private frame = 0;
  private range: Range | undefined;
  private bounds: Range | undefined;
  private width = 0;
  private left = AXIS_GUTTER;
  private year?: number;
  private contextVisible = true;
  private configuredMode?: Mode;
  private settings: ViewSettings = {
    mode: 'timeline', name: '', compact: false, thumbnailSize: 0,
    ageMapped: false, dateMapped: false, durationOrder: 'base',
  };
  private items: PlotItem[] = [];
  private context: PlotItem[] = [];
  private groups: { title: string; items: PlotItem[] }[] = [];
  private rows: ChartRow[] = [];
  private plotHeight = 0;
  private issues: RecordItem[] = [];
  private hidden: RecordItem[] = [];
  private issueLimit = PAGE;
  private activeLimit = PAGE;
  private overflowLimit = PAGE;
  private activeKey = '';
  private visible = new Map<string, HTMLAnchorElement>();
  private selectedPath: string | undefined;
  private drag: Drag | undefined;
  private measure: CanvasRenderingContext2D | null;
  private labelFont = '';

  constructor(
    parent: HTMLElement,
    private openNote: (path: string, event: MouseEvent) => void,
    private previewNote: (path: string, link: HTMLAnchorElement, event: MouseEvent) => void,
  ) {
    this.window = parent.ownerDocument.defaultView!;
    this.events = new this.window.AbortController();
    this.root = this.element(parent, 'section', 'chrono');
    this.root.setAttribute('aria-label', 'Lasso');

    const header = this.element(this.root, 'header', 'chrono-header');
    const heading = this.element(header, 'div', 'chrono-heading');
    this.viewName = this.element(heading, 'span', 'chrono-name');
    this.count = this.element(heading, 'span', 'chrono-count');
    const tabs = this.element(header, 'div', 'chrono-modes');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Ways to view time');
    for (const [mode, label] of Object.entries(MODES) as [Mode, string][]) {
      const button = this.button(tabs, label, label, () => this.setMode(mode));
      this.modes.set(mode, button);
    }

    const toolbar = this.element(this.root, 'div', 'chrono-toolbar');
    const rangeMenu = this.element(toolbar, 'details', 'chrono-range');
    this.rangeSummary = this.element(rangeMenu, 'summary', '', 'Time range');
    const rangeActions = this.element(rangeMenu, 'div', 'chrono-range-menu');
    const presets = this.element(rangeActions, 'div', 'chrono-presets');
    this.openingRangeButton = this.button(presets, 'Opening range', 'Return to opening range', () => {
      if (!this.settings.openingRange) return;
      this.setRange(this.settings.openingRange);
      rangeMenu.open = false;
      this.rangeSummary.focus();
    });
    this.openingRangeError = this.element(rangeActions, 'div', 'chrono-secondary',
      'Check the opening dates in the view settings. The end must follow the start.');
    this.button(presets, '19th century', '19th century', () => {
      this.setRange({ start: yearStart(1800), end: yearStart(1900) });
      rangeMenu.open = false;
    });
    this.button(presets, '20th century', '20th century', () => {
      this.setRange({ start: yearStart(1900), end: yearStart(2000) });
      rangeMenu.open = false;
    });
    const dates = this.element(rangeActions, 'form', 'chrono-range-form');
    const from = this.input(dates, 'Start year or date', 'From');
    const to = this.input(dates, 'End year or date', 'To');
    this.listen(from, 'input', () => to.setCustomValidity(''));
    this.element(dates, 'button', '', 'Apply').type = 'submit';
    this.listen(dates, 'submit', event => {
      event.preventDefault();
      const range = parseDateRange(from.value, to.value);
      if (!range) {
        to.setCustomValidity('Enter two valid dates, with the end after the start.');
        to.reportValidity();
        return;
      }
      this.setRange(range);
      rangeMenu.open = false;
      this.rangeSummary.focus();
    });

    const actions = this.element(toolbar, 'div', 'chrono-actions');
    const zoomOut = this.button(actions, '−', 'Zoom out', () => this.zoom(1.6));
    const zoomIn = this.button(actions, '+', 'Zoom in', () => this.zoom(1 / 1.6));
    const fit = this.button(actions, 'Fit', 'Fit all dated records', () => this.fit());
    this.controls = [zoomOut, zoomIn, fit];
    this.contextToggle = this.button(actions, 'Context', 'Show historical context', () => {
      this.contextVisible = !this.contextVisible;
      this.rebuildRows();
      this.schedule();
    });

    const jumpForm = this.element(actions, 'form', 'chrono-jump');
    const jump = this.input(jumpForm, 'Jump to year or date', 'Year or date');
    this.controls.push(this.element(jumpForm, 'button', '', 'Go'));
    this.controls.at(-1)!.type = 'submit';
    this.listen(jumpForm, 'submit', event => {
      event.preventDefault();
      const date = parseDate(jump.value);
      if (!date) {
        jump.setCustomValidity('Enter a year such as 1950 or 300 BCE, or a date such as 1923-08-15.');
        jump.reportValidity();
        return;
      }
      if (!this.range) return;
      if (this.settings.mode === 'durations') this.setYear(dateAt(date.day).getUTCFullYear());
      const centre = (this.range.start + this.range.end) / 2;
      this.setRange(moveRange(this.range, date.day - centre));
      this.viewport.focus({ preventScroll: true });
    });

    this.empty = this.element(this.root, 'p', 'chrono-empty');
    this.viewport = this.element(this.root, 'div', 'chrono-viewport');
    this.viewport.tabIndex = 0;
    this.viewport.setAttribute('role', 'region');
    this.viewport.setAttribute('aria-label', 'Time plot. Arrow keys pan, plus and minus zoom, and home fits all.');

    this.axis = this.element(this.viewport, 'div', 'chrono-axis');
    this.axis.setAttribute('aria-hidden', 'true');
    this.plot = this.element(this.viewport, 'div', 'chrono-plot');
    this.backdrop = this.element(this.plot, 'div', 'chrono-backdrop');
    this.backdrop.setAttribute('aria-hidden', 'true');
    this.marks = this.element(this.plot, 'div', 'chrono-marks');
    this.yearLine = this.element(this.plot, 'div', 'chrono-year-line');
    this.yearLine.hidden = true;
    this.yearLine.setAttribute('aria-hidden', 'true');
    this.overview = this.element(this.plot, 'div', 'chrono-overview');
    this.overview.setAttribute('aria-label', 'Dated records by period');
    this.listen(this.overview, 'click', event => {
      const bin = (event.target as Element).closest<HTMLButtonElement>('.chrono-bin');
      if (!bin) return;
      this.setRange({ start: Number(bin.dataset.start), end: Number(bin.dataset.end) });
      this.setMode('timeline');
      this.viewport.focus({ preventScroll: true });
    });

    this.measure = this.window.createEl('canvas').getContext('2d');
    this.details = this.element(this.root, 'section', 'chrono-year');
    this.details.setAttribute('aria-label', 'Records overlapping a year');
    const yearRow = this.element(this.details, 'div', 'chrono-year-heading');
    this.yearHeading = this.element(yearRow, 'strong');
    this.activeHeading = this.element(yearRow, 'span', 'chrono-secondary');
    const cursor = this.element(this.details, 'form', 'chrono-cursor');
    this.yearSlider = this.element(cursor, 'input');
    this.yearSlider.type = 'range';
    this.yearSlider.step = '1';
    this.yearSlider.setAttribute('aria-label', 'Move the year cursor');
    this.listen(this.yearSlider, 'input', () => this.setYear(Number(this.yearSlider.value)));
    this.yearInput = this.input(cursor, 'Inspect year', 'Year');
    this.element(cursor, 'button', '', 'Go').type = 'submit';
    this.listen(cursor, 'submit', event => {
      event.preventDefault();
      const date = parseDate(this.yearInput.value);
      if (!date) {
        this.yearInput.setCustomValidity('Enter a year such as 1950 or 300 BCE.');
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
    this.activeList = this.element(this.details, 'ul', 'chrono-record-list');
    this.activeMore = this.button(this.details, 'Show more', 'Show more overlapping records', () => {
      this.activeLimit += PAGE;
      this.activeKey = '';
      this.schedule();
    });

    this.overflow = this.element(this.root, 'details', 'chrono-disclosure');
    this.overflowCaption = this.element(this.overflow, 'summary');
    this.overflowList = this.element(this.overflow, 'ul', 'chrono-record-list');
    this.overflowMore = this.button(this.overflow, 'Show more', 'Show more records', () => {
      this.overflowLimit += PAGE;
      this.renderOverflow();
    });
    this.listen(this.overflow, 'toggle', () => {
      if (this.overflow.open) this.renderOverflow();
    });

    this.unresolved = this.element(this.root, 'details', 'chrono-disclosure');
    this.summary = this.element(this.unresolved, 'summary');
    this.unresolvedList = this.element(this.unresolved, 'ul', 'chrono-record-list');
    this.more = this.button(this.unresolved, 'Show more', 'Show more date issues', () => {
      this.issueLimit += PAGE;
      this.renderIssues();
    });
    this.listen(this.unresolved, 'toggle', () => {
      if (this.unresolved.open) this.renderIssues();
    });

    this.listen(this.root, 'click', event => this.handleLink(event));
    this.listen(this.root, 'auxclick', event => {
      if ((event as MouseEvent).button === 1) this.handleLink(event);
    });
    this.listen(this.root, 'mouseover', event => {
      const mouse = event as MouseEvent;
      const link = (mouse.target as Element).closest<HTMLAnchorElement>('a[data-chrono-path]');
      const path = link?.dataset.chronoPath;
      if (!link || !path) return;
      if (mouse.relatedTarget instanceof this.window.Node && link.contains(mouse.relatedTarget)) return;
      this.previewNote(path, link, mouse);
    });
    this.listen(this.viewport, 'scroll', () => this.schedule());
    this.listen(this.viewport, 'keydown', event => this.keydown(event as KeyboardEvent));
    this.viewport.addEventListener('wheel', event => this.wheel(event), { passive: false, signal: this.events.signal });
    this.listen(this.viewport, 'pointerdown', event => this.pointerDown(event as PointerEvent));
    this.listen(this.viewport, 'pointermove', event => this.pointerMove(event as PointerEvent));
    this.listen(this.viewport, 'lostpointercapture', () => {
      this.drag = undefined;
      this.viewport.classList.remove('is-panning');
    });

    this.observer = new this.window.ResizeObserver(() => this.schedule());
    this.observer.observe(this.viewport);
  }

  update(groups: RecordGroup[], settings: ViewSettings) {
    const mode = this.configuredMode === settings.mode ? this.settings.mode : settings.mode;
    const changedMode = this.settings.mode !== mode;
    this.configuredMode = settings.mode;
    if (settings.initialYear?.day !== this.settings.initialYear?.day) {
      this.year = settings.initialYear && dateAt(settings.initialYear.day).getUTCFullYear();
    }
    if (settings.openingRange?.start !== this.settings.openingRange?.start
        || settings.openingRange?.end !== this.settings.openingRange?.end) {
      this.range = settings.openingRange;
    }
    this.settings = { ...settings, mode };
    this.viewName.textContent = settings.name;
    this.root.classList.toggle('is-compact', settings.compact);
    this.items = [];
    this.context = [];
    this.issues = [];
    const primary = new Map<string, PlotItem>();
    const context = new Map<string, PlotItem>();
    const issues = new Map<string, RecordItem>();
    this.groups = groups.map(group => {
      const items: PlotItem[] = [];
      const seen = new Set<string>();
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
    this.activeKey = '';
    if (changedMode) this.viewport.scrollTop = 0;
    this.updateMode();
    this.unresolved.hidden = !this.issues.length;
    this.summary.textContent = `Date issues · ${this.number(this.issues.length)}`;
    if (this.unresolved.open) this.renderIssues();
  }

  destroy() {
    this.events.abort();
    this.observer.disconnect();
    this.window.cancelAnimationFrame(this.frame);
    this.root.remove();
    this.visible.clear();
  }

  private element<K extends keyof HTMLElementTagNameMap>(
    parent: HTMLElement, tag: K, className = '', text?: string,
  ): HTMLElementTagNameMap[K] {
    const element = this.window.createEl(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    parent.append(element);
    return element;
  }

  private listen(element: HTMLElement, name: string, handler: EventListener) {
    element.addEventListener(name, handler, { signal: this.events.signal });
  }

  private button(parent: HTMLElement, label: string, name: string, action: () => void) {
    const button = this.element(parent, 'button', '', label);
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.title = name;
    this.listen(button, 'click', action);
    return button;
  }

  private input(parent: HTMLElement, name: string, placeholder: string) {
    const input = this.element(parent, 'input');
    input.type = 'text';
    input.placeholder = placeholder;
    input.setAttribute('aria-label', name);
    this.listen(input, 'input', () => input.setCustomValidity(''));
    return input;
  }

  private number(value: number) {
    return value.toLocaleString('en-GB');
  }

  private noteLink(parent: HTMLElement, item: RecordItem, cls: string) {
    const link = this.element(parent, 'a', cls);
    link.href = '#';
    link.dataset.chronoPath = item.path;
    return link;
  }

  private handleLink(event: Event) {
    const mouse = event as MouseEvent;
    const link = (mouse.target as Element).closest<HTMLAnchorElement>('a[data-chrono-path]');
    const path = link?.dataset.chronoPath;
    if (!path) return;
    mouse.preventDefault();
    this.selectedPath = path;
    this.schedule();
    this.openNote(path, mouse);
  }

  private label(item: PlotItem) {
    const { mark, dating } = item;
    const status = mark.kind === 'incomplete'
      ? `${mark.missing === 'start' ? 'Start' : 'End'} unknown`
      : mark.kind === 'range' && mark.ongoing ? 'Ongoing' : '';
    return [dating.label, status].filter(Boolean).join(' · ');
  }

  private measureLabels() {
    const font = this.window.getComputedStyle(this.root).fontFamily;
    this.labelFont = font;
    if (this.measure) this.measure.font = `500 13px ${font}`;
    for (const item of [...this.items, ...this.context]) {
      const width = this.measure?.measureText(item.title).width ?? item.title.length * 7;
      const date = this.measure?.measureText(this.label(item)).width ?? this.label(item).length * 6;
      item.labelWidth = Math.min(196, Math.ceil(Math.max(width, date)) + 15);
    }
  }

  private renderList(list: HTMLUListElement, records: readonly RecordItem[], limit: number, more: HTMLButtonElement, detail: (item: RecordItem) => string) {
    list.replaceChildren();
    for (const item of records.slice(0, limit)) {
      const row = this.element(list, 'li');
      this.noteLink(row, item, 'chrono-record-link').textContent = item.title;
      this.element(row, 'span', 'chrono-secondary', detail(item));
    }
    const remaining = records.length - limit;
    if (remaining <= 0 && list.ownerDocument.activeElement === more) {
      list.querySelector<HTMLAnchorElement>('li:last-child a')?.focus({ preventScroll: true });
    }
    more.hidden = remaining <= 0;
    more.textContent = `Show ${Math.min(remaining, PAGE)} more`;
  }

  private renderIssues() {
    this.renderList(this.unresolvedList, this.issues, this.issueLimit, this.more,
      item => [item.dating.label, item.dating.issue].filter(Boolean).join(' · '));
  }

  private renderOverflow() {
    this.renderList(this.overflowList, this.hidden, this.overflowLimit, this.overflowMore, item => item.dating.label);
  }

  private setMode(mode: Mode) {
    if (mode === this.settings.mode) return;
    this.settings = { ...this.settings, mode };
    this.viewport.scrollTop = 0;
    this.updateMode();
  }

  private updateMode() {
    const mode = this.settings.mode;
    this.root.dataset.mode = mode;
    this.modes.forEach((button, key) => button.setAttribute('aria-pressed', String(mode === key)));
    let start = Infinity;
    let end = -Infinity;
    let count = 0;
    for (const item of this.items) {
      if (mode === 'durations' && item.mark.kind === 'point') continue;
      const [from, to] = markBounds(item.mark);
      start = Math.min(start, from);
      end = Math.max(end, to);
      count++;
    }
    this.bounds = count ? { start, end } : undefined;
    if (!this.range && this.bounds) this.range = fitRange(this.bounds);
    this.openingRangeButton.hidden = !this.settings.openingRange;
    this.openingRangeError.hidden = !this.settings.invalidOpeningRange;
    this.count.textContent = `${this.number(count)} dated ${count === 1 ? 'record' : 'records'}`;
    this.empty.hidden = count > 0;
    this.empty.textContent = mode === 'durations' && this.items.length
      ? 'Map start or end dates in the view settings to compare durations.'
      : this.settings.dateMapped ? 'No plottable dates in this view.' : 'Choose a point date, start or end in the view settings.';
    this.viewport.hidden = !count;
    this.overflow.hidden = true;
    this.details.hidden = mode !== 'durations' || !count;
    this.overview.hidden = mode !== 'overview';
    this.yearLine.hidden = mode !== 'durations';
    this.contextToggle.hidden = !this.context.length || mode === 'overview' || !count;
    this.rangeSummary.parentElement!.hidden = !count;
    for (const control of this.controls) control.disabled = !count;
    this.rebuildRows();
    this.schedule();
  }

  private rebuildRows() {
    const timeline = this.settings.mode === 'timeline';
    const compact = this.settings.compact;
    const timelineHeight = compact ? 248 : 292;
    const durationHeight = Math.max(compact ? 31 : 40, this.settings.thumbnailSize ? this.settings.thumbnailSize + 8 : 0);
    this.rows = [];
    let top = this.contextVisible && this.context.length ? 24 : 0;
    this.groups.forEach((group, index) => {
      const items = timeline ? group.items : group.items.filter(item => item.mark.kind !== 'point');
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
    this.plotHeight = this.settings.mode === 'overview' ? OVERVIEW_HEIGHT : Math.max(108, top);
  }

  private fit() {
    if (!this.bounds) return;
    this.viewport.scrollTop = 0;
    this.setRange(fitRange(this.bounds));
  }

  private setRange(range: Range) {
    this.range = range;
    this.schedule();
  }

  private setYear(year: number) {
    if (this.year === year) return;
    this.year = year;
    this.activeLimit = PAGE;
    this.schedule();
  }

  private zoom(factor: number, anchor = 0.5) {
    if (this.range) this.setRange(zoomRange(this.range, factor, anchor));
  }

  private keydown(event: KeyboardEvent) {
    const range = this.range;
    if (!range || event.metaKey || event.ctrlKey || event.altKey || event.target !== this.viewport) return;
    const step = (range.end - range.start) * (event.shiftKey ? 0.5 : 0.12);
    switch (event.key) {
      case 'ArrowLeft': this.setRange(moveRange(range, -step)); break;
      case 'ArrowRight': this.setRange(moveRange(range, step)); break;
      case '=':
      case '+': this.zoom(1 / 1.6); break;
      case '-': this.zoom(1.6); break;
      case 'Home': this.fit(); break;
      default: return;
    }
    event.preventDefault();
  }

  private plotWidth() {
    return Math.max(1, this.width - this.left - AXIS_GUTTER);
  }

  private wheel(event: WheelEvent) {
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

  private pointerDown(event: PointerEvent) {
    if (event.pointerType === 'touch' || event.button !== 0 || !this.range || (event.target as Element).closest('a, button')) return;
    this.drag = { pointer: event.pointerId, startX: event.clientX, range: this.range };
    this.viewport.setPointerCapture(event.pointerId);
    this.viewport.classList.add('is-panning');
    event.preventDefault();
    this.viewport.focus({ preventScroll: true });
  }

  private pointerMove(event: PointerEvent) {
    const drag = this.drag;
    if (drag?.pointer !== event.pointerId || !event.buttons) return;
    const span = drag.range.end - drag.range.start;
    const pixels = drag.startX - event.clientX;
    this.setRange(moveRange(drag.range, pixels * span / this.plotWidth()));
  }

  private schedule() {
    if (this.frame) return;
    this.frame = this.window.requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  private box(parent: HTMLElement, cls: string, x: number, y: number, width?: number, height?: number) {
    const shape = this.element(parent, 'span', cls);
    shape.style.left = `${x}px`;
    shape.style.top = `${y}px`;
    if (width !== undefined) shape.style.width = `${width}px`;
    if (height !== undefined) shape.style.height = `${height}px`;
    return shape;
  }

  private render() {
    const range = this.range;
    const width = this.viewport.clientWidth;
    if (!range || !this.bounds || width === 0) return;
    const mode = this.settings.mode;
    this.width = width;
    this.contextToggle.setAttribute('aria-pressed', String(this.contextVisible));
    this.rangeSummary.textContent = intervalLabel(range, true);
    this.left = mode === 'durations' ? Math.min(192, Math.max(108, Math.round(width * 0.34))) : AXIS_GUTTER;
    const right = width - AXIS_GUTTER;
    const { x } = timeScale(range, width, this.left);
    const clampX = (value: number) => Math.min(right, Math.max(this.left, value));
    const clipVisible = (from: number, to: number) => to >= this.left && from <= right;

    if (this.labelFont !== this.window.getComputedStyle(this.root).fontFamily) this.measureLabels();
    this.plot.style.height = `${this.plotHeight}px`;
    this.axis.replaceChildren();
    this.backdrop.replaceChildren();
    const axisWidth = this.plotWidth() + AXIS_GUTTER * 2;
    for (const tick of makeTicks(range, axisWidth)) {
      const tickX = x(tick.day);
      this.box(this.axis, 'chrono-tick', tickX, 9).textContent = tick.label;
      this.box(this.backdrop, 'chrono-grid-line', tickX, 0, 1, this.plotHeight);
    }

    if (mode === 'overview') {
      this.syncLinks([]);
      this.renderHistogram(range, x, this.left, right);
      return;
    }

    const placements: LinkPlacement[] = [];
    const hidden = new Map<string, RecordItem>();
    if (this.contextVisible && this.context.length) {
      const contextual = this.context.filter(item => {
        const [start, end] = markBounds(item.mark);
        return clipVisible(x(start), x(end));
      });
      const limit = 60;
      for (const item of contextual.slice(0, limit)) {
        const [start, end] = markBounds(item.mark);
        const from = clampX(x(start));
        const to = clampX(x(end));
        const isRange = item.mark.kind === 'range';
        this.box(this.backdrop, isRange ? 'chrono-context-band' : 'chrono-context-line', from, 0, Math.max(2, to - from), this.plotHeight);
      }
      const tags = placeLabels(contextual.slice(0, limit).map(item => {
        const [start, end] = markBounds(item.mark);
        return { item, x: (clampX(x(start)) + clampX(x(end))) / 2, width: Math.min(item.labelWidth || 120, 132) };
      }), this.left, right);
      for (const tag of tags.labels.filter(value => value.lane === 0)) {
        placements.push({ key: `context:${tag.item.path}`, item: tag.item, type: 'context', x: tag.left, y: 3, width: Math.min(tag.item.labelWidth, 132) });
      }
      for (const item of contextual) {
        if (!placements.some(p => p.item === item)) hidden.set(item.path, item);
      }
    }

    const durationMode = mode === 'durations';
    const visibleStart = Math.max(0, this.viewport.scrollTop - 48);
    const visibleEnd = this.viewport.scrollTop + this.viewport.clientHeight + 48;
    const firstYear = dateAt(range.start).getUTCFullYear();
    const lastYear = dateAt(range.end).getUTCFullYear();
    if (durationMode && this.year === undefined) this.year = dateAt((range.start + range.end) / 2).getUTCFullYear();

    for (const row of this.rows) {
      if (row.top + row.height < visibleStart || row.top > visibleEnd) continue;
      if (row.title) {
        this.box(this.backdrop, 'chrono-group-heading', 10, row.top + 4, width - 20).textContent = row.title;
        continue;
      }
      if (durationMode) {
        const item = row.items[0];
        const [start, end] = markBounds(item.mark);
        placements.push({
          key: row.key + ':' + item.path, item, type: 'duration', x: 8, y: row.top,
          width: this.left - 13, height: row.height, active: knownDuring(item.mark, this.year!),
        });
        if (clipVisible(x(start), x(end))) {
          const from = clampX(x(start));
          const to = clampX(x(end));
          placements.push({
            key: row.key + ':bar:' + item.path, item, type: 'point',
            x: from, y: row.top + row.height / 2, width: Math.max(1, to - from), active: knownDuring(item.mark, this.year!),
          });
          this.drawUncertainty(item, x, clampX, row.top + row.height / 2);
        }
        continue;
      }

      const baseline = row.top + row.height / 2;
      this.box(this.backdrop, 'chrono-baseline', this.left, baseline, right - this.left);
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
      const admitted = new Set(packed.labels.map(label => label.item));
      const occupied = new Set<number>();
      for (const anchor of anchors) {
        const item = anchor.item;
        const [start, end] = markBounds(item.mark);
        const from = clampX(x(start));
        const to = clampX(x(end));
        if (admitted.has(item)) {
          placements.push({ key: row.key + ':mark:' + item.path, item, type: 'point', x: from, y: baseline, width: Math.max(1, to - from) });
        } else {
          const pixel = Math.round(anchor.x);
          if (!occupied.has(pixel)) {
            occupied.add(pixel);
            this.box(this.backdrop, 'chrono-dot-extra', pixel, baseline);
          }
          hidden.set(item.path, item);
        }
      }
      const step = this.settings.compact ? 33 : 39;
      for (const label of packed.labels) {
        const above = label.lane % 2 === 0;
        const layer = Math.floor(label.lane / 2);
        const y = above ? baseline - 48 - layer * step : baseline + 13 + layer * step;
        this.box(this.backdrop, 'chrono-stem', label.x, above ? y + 32 : baseline, 1, above ? baseline - y - 32 : y - baseline);
        placements.push({
          key: row.key + ':label:' + label.item.path, item: label.item, type: 'caption',
          x: label.left, y, width: Math.min(label.item.labelWidth, this.plotWidth() / 2),
        });
      }
    }

    if (durationMode && this.year !== undefined) {
      const yearX = x(yearStart(this.year));
      this.yearLine.hidden = yearX < this.left || yearX > right;
      this.yearLine.style.left = `${yearX}px`;
      this.renderYear(this.year, firstYear, lastYear);
    }
    this.syncLinks(placements);
    this.hidden = [...hidden.values()];
    this.overflow.hidden = !this.hidden.length;
    this.overflowCaption.textContent = `More at this zoom · ${this.number(this.hidden.length)}`;
    if (this.overflow.open) this.renderOverflow();
  }

  private drawUncertainty(item: PlotItem, x: (day: number) => number, clip: (value: number) => number, baseline: number) {
    if (!item.uncertainty) return;
    const left = clip(x(item.uncertainty.start));
    const right = clip(x(item.uncertainty.end));
    if (right > left) this.box(this.backdrop, 'chrono-uncertainty', left, baseline - 5, right - left, 10);
  }

  private renderHistogram(range: Range, x: (day: number) => number, left: number, right: number) {
    const bins = histogram(range, this.plotWidth(), this.items.map(item => item.mark));
    const highest = Math.max(1, ...bins.map(bin => bin.count));
    this.overview.replaceChildren();
    this.box(this.overview, 'chrono-baseline', left, OVERVIEW_HEIGHT - 32, right - left);
    for (const bin of bins) {
      if (!bin.count) continue;
      const label = `${intervalLabel(bin)}, ${this.number(bin.count)} ${bin.count === 1 ? 'record' : 'records'}`;
      const bar = this.element(this.overview, 'button', 'chrono-bin');
      bar.type = 'button';
      bar.title = label;
      bar.setAttribute('aria-label', label);
      bar.dataset.start = String(bin.start);
      bar.dataset.end = String(bin.end === range.end ? bin.end : bin.end - 0.00000001);
      bar.style.left = `${x(bin.start) + 1}px`;
      bar.style.width = `${Math.max(1, x(bin.end) - x(bin.start) - 2)}px`;
      bar.style.height = `${Math.max(3, (OVERVIEW_HEIGHT - 54) * bin.count / highest)}px`;
    }
    this.element(this.overview, 'p', 'chrono-density-caption', 'Dated records in this collection. Select a period to see its notes.');
  }

  private renderYear(year: number, first: number, last: number) {
    this.yearSlider.min = String(first);
    this.yearSlider.max = String(Math.max(first + 1, last));
    this.yearSlider.value = String(year);
    this.yearSlider.setAttribute('aria-valuetext', yearLabel(year));
    this.yearHeading.textContent = yearLabel(year);
    if (this.yearInput.ownerDocument.activeElement !== this.yearInput) this.yearInput.value = yearLabel(year);
    const key = `${year}:${this.activeLimit}`;
    if (key === this.activeKey) return;
    this.activeKey = key;
    const eligible = this.items.filter(item => item.mark.kind === 'range');
    const active = eligible.filter(item => knownDuring(item.mark, year));
    this.activeHeading.textContent = `${this.number(active.length)} of ${this.number(eligible.length)} ${this.settings.ageMapped ? 'lifespans' : 'durations'} overlap ${yearLabel(year)}`;
    this.renderList(this.activeList, active, this.activeLimit, this.activeMore, item => {
      const age = approximateAge(item.birth, year);
      return age === undefined ? item.dating.label : `Age ≈ ${this.number(age)}`;
    });
  }

  private syncLinks(placements: LinkPlacement[]) {
    const next = new Set<string>();
    const focused = this.root.ownerDocument.activeElement;
    for (const placement of placements) {
      const { item, key, type, x, y, width, height, active } = placement;
      next.add(key);
      const link = this.visible.get(key) ?? this.createMark(placement);
      const position = this.marks.children[next.size - 1];
      if (position !== link && link !== focused) this.marks.insertBefore(link, position ?? null);
      link.className = `chrono-mark chrono-${type} is-${item.mark.kind}`;
      link.classList.toggle('is-qualified', item.dating.qualified);
      link.classList.toggle('is-ongoing', item.mark.kind === 'range' && item.mark.ongoing);
      link.classList.toggle('is-active', Boolean(active) || item.path === this.selectedPath);
      if (item.mark.kind === 'incomplete' && item.mark.missing === 'start') link.classList.add('missing-start');
      const date = this.label(item);
      const label = [item.title, date, item.category, item.description, item.dating.issue].filter(Boolean).join(' · ');
      link.setAttribute('aria-label', label);
      link.title = label;
      link.tabIndex = type === 'point' ? -1 : 0;
      if (type === 'point') link.setAttribute('aria-hidden', 'true');
      link.style.left = `${x}px`;
      link.style.top = `${y}px`;
      link.style.width = `${width}px`;
      if (height !== undefined) link.style.height = `${height}px`;
      if (item.colour) link.style.setProperty('--chrono-item', item.colour);
      else link.style.removeProperty('--chrono-item');
      if (type !== 'point') {
        link.querySelector('.chrono-title')!.textContent = item.title;
        link.querySelector('.chrono-date')!.textContent = date;
      }
    }
    for (const [key, link] of this.visible) {
      if (next.has(key)) continue;
      if (link === focused) this.viewport.focus({ preventScroll: true });
      link.remove();
      this.visible.delete(key);
    }
  }

  private createMark({ item, key, type }: LinkPlacement) {
    const link = this.noteLink(this.marks, item, 'chrono-mark');
    if (type !== 'point') {
      const image = this.settings.thumbnailSize && type === 'duration' ? item.image?.() : undefined;
      if (image) {
        const thumbnail = this.element(link, 'img', 'chrono-thumbnail');
        thumbnail.alt = '';
        thumbnail.loading = 'lazy';
        thumbnail.width = this.settings.thumbnailSize;
        thumbnail.height = this.settings.thumbnailSize;
        thumbnail.src = image;
        thumbnail.addEventListener('error', () => thumbnail.remove(), { once: true });
      }
      const label = this.element(link, 'span', 'chrono-label');
      this.element(label, 'span', 'chrono-title');
      this.element(label, 'span', 'chrono-date');
    }
    this.visible.set(key, link);
    return link;
  }
}
