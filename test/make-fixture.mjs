import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const vault = new URL('.review/Tempo Review/', root);
const plugins = new URL('.obsidian/plugins/chrono-timeline/', vault);
await mkdir(plugins, { recursive: true });
await mkdir(new URL('Records/', vault), { recursive: true });
await mkdir(new URL('Elwood/Evidence/', vault), { recursive: true });
await mkdir(new URL('Elwood/Chronology/', vault), { recursive: true });
await mkdir(new URL('Elwood/Artwork/', vault), { recursive: true });

const write = (path, data) => writeFile(new URL(path, vault), data, { flag: 'wx' }).catch(error => {
  if (error.code !== 'EEXIST') throw error;
});

await write('.obsidian/app.json', '{"livePreview":true,"defaultViewMode":"source"}\n');
await write('.obsidian/core-plugins.json', JSON.stringify(['file-explorer', 'global-search', 'switcher', 'command-palette', 'bases', 'page-preview']));
await write('.obsidian/community-plugins.json', '["chrono-timeline"]\n');
await write('Tempo.base', await readFile(new URL('examples/Fixture.base', root)));
await write('Start Here.md', await readFile(new URL('Start-Here.md', import.meta.url)));
await write('Embedded timelines.md', '## A shared time axis\n\n![[Tempo.base#Mixed dates]]\n\n## Dated events\n\n![[Tempo.base#Points]]\n');
const elwood = new URL('elwood/', import.meta.url);
for (const name of ['Elwood.base', 'The red folder.md', 'Tempo-Red-Folder.base', 'The red folder chronology.md']) {
  await write(name, await readFile(new URL(name, elwood)));
}
for (const folder of ['Evidence', 'Chronology']) {
  for (const name of await readdir(new URL(`${folder}/`, elwood))) {
    await write(`Elwood/${folder}/${name}`, await readFile(new URL(`${folder}/${name}`, elwood)));
  }
}
await write('Elwood/Artwork/Elwood-ticket.png', await readFile(new URL('images/elwood-ticket.png', root)));
const demo = new URL('demo/', import.meta.url);
for (const name of ['Tempo-Showcase.base', 'Three ways to look at time.md']) {
  await write(name, await readFile(new URL(name, demo)));
}
for (const folder of ['People', 'Typefaces']) {
  await mkdir(new URL(`Demo/${folder}/`, vault), { recursive: true });
  for (const name of await readdir(new URL(`${folder}/`, demo))) {
    await write(`Demo/${folder}/${name}`, await readFile(new URL(`${folder}/${name}`, demo)));
  }
}
for (const part of ['manifest.json', 'main.js', 'styles.css']) await copyFile(new URL(part, root), new URL(part, plugins));
const records = JSON.parse(await readFile(new URL('records.json', import.meta.url), 'utf8'));
for (const { name, properties } of records) {
  const keys = Object.entries(properties).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  await write(`Records/${name}.md`, `---\n${keys.join('\n')}\n---\n\nTempo test record.\n`);
}
console.log(fileURLToPath(vault));
