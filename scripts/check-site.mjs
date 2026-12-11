import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {relative, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {games} from '../dist/catalog.mjs';
import {labels as sharedLabels} from '../dist/shared/strings.mjs';
import {labels as libraryLabels} from '../dist/library-strings.mjs';

const root = new URL('../dist/', import.meta.url);
const rootPath = fileURLToPath(root);
const display = file => relative(rootPath, fileURLToPath(file));

function files(directory) {
  return readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    return entry.isDirectory() ? files(url) : [url];
  });
}

function localReference(reference, from) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return;
  const target = new URL(reference, from);
  target.search = ''; target.hash = '';
  const path = fileURLToPath(target);
  const within = relative(rootPath, path);
  assert.ok(within !== '..' && !within.startsWith('..' + sep), `Reference leaves dist/: ${reference} in ${display(from)}`);
  assert.ok(existsSync(target), `Missing ${reference} in ${display(from)}`);
  if (statSync(target).isDirectory()) {
    assert.ok(existsSync(new URL('index.html', pathToFileURL(path + sep))), `Missing index.html at ${reference}`);
  }
  return target;
}

function bilingual(text, context) {
  assert.ok(Array.isArray(text) && text.length === 2 && text.every(value => typeof value === 'string' && value.trim()), `Expected [Arabic, German] text for ${context}`);
}

const ids = new Set();
for (const game of games) {
  assert.match(game.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(!ids.has(game.id), `Duplicate game ID: ${game.id}`);
  ids.add(game.id);
  const page = new URL(`games/${game.id}/index.html`, root);
  assert.ok(existsSync(page), `Missing page for ${game.id}`);
  assert.ok(existsSync(new URL('./manifest.mjs', page)), `Missing manifest for ${game.id}`);
  for (const field of ['name', 'category', 'description', 'playLabel']) bilingual(game[field], `${game.id}.${field}`);
  assert.ok(game.details === undefined || Array.isArray(game.details), `Invalid details for ${game.id}`);
  for (const detail of game.details ?? []) bilingual(detail.label, `${game.id}.details`);
  if (game.artwork) {
    // Manifests resolve game-local artwork with new URL(..., import.meta.url).
    assert.equal(new URL(game.artwork).protocol, 'file:', `Artwork must be local for ${game.id}`);
    assert.ok(fileURLToPath(game.artwork).startsWith(fileURLToPath(new URL(`games/${game.id}/`, root))), `Artwork must belong to ${game.id}`);
    assert.ok(existsSync(new URL(game.artwork)), `Missing artwork for ${game.id}`);
  }
}

let count = 0;
for (const file of files(root)) {
  const path = fileURLToPath(file);
  if (!/\.(?:html|css|mjs|js|svg)$/.test(path)) continue;
  const source = readFileSync(file, 'utf8');
  if (/\.(?:mjs|js)$/.test(path)) {
    execFileSync(process.execPath, ['--check', path], {stdio: 'pipe'});
    for (const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)) {
      const target = localReference(match[1], file);
      const owner = display(file).split(sep);
      if (owner[0] === 'games') {
        const dependency = display(target).split(sep);
        assert.ok(dependency[0] === 'shared' || (dependency[0] === 'games' && dependency[1] === owner[1]), `Game imports another feature: ${display(file)} -> ${match[1]}`);
      }
    }
    for (const match of source.matchAll(/new URL\(['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\)/g)) localReference(match[1], file);
  }
  if (/\.(?:html|svg)$/.test(path)) {
    for (const match of source.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) localReference(match[1], file);
  }
  if (path.endsWith('.css')) {
    for (const match of source.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) localReference(match[1], file);
  }
  if (path.endsWith('.html')) {
    const pageIds = [...source.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(pageIds).size, pageIds.length, `Duplicate HTML IDs in ${display(file)}`);
    for (const match of source.matchAll(/\baria-labelledby="([^"]+)"/g)) {
      for (const id of match[1].split(/\s+/)) assert.ok(pageIds.includes(id), `Missing label ${id} in ${display(file)}`);
    }
    let labels = {...sharedLabels, ...libraryLabels};
    const owner = display(file).split(sep);
    if (owner[0] === 'games') {
      labels = {...sharedLabels};
      const strings = new URL('./strings.mjs', file);
      if (existsSync(strings)) Object.assign(labels, (await import(strings.href)).labels);
      const game = games.find(entry => entry.id === owner[1]);
      if (game) labels.gameName = game.name;
      assert.match(source, /<a\b[^>]*href="\.\.\/\.\.\/"/, `Missing return link in ${display(file)}`);
    }
    for (const match of source.matchAll(/\bdata-(?:t|label|title)="([^"]+)"/g)) bilingual(labels[match[1]], `${display(file)}:${match[1]}`);
  }
  count++;
}

console.log(`Checked ${games.length} game registrations and ${count} source files: translations, links, assets, imports, game boundaries, and JavaScript syntax passed.`);
