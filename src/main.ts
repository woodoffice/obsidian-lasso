import {
  BasesView, BooleanValue, DateValue, Keymap, NullValue, NumberValue, Plugin, StringValue, parseLinktext,
  type BasesAllOptions, type BasesEntry, type BasesPropertyId, type BasesPropertyOption,
  type HoverParent, type HoverPopover, type QueryController, type Value,
} from 'obsidian';
import { markBounds, parseDate, resolveDating, type DateInput } from './dates.ts';
import { MODES, modeOf, type DurationOrder } from './exploration.ts';
import { parseDateRange } from './layout.ts';
import { Timeline, type RecordItem } from './timeline.ts';

// Saved Bases views and Page preview settings use this identifier.
const TYPE = 'chrono-timeline';
const properties = {
  titleProperty: 'Title',
  pointProperty: 'Point date',
  startProperty: 'Start date',
  endProperty: 'End date',
  labelProperty: 'Display date label',
  birthProperty: 'Birth date for ages',
  contextProperty: 'Historical context (checkbox or formula)',
  ongoingProperty: 'Ongoing status (checkbox or formula)',
  earliestProperty: 'Earliest supported date',
  latestProperty: 'Latest supported date',
  categoryProperty: 'Category',
  colourProperty: 'Colour (hex)',
  imageProperty: 'Image (vault attachment)',
  descriptionProperty: 'Description',
} as const;

export default class LassoPlugin extends Plugin {
  onload() {
    this.registerHoverLinkSource(TYPE, { display: 'Lasso', defaultMod: true });
    this.registerBasesView(TYPE, {
      name: 'Lasso',
      icon: 'lucide-chart-no-axes-gantt',
      factory: (controller, container) => new LassoView(controller, container),
      options: (): BasesAllOptions[] => [
        { type: 'dropdown', key: 'mode', displayName: 'Mode', default: 'timeline', options: MODES },
        {
          type: 'dropdown', key: 'durationOrder', displayName: 'Duration order', default: 'base',
          options: { base: 'Base order', start: 'Start date', end: 'End date', longest: 'Longest first' },
        },
        {
          type: 'dropdown', key: 'density', displayName: 'Spacing', default: 'comfortable',
          options: { comfortable: 'Comfortable', compact: 'Compact' },
        },
        {
          type: 'dropdown', key: 'thumbnails', displayName: 'Lifespan thumbnails', default: 'off',
          options: { off: 'Off', small: 'Small', large: 'Large' },
        },
        { type: 'text', key: 'initialYear', displayName: 'Initial year cursor' },
        { type: 'text', key: 'openingStart', displayName: 'Opening range start' },
        { type: 'text', key: 'openingEnd', displayName: 'Opening range end' },
        ...Object.entries(properties).map(([key, displayName]): BasesPropertyOption => ({
          type: 'property', key, displayName,
          ...(key === 'titleProperty' ? { default: 'file.name' } : {}),
        })),
      ],
    });
  }
}

class LassoView extends BasesView implements HoverParent {
  readonly type = TYPE;
  hoverPopover: HoverPopover | null = null;
  private timeline: Timeline;

  constructor(controller: QueryController, container: HTMLElement) {
    super(controller);
    this.timeline = new Timeline(container, (path, event) => {
      const target = Keymap.isModEvent(event) || (event.button === 1 ? 'tab' : false);
      void this.app.workspace.openLinkText(path, '', target);
    }, (path, targetEl, event) => {
      this.app.workspace.trigger('hover-link', {
        event, targetEl, linktext: path, sourcePath: '', source: TYPE, hoverParent: this,
      });
    });
  }

