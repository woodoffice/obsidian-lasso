# Lasso
Get a hold of time.

Lasso adds a timeline to Obsidian Bases. Put events, lifetimes and periods on one line. See what came first, what overlapped, and what was going on around it.

![Elwood arranges the records from the red folder on a timeline.](images/lasso.png)

## The name
From the Italian *Lasso di tempo:* a span of time.

By WOOD OFFICE.

## Quick start
1. Turn on the **Bases** core plugin and **Lasso**.
2. Open a Base. Set the layout to **Lasso**.
3. In view settings, pick your date property. For spans, pick a start and an end.

That's it. Your notes are on a timeline.

Lasso requires Obsidian 1.10.3 or later on desktop. For manual installation, place `main.js`, `manifest.json`, and `styles.css` from the [GitHub release](https://github.com/woodoffice/obsidian-lasso/releases) in `.obsidian/plugins/lasso/`, then enable **Lasso** in Community plugins.

If you installed the Tempo preview, disable it before enabling Lasso. Your saved Base views and embeds carry over.

## Three views
- **Timeline**—events and durations on a true-to-scale axis.
- **Lifespans & durations**—see who and what overlapped. Map a birth date to show ages. Tick a checkbox to mark a record as background context.
- **Overview**—see where your dates cluster. Click a bar to jump to that period.

Filters, grouping, and formulas work as usual in Bases.

## Move around
- **Pan:** drag, or swipe sideways on a trackpad.
- **Zoom:** pinch, or use **+** and **−**.
- **Fit:** show every dated record.
- **Go:** jump to a date.
- **Open a note:** click its date or label.
- **Peek:** hold **⌘** (Mac) or **Ctrl** (Windows, Linux) and hover. Needs **Page preview** on.

## Dates
- Years, ISO dates, and ISO datetimes all work.
- Use negative years for BCE.
- Map a display label to keep text like *c. 1450*.
- One known end shows just that end.
- Mark a record as ongoing to stretch it to today.
- Bad dates land under **Date issues**.

## Keep your place
Set **Opening range start** and **end** so the view opens on the same period every time. The time range menu takes you back after you wander. Embed a saved view anywhere:

`![[Your Base.base#Your view name]]`

## Example
Open **The red folder chronology** in the example Base. Elwood checks the dates of the letters against the clerk's years at the station. [Example Base](examples/Atlas.base)

---

MIT · WOOD OFFICE. See [LICENSE](LICENSE).
