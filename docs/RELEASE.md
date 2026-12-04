# Tempo for Bases 1.0.0

## Identity and compatibility

Use **TEMPO** on the supplied 1448 × 1086 cover, **Tempo** in the Bases picker, and **Tempo for Bases** in the manifest and directory. The supplied cover is an editorial illustration of Elwood’s fictional records. The review vault contains the corresponding clerk, letters, ticket and discovery notes.

The plugin ID and saved Bases view type remain `chrono-timeline`. Existing previews update in place. The manifest declares a desktop-only release and a public API floor of Obsidian 1.10.3. Native interactions were exercised on macOS with 1.16.0.

## Local checks

| Check | Result |
| --- | --- |
| Production TypeScript build and Obsidian ESLint | Pass. Warnings fail lint. |
| Date and layout tests | 14 passed. |
| Bundled DOM smoke | Passed at wide and narrow widths, including all modes, 1950, note links, drill-down, group deduplication, cursor changes and teardown. |
| Clean npm install and production rebuild | Identical `main.js`. |
| Release assets | Version, ID, syntax, safe HTML handling, local runtime imports, CSS and licence checks passed. |

The shipping runtime uses the Obsidian API and local assets. The release guard rejects network APIs and remote stylesheet assets, unsafe HTML insertion, dynamic evaluation and CSS `!important`. Minimo’s mobile toolbar fix removed `!important` from the generated styles as well as the source, so Tempo checks the stylesheet that ships. [Minimo 0.1.9 fix](https://github.com/woodoffice/obsidian-minimo/commit/7d94f8cb0d2b3e05c5a1982d342e221ad0bc5e8c)

The GitHub workflow follows Pano’s release workflow. The tag must match the manifest exactly. CI verifies the code and reproduces the bundle before it attests and uploads `main.js`, `manifest.json` and `styles.css` individually. [Pano release checks](https://github.com/woodoffice/obsidian-pano/blob/main/docs/RELEASE.md)

## Directory review

Use the repository’s release commit with the `1.0.0` tag. Submit the repository from the WOOD OFFICE Obsidian Community dashboard. Set the pricing to Free and use the manifest wording for the short description. Use genuine Obsidian captures for product screenshots. The supplied cover appears in the README.

**Short description**

See your notes through time. Plot events, compare lifespans, and explore dated collections in Obsidian Bases.

**Listing overview**

Everything in its time. Tempo turns the dates in your Bases notes into a timeline. Move the year cursor to see who was alive or which events overlapped. Open a source note to read the record, or select a period in Overview to see the notes it contains.

Run **Review branch** when available and inspect the manifest, release assets, source and build results. Resolve every actionable warning or error against the same candidate. Confirm that the released tag is the version on the scorecard and that its assets match the verified build. The target is **Health: Excellent** and **Review: Passed**. An unavailable hosted scan must be recorded as such. [Submission guide](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin) · [Managing reviews](https://docs.obsidian.md/community-directory/manage-entry)
