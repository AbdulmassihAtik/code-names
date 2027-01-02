import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sourceTokens} from './source-tokens.mjs';

const root = new URL('../dist/', import.meta.url);
const rootPath = fileURLToPath(root);
const display = file => relative(rootPath, fileURLToPath(file)).split(sep).join('/');
const read = file => readFileSync(file, 'utf8');
const owner = file => display(file).split('/');

function files(directory) {
  return readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    return entry.isDirectory() ? files(url) : [url];
  });
}

function localReference(reference, from, {navigation = false} = {}) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return;
  const target = new URL(reference.startsWith('/') ? reference.slice(1) : reference, reference.startsWith('/') ? root : from);
  target.search = ''; target.hash = '';
  const within = relative(rootPath, fileURLToPath(target));
  assert.ok(within !== '..' && !within.startsWith('..' + sep), `Reference leaves dist/: ${reference} in ${display(from)}`);
  let path = rootPath;
  for (const part of within.split(sep).filter(Boolean)) {
    const entries = readdirSync(path);
    assert.ok(entries.includes(part), `Missing or incorrectly cased path: ${reference} in ${display(from)} (expected exact name: ${part})`);
    path = join(path, part);
  }
  if (statSync(path).isDirectory()) {
    assert.ok(navigation, `Expected a file, not a directory: ${reference} in ${display(from)}`);
    assert.ok(readdirSync(path).includes('index.html'), `Missing index.html at ${reference}`);
  }
  return target;
}

function boundary(from, target, kind) {
  if (!target) return;
  const source = owner(from), dependency = owner(target);
  let allowed;
  if (source[0] === 'shared') allowed = dependency[0] === 'shared';
  else if (source[0] === 'access') allowed = dependency[0] === 'access' || dependency[0] === 'shared';
  else if (source[0] === 'games') allowed = dependency[0] === 'shared' || (dependency[0] === 'games' && dependency[1] === source[1]);
  else if (source[0] === 'catalog.mjs') allowed = kind === 'module' && /^games\/[^/]+\/manifest\.mjs$/.test(display(target));
  else allowed = dependency[0] !== 'games';
  assert.ok(allowed, `Forbidden dependency: ${display(from)} -> ${display(target)}`);
}

function bilingual(text, context) {
  assert.ok(Array.isArray(text) && text.length === 2 && text.every(value => typeof value === 'string' && value.trim()), `Expected [Arabic, German] text for ${context}`);
}

function attributes(text) {
  return Object.fromEntries([...text.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map(match => [match[1].toLowerCase(), match[3]]));
}

const allFiles = files(root);
const scripts = new Map();
const htmlPages = [];
const catalogImports = [];

function inspectScript(source, file) {
  const tokens = sourceTokens(source), imports = [];
  const value = index => tokens[index]?.value;
  function dependency(reference, kind) {
    if (kind === 'module') {
      assert.match(reference, /^\.{1,2}\//, `Use relative module imports in ${display(file)}: ${reference}`);
      assert.ok(!display(file).endsWith('/manifest.mjs'), `Manifest must contain metadata only, without module imports: ${display(file)}`);
    }
    const target = localReference(reference, file);
    boundary(file, target, kind);
    if (kind === 'module') imports.push(target);
  }
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].kind !== 'word') continue;
    const name = value(i);
    if (name === 'import' && value(i + 1) === '(') {
      assert.equal(tokens[i + 2]?.kind, 'string', `Use a quoted literal dynamic import in ${display(file)}`);
      assert.ok([')', ','].includes(value(i + 3)), `Use a single quoted literal dynamic import in ${display(file)}`);
      dependency(value(i + 2), 'module');
    } else if ((name === 'import' || name === 'from') && tokens[i + 1]?.kind === 'string') {
      dependency(value(i + 1), 'module');
    }
    if (name === 'new' && value(i + 1) === 'URL' && value(i + 2) === '(' && value(i + 4) === ',' && tokens.slice(i + 5, i + 10).map(token => token.value).join('') === 'import.meta.url') {
      assert.equal(tokens[i + 3]?.kind, 'string', `Use a quoted literal asset URL in ${display(file)}`);
      dependency(value(i + 3), 'asset');
    }
    if (name === 'localStorage' && ((['.', '?.'].includes(value(i + 1)) && value(i + 2) === 'clear') || (value(i + 1) === '[' && value(i + 2) === 'clear' && value(i + 3) === ']'))) {
      assert.fail(`Do not clear all games' saved data: localStorage.clear in ${display(file)}`);
    }
  }
  const previous = scripts.get(file.href);
  scripts.set(file.href, {file, tokens: [...(previous?.tokens ?? []), ...tokens], imports: [...(previous?.imports ?? []), ...imports]});
  if (display(file) === 'catalog.mjs') catalogImports.push(...imports);
}

// Inspect dependencies before importing metadata or translation modules into Node.
for (const file of allFiles) {
  const path = fileURLToPath(file), source = /\.(?:html|css|mjs|js|svg)$/.test(path) ? read(file) : '';
  if (/\.(?:mjs|js)$/.test(path)) {
    execFileSync(process.execPath, ['--check', path], {stdio: 'pipe'});
    inspectScript(source, file);
  }
  if (/\.(?:html|svg)$/.test(path)) {
    const tags = [...source.matchAll(/<([a-z][\w-]*)\b([^>]*?)>/gi)].map(match => ({name: match[1].toLowerCase(), attrs: attributes(match[2])}));
    for (const {name, attrs} of tags) {
      for (const key of ['src', 'href']) {
        if (!attrs[key]) continue;
        const navigation = name === 'a';
        const target = localReference(attrs[key], file, {navigation});
        if (!navigation) boundary(file, target, 'asset');
      }
    }
    if (path.endsWith('.html')) {
      for (const match of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (!attributes(match[1]).src) inspectScript(match[2], file);
      }
      htmlPages.push({file, source, tags});
    }
  }
  if (path.endsWith('.css')) {
    const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of css.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/g)) {
      boundary(file, localReference(match[1] ?? match[2], file), 'asset');
    }
  }
}