  onDataUpdated() {
    const property = (key: keyof typeof properties) => this.config.getAsPropertyId(key);
    const title = property('titleProperty');
    const point = property('pointProperty');
    const start = property('startProperty');
    const end = property('endProperty');
    const label = property('labelProperty');
    const ongoing = property('ongoingProperty');
    const birth = property('birthProperty');
    const context = property('contextProperty');
    const earliest = property('earliestProperty');
    const latest = property('latestProperty');
    const category = property('categoryProperty');
    const colour = property('colourProperty');
    const image = property('imageProperty');
    const description = property('descriptionProperty');

    const today = Date.now() / 86_400_000;
    const records = new Map<string, RecordItem>();
    const normalise = (entry: BasesEntry): RecordItem => {
      const path = entry.file.path;
      const cached = records.get(path);
      if (cached) return cached;
      const dating = resolveDating({
        point: dateInput(value(entry, point)),
        start: dateInput(value(entry, start)),
        end: dateInput(value(entry, end)),
        label: readable(value(entry, label)),
        ongoing: checked(value(entry, ongoing)),
      }, today);
      const lower = parseDate(dateInput(value(entry, earliest)))?.day;
      const upper = parseDate(dateInput(value(entry, latest)))?.day;
      const record: RecordItem = {
        path,
        title: readable(value(entry, title)) || entry.file.basename,
        dating,
        birth: parseDate(dateInput(value(entry, birth))),
        context: checked(value(entry, context)),
        category: readable(value(entry, category)),
        colour: hex(readable(value(entry, colour))),
        description: readable(value(entry, description)),
      };
      if (dating.mark && (lower !== undefined || upper !== undefined)) {
        const [from, to] = markBounds(dating.mark);
        if ((lower === undefined || lower <= from) && (upper === undefined || upper >= to)) {
          record.uncertainty = { start: lower ?? from, end: upper ?? to };
        } else {
          dating.issue ??= 'Uncertainty bounds exclude the mapped date';
        }
      }
      const imageRef = readable(value(entry, image));
      if (imageRef) record.image = () => this.localImage(imageRef, path);
      records.set(path, record);
      return record;
    };

    const grouped = this.data.groupedData;
    const groups = grouped.length ? grouped.map(group => ({
      title: group.hasKey() ? group.key?.toString() || 'Ungrouped' : grouped.length > 1 ? 'Ungrouped' : '',
      records: group.entries.map(normalise),
    })) : [{ title: '', records: this.data.data.map(normalise) }];

    const order = this.config.get('durationOrder');
    const durationOrder: DurationOrder = order === 'start' || order === 'end' || order === 'longest' ? order : 'base';
    const thumbnail = this.config.get('thumbnails');
    const openingStart = configuredDate(this.config.get('openingStart'));
    const openingEnd = configuredDate(this.config.get('openingEnd'));
    const openingRange = parseDateRange(openingStart, openingEnd);
    this.timeline.update(groups, {
      mode: modeOf(this.config.get('mode')),
      name: this.config.name,
      compact: this.config.get('density') === 'compact',
      ageMapped: Boolean(birth),
      dateMapped: Boolean(point || start || end),
      durationOrder,
      thumbnailSize: thumbnail === 'small' ? 23 : thumbnail === 'large' ? 39 : 0,
      initialYear: parseDate(configuredDate(this.config.get('initialYear'))),
      openingRange,
      invalidOpeningRange: (openingStart !== undefined || openingEnd !== undefined) && !openingRange,
    });
  }

  onunload() {
    this.hoverPopover?.unload();
    this.timeline.destroy();
  }

  private localImage(ref: string, sourcePath: string): string | undefined {
    const linked = /^(?:!)?\[\[([^|\]]+)(?:\|[^\]]*)?\]\]$/.exec(ref.trim());
    const path = parseLinktext(linked?.[1] ?? ref.trim()).path;
    if (!path || /^[a-z][a-z\d+.-]*:|^\/\//i.test(path)) return;
    const file = this.app.vault.getFileByPath(path) ?? this.app.metadataCache.getFirstLinkpathDest(path, sourcePath);
    if (file && /^(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(file.extension)) return this.app.vault.getResourcePath(file);
  }
}

function value(entry: BasesEntry, property: BasesPropertyId | null): Value | null {
  return property ? entry.getValue(property) : null;
}

function dateInput(input: Value | null): DateInput {
  if (input instanceof NumberValue) return Number(input.toString());
  if (input instanceof StringValue || input instanceof DateValue) return input.toString();
  if (!input || input instanceof NullValue) return null;
  return 'Invalid date property';
}

function readable(input: Value | null): string {
  return input instanceof StringValue || input instanceof DateValue || input instanceof NumberValue
    ? input.toString()
    : '';
}

function checked(input: Value | null): boolean {
  return input instanceof BooleanValue && input.isTruthy();
}

function configuredDate(value: unknown): string | number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value.trim() || undefined;
}

function hex(value: string) {
  return /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value) ? value : undefined;
}
