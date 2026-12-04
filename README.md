# Tempo for Bases

Everything in its time.

Tempo is a timeline view for Obsidian Bases. Explore the dates and durations in your notes to see when events happened and what overlapped.

![Cover illustration for Tempo. Elwood arranges the records from the red folder on a timeline.](images/tempo-cover.png)

One Base view gives you three ways to look at time.

- **Timeline** plots events and durations on a proportional time axis. Open a point or label to read its source note.
- **Lifespans & durations** puts spans on shared dates. Move the year cursor to see which spans overlap the selected year and, when a birth property is mapped, approximate ages.
- **Overview** shows how dated records are distributed in your collection. Select a bin to inspect that period on the timeline.

## Set up a view

1. Enable the Bases core plugin and **Tempo for Bases** on desktop.
2. Open or create a Base, then change the view layout to **Tempo**.
3. In the view settings, choose the initial mode and map a point date or the start and end properties. Use a display date label for qualifiers. Choose **Birth date for ages** when comparing people.
4. Use the Base's filters, grouping, and formulas as usual. To embed the view, use `![[Your Base.base#Your view name]]`.

Use the view's mode buttons to switch for the current session. Drag the background or use a horizontal trackpad gesture to pan. Pinch or use plus and minus to zoom. **Fit** restores the plotted collection and **Go** centres on a year or date. The time range menu accepts two custom endpoints. With the plot focused, use Left and Right to pan, plus and minus to zoom, and Home to fit. Note links support Obsidian's normal modifier for opening in another tab or pane.

## Dates and context

| Property | Use |
| --- | --- |
| Point date | A signed historical year, ISO date, or ISO datetime |
| Start date and end date | A span or a single known endpoint |
| Display date label | Source wording, a qualifier, or a label for an undated note |
| Birth date for ages | The person's birth date or year |
| Historical context | A checkbox or Boolean formula for a period or event returned by the same Base |
| Ongoing status | An explicit Boolean value for an ongoing record with a known start |
| Earliest and latest supported dates | Optional explicit bounds for uncertainty |

Negative numeric years are BCE and numeric year zero is invalid. Authored qualifiers stay visible. A closed span uses both known endpoints. An incomplete span shows its documented endpoint. Ongoing spans require an explicit status. Date issues are listed below the chart.

Context is drawn as a subdued period band or event line. Context records come from the same Base query and are excluded from primary counts. Lifespans can use Base order, date order, or duration order. Tempo accepts an optional category, hex colour, description, and local image property for lifespan rows.

The Overview counts each dated note once, using its point date or first known endpoint. This measures the coverage of the Base. A year cursor only counts records with defined spans intersecting the year. Ages are approximate and reflect the birth-year difference.

## Try it locally

For manual installation, place `main.js`, `manifest.json`, and `styles.css` in the vault's `.obsidian/plugins/chrono-timeline/` folder and enable **Tempo for Bases**. An upgrade from the Chrono preview uses the same folder and opens the existing Bases views.

```sh
npm ci
npm run verify
npm run fixture
```

Open the reported **Tempo Review** vault. **Three ways to look at time** demonstrates all three modes. **The red folder chronology** is the fictional collection from the cover. Compare the clerk’s years with the dates of the letters, then open a record to see the evidence. **Embedded timelines** has two instances for checking independent navigation. An [Atlas Base example](examples/Atlas.base) shows the existing year and lifespan mappings.

## Compatibility and privacy

Desktop only. The manifest declares Obsidian 1.10.3 as the public API floor. See the [verification record](docs/ARCHITECTURE.md) for the version exercised. Tempo uses local vault attachments, makes no network requests and sends no telemetry. Normal browsing leaves your Markdown and Base files untouched.

Plugin source is available under the [MIT licence](LICENSE). The Elwood illustrations are WOOD OFFICE artwork.
