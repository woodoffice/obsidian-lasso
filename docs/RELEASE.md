# Lasso release

Lasso adds a timeline to Obsidian Bases for events, lifetimes and periods. The LASSO cover follows Elwood’s fictional red-folder story by WOOD OFFICE. The plugin source is MIT licensed.

## Compatibility

The plugin ID is `lasso`. The Bases view type and Page preview source keep the preview identifier `chrono-timeline` so saved layouts, option keys and embeds still work. Disable the Tempo preview before enabling Lasso because both register the same view type. This release targets desktop Obsidian 1.10.3 and later.

## Release verification

Run `npm ci`, `npm run verify`, `npm run verify:reproducible` and `npm run fixture`. Check the disposable vault in Obsidian, including an existing saved view, an embed, all three modes, filtering, note navigation and the opening range after reopening.

The runtime uses the public Obsidian API and local assets. The release guard checks against network APIs, remote stylesheet assets, unsafe HTML insertion, dynamic evaluation and CSS `!important`. Minimo’s mobile toolbar fix removed `!important` from the shipping stylesheet. [Minimo 0.1.9 fix](https://github.com/woodoffice/obsidian-minimo/commit/7d94f8cb0d2b3e05c5a1982d342e221ad0bc5e8c)

The GitHub workflow follows Pano’s release workflow. The tag must match the manifest exactly. CI verifies the code and reproduces the bundle before it attests and uploads `main.js`, `manifest.json` and `styles.css` individually. [Pano release checks](https://github.com/woodoffice/obsidian-pano/blob/main/docs/RELEASE.md)

## Directory review

Submit the repository from the WOOD OFFICE Community dashboard with Free pricing and the manifest description. Use the README cover and genuine Obsidian captures for product screenshots. Check the release assets and review results against the submitted tag. [Submission guide](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin) · [Managing reviews](https://docs.obsidian.md/community-directory/manage-entry)
