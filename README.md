# Tempo for Bases

Everything in its time.

Tempo brings the dates in your notes onto a timeline. See who lived at the same time, where events overlapped, and which years your collection covers.

By WOOD OFFICE.

![Elwood arranges the records from the red folder on a timeline. Cover illustration for Tempo.](images/tempo-cover.png)

## Use

1. Enable the Bases core plugin and **Tempo for Bases**. Open a Base and choose **Tempo** as the view layout.
2. In the view settings, map a point date or the start and end properties you already use.
3. Choose **Timeline**, **Lifespans & durations**, or **Overview**. Use the Base’s usual filters, grouping, and formulas.
4. Click a date or label to open its note. With Obsidian’s **Page preview** enabled, hold **⌘** on Mac or **Ctrl** on Windows and Linux while hovering over a record to peek at the note.

Drag or use a horizontal trackpad gesture to pan. Pinch or use **+** and **−** to zoom. **Fit** shows all dated records. **Go** centres on a date.

Set **Opening range start** and **Opening range end** in the view settings to open on the same period each time. The time range menu lets you return to it after exploring. Embed a saved view in a note with `![[Your Base.base#Your view name]]`.

## Three ways to look at time

- **Timeline** plots events and durations on a proportional axis.
- **Lifespans & durations** lets you move through years and see what overlapped. Map a birth date or year to show approximate ages. A checkbox or Boolean formula can mark periods and events as historical context.
- **Overview** shows when the dated records in your Base are concentrated. Select a bin to open that period on the timeline.

Dates can be years, ISO dates, or ISO datetimes. Use negative numeric years for BCE. Map a display date label to keep qualifiers such as *c. 1450* visible. Records with unusable dates appear under **Date issues**. A span with one known endpoint shows that endpoint. Mark a record explicitly as ongoing to extend its span to the present.

## Examples

In **Tempo Review**, open **The red folder chronology**. Elwood compares the dates of the letters with the clerk’s years at the station. Open **Three ways to look at time** for the type history, lifespan, and density examples. [Example Base for Atlas](examples/Atlas.base).

## Installation and development

For manual installation, place `main.js`, `manifest.json`, and `styles.css` in `.obsidian/plugins/chrono-timeline/` and enable **Tempo for Bases**. This is the same install folder used by the Chrono preview.

To build and open a disposable review vault from source, run `npm ci`, `npm run verify`, then `npm run fixture`. [Verification and compatibility](docs/ARCHITECTURE.md).

## Support

When reporting a problem, include your Obsidian version, the view mode and an example date. [GitHub issue tracker](https://github.com/woodoffice/obsidian-tempo-for-bases/issues).

## Privacy and licence

Tempo requires Obsidian 1.10.3 or later on desktop. It sends no telemetry, makes no network requests and leaves your Markdown and Base files untouched as you browse. Optional thumbnails use local vault attachments.

The plugin is [MIT-licensed](LICENSE). The Elwood illustrations are WOOD OFFICE artwork.
