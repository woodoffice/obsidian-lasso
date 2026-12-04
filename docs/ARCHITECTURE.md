# Architecture and verification

Tempo registers a native layout through `Plugin.registerBasesView`. Obsidian supplies evaluated and filtered records, including groups and formulas, through `BasesView.onDataUpdated`. Native view options, including the opening range, persist in the Base. The mode buttons, fit, zoom, drill-down, context visibility, and year cursor use per-instance state. This keeps exploration local to the view, including a view embedded in Markdown. [Obsidian Bases guide](https://docs.obsidian.md/plugins/guides/bases-view)

`src/main.ts` adapts Bases values, resolves local attachments when a row is mounted, and opens source notes through the workspace. The registered Page preview source delegates note previews to Obsidian. `src/dates.ts` parses historical years and ISO dates. `src/layout.ts` computes the time scale and grid. `src/exploration.ts` handles label placement, density bins and lifespan comparisons. `src/timeline.ts` reconciles visible controls and record links, plus per-instance interactions.

## Temporal model

- Signed numeric years use historical numbering. ISO dates use astronomical years, so ISO 0000 denotes 1 BCE. Coordinates are days in the proleptic Gregorian calendar. Numeric years sit at the start of the named year for layout and retain year precision in labels.
- Offsets in ISO datetimes affect position. The supplied date label stays verbatim. An unsupported date label appears in **Date issues** without a guessed coordinate. Reversed ranges are flagged.
- A known endpoint without its counterpart displays as an incomplete marker. An ongoing bar requires a usable start and an explicit true status. Explicit uncertainty bounds can extend beyond a numeric mark and do not change its position.
- A year comparison includes evidenced spans that intersect the named year. Unknown endpoints are excluded from lifespan counts. Approximate age is the difference between the selected astronomical year and birth year. No calendar year zero is presented.
- Context comes from records in the same Bases result, selected by a checkbox or formula. The same note can appear in more than one native group. Primary counts, the density histogram and the year list count each file once.
- Overview bins count point dates or the first known endpoint. Selecting a bin switches the current instance to Timeline and focuses that interval.

## Verification

Run `npm run verify` for the production build, recommended Obsidian lint, date and layout tests, the bundled DOM smoke test and release-file checks. The simulated Bases smoke test covers all three modes, both wide and narrow hosts, drill-down, opening ranges, persisted-config isolation, note preview dispatch, notes and modifier clicks, live data refresh, context visibility, local thumbnails, and unload. Its 5,000-record point fixture mounts 12 interactive marks and retains the other records in the expandable list.

The disposable review vault is the native acceptance fixture. Test **History of type**, **A generation of designers** at 1950, **Typeface catalogue** and **The red folder** in standalone Bases, Live Preview and Reading view. The optional Atlas example uses existing note properties.

Native testing was on macOS with Obsidian 1.16.0. The inferred 1.10.3 public API floor, other desktop platforms, and alternate community themes have no separate runtime verification.