const {games} = await import(new URL('catalog.mjs', root));
const {labels: sharedLabels} = await import(new URL('shared/strings.mjs', root));
const {labels: libraryLabels} = await import(new URL('library-strings.mjs', root));
const {labels: accessLabels} = await import(new URL('access/strings.mjs', root));
const {iconNames} = await import(new URL('shared/icons.mjs', root));
assert.ok(Array.isArray(games), 'Catalog must export a games array');
const ids = new Set(), gameLabels = new Map();
for (const game of games) {
  assert.match(game.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(!ids.has(game.id), `Duplicate game ID: ${game.id}`); ids.add(game.id);
  const manifest = localReference(`./games/${game.id}/manifest.mjs`, new URL('catalog.mjs', root));
  assert.ok(catalogImports.some(url => url.href === manifest.href), `Catalog must import games/${game.id}/manifest.mjs`);
  assert.equal((await import(manifest)).default, game, `Catalog entry must be its folder's default manifest: ${game.id}`);
  localReference('./index.html', manifest);
  for (const field of ['name', 'category', 'description', 'playLabel']) bilingual(game[field], `${game.id}.${field}`);
  assert.ok(game.demo === undefined || typeof game.demo === 'boolean', `Invalid demo flag for ${game.id}`);
  if (game.preview !== undefined) bilingual(game.preview, `${game.id}.preview`);
  assert.ok(game.details === undefined || Array.isArray(game.details), `Invalid details for ${game.id}`);
  for (const detail of game.details ?? []) {
    bilingual(detail.label, `${game.id}.details`);
    assert.ok(detail.icon === undefined || iconNames.includes(detail.icon), `Unknown detail icon for ${game.id}: ${detail.icon}`);
  }
  if (game.artwork !== undefined) {
    let url;
    try { url = new URL(game.artwork); } catch { assert.fail(`Invalid artwork URL for ${game.id}; use new URL('./cover.svg', import.meta.url).href`); }
    assert.equal(url.protocol, 'file:', `Artwork must be local for ${game.id}`);
    const target = localReference('./' + display(url), new URL('index.html', root));
    assert.equal(owner(target)[1], game.id, `Artwork must belong to ${game.id}`);
    assert.equal(owner(target)[0], 'games', `Artwork must be in games/${game.id}/`);
    assert.match(url.pathname, /\.(?:svg|png|jpe?g|webp|gif|avif|ico)$/i, `Artwork must be an image file for ${game.id}`);
  }
}
assert.equal(catalogImports.length, games.length, 'Catalog imports must match registered games');

for (const file of allFiles.filter(url => /(?:^|\/)(?:library-strings|strings)\.mjs$/.test(url.pathname))) {
  const {labels} = await import(file);
  assert.ok(labels && typeof labels === 'object' && !Array.isArray(labels), `Expected a labels export in ${display(file)}`);
  for (const [key, text] of Object.entries(labels)) bilingual(text, `${display(file)}:${key}`);
  if (owner(file)[0] === 'games') gameLabels.set(owner(file)[1], labels);
}

function labelsFor(file) {
  const location = owner(file);
  if (location[0] === 'games') return {...sharedLabels, ...gameLabels.get(location[1])};
  if (location[0] === 'access') return {...sharedLabels, ...accessLabels};
  return location[0] === 'shared' ? sharedLabels : {...sharedLabels, ...libraryLabels};
}
for (const {file, tokens} of scripts.values()) {
  const labels = labelsFor(file);
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].kind === 'word' && tokens[i].value === 't' && tokens[i + 1]?.value === '(' && tokens[i + 2]?.kind === 'string') {
      bilingual(labels[tokens[i + 2].value], `${display(file)}:t('${tokens[i + 2].value}')`);
    }
  }
}
for (const {file, tags} of htmlPages) {
  const labels = labelsFor(file);
  const pageIds = tags.map(tag => tag.attrs.id).filter(Boolean);
  assert.equal(new Set(pageIds).size, pageIds.length, `Duplicate HTML IDs in ${display(file)}`);
  for (const {attrs} of tags) {
    for (const id of (attrs['aria-labelledby'] ?? '').split(/\s+/).filter(Boolean)) assert.ok(pageIds.includes(id), `Missing label ${id} in ${display(file)}`);
    for (const key of ['data-t', 'data-label', 'data-title']) if (attrs[key]) bilingual(labels[attrs[key]], `${display(file)}:${attrs[key]}`);
  }
  if (owner(file)[0] === 'games') assert.ok(tags.some(tag => tag.name === 'a' && tag.attrs.href === '../../'), `Missing return link in ${display(file)}`);
  if (tags.some(tag => tag.name === 'script' && /(?:^|\/)theme\.js$/.test(tag.attrs.src ?? ''))) {
    assert.ok(tags.some(tag => tag.name === 'select' && tag.attrs.id === 'appearance'), `Missing appearance picker in ${display(file)}`);
    assert.ok(tags.some(tag => tag.name === 'meta' && tag.attrs.name === 'theme-color'), `Missing theme-color metadata in ${display(file)}`);
  }
}

console.log(`Checked ${games.length} games and ${allFiles.length} files: metadata, translations, exact path casing, literal dependencies, page contracts, storage safeguards, and syntax passed.`);
