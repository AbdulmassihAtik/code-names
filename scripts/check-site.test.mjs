import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import vm from 'node:vm';
import {games} from '../dist/catalog.mjs';
import {initPlaceholder} from '../dist/shared/placeholder.mjs';
import {initDesign} from '../dist/shared/design.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(path, 'utf8');
function replace(path, before, after) {
  return fixture => {
    const file = join(fixture, path), original = read(file);
    assert.ok(original.includes(before), `Outdated regression fixture: ${path}`);
    writeFileSync(file, original.replace(before, after));
    return () => writeFileSync(file, original);
  };
}
function append(path, text) {
  return fixture => {
    const file = join(fixture, path), original = read(file);
    writeFileSync(file, original + '\n' + text);
    return () => writeFileSync(file, original);
  };
}

test('structural checker accepts the site and rejects reported regressions', async t => {
  const temporary = resolve(tmpdir());
  const fixture = mkdtempSync(join(temporary, 'code-names-check-'));
  try {
    cpSync(join(project, 'dist'), join(fixture, 'dist'), {recursive: true});
    mkdirSync(join(fixture, 'scripts'));
    for (const file of ['check-site.mjs', 'source-tokens.mjs']) cpSync(join(project, 'scripts', file), join(fixture, 'scripts', file));
    const run = () => spawnSync(process.execPath, [join(fixture, 'scripts/check-site.mjs')], {cwd: temporary, encoding: 'utf8'});
    const baseline = run();
    assert.equal(baseline.status, 0, baseline.stderr);
    assert.ok(baseline.stdout.startsWith('Checked ' + games.length + ' games and '), baseline.stdout);
    const memory = 'dist/games/memory/app.mjs';
    const page = 'dist/games/codenames/index.html';
    const manifest = 'dist/games/codenames/manifest.mjs';
    const cases = [
      ['access imports protected library', append('dist/access/access.mjs', "import '../library.mjs';"), /Forbidden dependency/],
      ['missing access translation', replace('dist/access/index.html', 'data-t="accessHeading"', 'data-t="accessMissing"'), /accessMissing/],
      ['access label incomplete', replace('dist/access/strings.mjs', '  accessPin:', '  accessPin: ["Only one language"], ignoredOldPin:'), /:accessPin/],
      ['shared imports game', append('dist/shared/icons.mjs', "import '../games/codenames/boards.mjs';"), /Forbidden dependency/],
      ['shared imports library', append('dist/shared/icons.mjs', "import '../library.mjs';"), /Forbidden dependency/],
      ['game loads sibling CSS', replace('dist/games/memory/index.html', '</head>', '<link href="../codenames/style.css" rel="stylesheet"></head>'), /Forbidden dependency/],
      ['game loads library CSS', replace('dist/games/memory/index.html', '</head>', '<link href="../../library.css" rel="stylesheet"></head>'), /Forbidden dependency/],
      ['home loads game CSS', replace('dist/index.html', '</head>', '<link href="./games/codenames/style.css" rel="stylesheet"></head>'), /Forbidden dependency/],
      ['CSS imports sibling game', append('dist/shared/placeholder.css', '@import "../games/codenames/style.css";'), /Forbidden dependency/],
      ['dynamic cross-game import', append(memory, "void import('../codenames/boards.mjs');"), /Forbidden dependency/],
      ['root-absolute module import', append(memory, "import '/games/codenames/boards.mjs';"), /relative module imports/],
      ['computed module import', append(memory, "const file='./manifest.mjs'; void import(file);"), /quoted literal dynamic import/],
      ['concatenated module import', append(memory, "void import('./manifest.mjs' + '?v=1');"), /single quoted literal dynamic import/],
      ['manifest imports board data', append(manifest, "import './boards.mjs';"), /metadata only/],
      ['incomplete preview teaser', replace(manifest, 'export default {', 'export default { preview: ["Only one language"],'), /codenames\.preview/],
      ['library imports runtime data', append('dist/library.mjs', "import './games/codenames/boards.mjs';"), /Forbidden dependency/],
      ['catalog imports runtime data', append('dist/catalog.mjs', "import './games/codenames/boards.mjs';"), /Forbidden dependency/],
      ['missing JS translation', replace('dist/games/codenames/app.mjs', "t('popups')", "t('popupz')"), /popupz/],
      ['missing translation in interpolation', append(memory, "const text = `${t('popupz')}`;"), /popupz/],
      ['JS-only game label incomplete', replace('dist/games/codenames/strings.mjs', '  popups:', '  popups: ["Only one language"], ignoredOldPopups:'), /:popups/],
      ['JS-only library label incomplete', replace('dist/library-strings.mjs', '  libraryTitle:', '  libraryTitle: ["Only one language"], ignoredOldTitle:'), /:libraryTitle/],
      ['shared label incomplete', replace('dist/shared/strings.mjs', '  nextLanguage:', '  nextLanguage: ["Only one language"], ignoredOldLanguage:'), /:nextLanguage/],
      ['invented runtime translation alias', replace(page, 'data-t="brand"', 'data-t="gameName"'), /gameName/],
      ['incorrect asset casing', replace(page, 'href="./style.css"', 'href="./Style.css"'), /incorrectly cased path/],
      ['artwork directory', replace(manifest, "new URL('./cover.svg'", "new URL('./'"), /Expected a file/],
      ['invalid artwork URL', replace(manifest, "new URL('./cover.svg', import.meta.url).href", "'./cover.svg'"), /Invalid artwork URL for codenames/],
      ['unknown detail icon', replace(manifest, '"icon":"teams"', '"icon":"teamz"'), /Unknown detail icon/],
      ['invalid demo flag', replace('dist/games/memory/manifest.mjs', 'demo: true', 'demo: "yes"'), /Invalid demo flag for memory/],
      ['manifest ID differs from folder', replace('dist/games/memory/manifest.mjs', 'id: "memory"', 'id: "quiz"'), /folder's default manifest/],
      ['catalog clones manifest', replace('dist/catalog.mjs', 'memory,', '{...memory},'), /folder's default manifest/],
      ['global storage clearing', append(memory, 'localStorage.clear();'), /saved data/],
      ['bracket storage clearing', append(memory, "window.localStorage['clear']();"), /saved data/],
      ['optional-chain storage clearing', append(memory, 'localStorage?.clear?.();'), /saved data/],
      ['missing picker', replace(page, 'id="appearance"', 'id="missing-appearance"'), /Missing appearance picker/],
      ['missing theme metadata', replace(page, 'name="theme-color"', 'name="unused-theme-color"'), /Missing theme-color/]
    ];
    for (const [name, mutate, expected] of cases) {
      await t.test(name, () => {
        const restore = mutate(fixture);
        try {
          const result = run();
          assert.notEqual(result.status, 0, 'Invalid fixture unexpectedly passed');
          assert.match(result.stderr, expected);
        } finally { restore(); }
      });
    }
    await t.test('comments, example strings, and regex are not executable calls', () => {
      const restore = append(memory, String.raw`
// import '../codenames/boards.mjs'; localStorage.clear(); t('popupz')
const example = "localStorage.clear(); t('popupz'); import('../codenames/boards.mjs')";
const pattern = /t\('popupz'\)/;
void import('./manifest.mjs');
`)(fixture);
      try { const result = run(); assert.equal(result.status, 0, result.stderr); }
      finally { restore(); }
    });
  } finally {
    // Verify the exact absolute temporary directory before recursive cleanup.
    assert.equal(dirname(resolve(fixture)), temporary);
    assert.ok(resolve(fixture).startsWith(join(temporary, 'code-names-check-')));
    rmSync(fixture, {recursive: true, force: true});
  }
});

test('shared theme tolerates absent controls and still applies the stored preference', () => {
  const source = read(join(project, 'dist/shared/theme.js'));
  for (const missing of ['none', 'appearance', 'theme-color']) {
    const events = {}, root = {dataset: {}}, meta = {}, picker = {addEventListener() {}};
    const context = {
      localStorage: {getItem() {return 'dark';}},
      window: {matchMedia() {return {matches: false, addEventListener() {}};}, addEventListener() {}},
      document: {
        documentElement: root,
        querySelector() {return missing === 'theme-color' ? null : meta;},
        getElementById() {return missing === 'appearance' ? null : picker;},
        addEventListener(key, callback) {events[key] = callback;}
      }
    };
    assert.doesNotThrow(() => {vm.runInNewContext(source, context); events.DOMContentLoaded();});
    assert.equal(root.dataset.theme, 'dark');
    if (missing !== 'theme-color') assert.equal(meta.content, '#181b25');
    if (missing !== 'appearance') assert.equal(picker.value, 'dark');
  }
});

test('design selector localizes, follows other tabs and works with blocked storage', () => {
  const slider = {setAttribute(name, value) {this[name] = value;}};
  const slot = {querySelector(selector) {return selector === 'input' ? slider : {};}};
  const root = {dataset: {}};
  let onStorage;
  const globals = {
    document: {documentElement: root, getElementById() {return slot;}},
    window: {addEventListener(event, callback) {if (event === 'storage') onStorage = callback;}},
    localStorage: {getItem() {throw new Error('blocked');}, setItem() {throw new Error('blocked');}}
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  try {
    for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, {value, configurable: true});
    const localize = initDesign();
    localize(key => 'ar:' + key);
    assert.equal(root.dataset.design, 'studio');
    slider.value = '1';
    slider.oninput();
    localize(key => 'de:' + key);
    assert.equal(slider['aria-valuetext'], 'de:arcade');
    onStorage({key: 'asmaa.plus.design', newValue: 'index'});
    assert.equal(root.dataset.design, 'index');
    assert.equal(slider['aria-valuetext'], 'de:index');
    onStorage({key: 'asmaa.plus.design', newValue: 'unexpected'});
    assert.equal(root.dataset.design, 'studio');
  } finally {
    for (const key of Object.keys(globals)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  }
});

test('placeholder name, visible description and metadata follow the manifest and language', () => {
  const keys = ['document', 'window', 'localStorage'];
  const previous = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const button = {setAttribute() {}, addEventListener(event, callback) {this[event] = callback;}};
  const nodes = {'language': button, 'placeholder-name': {}, 'placeholder-description': {}};
  const metadata = {};
  const document = {
    documentElement: {},
    querySelectorAll() {return [];},
    querySelector() {return metadata;},
    getElementById(id) {return nodes[id];}
  };
  const writes = [];
  try {
    Object.defineProperty(globalThis, 'document', {value: document, configurable: true});
    Object.defineProperty(globalThis, 'window', {value: {addEventListener() {}}, configurable: true});
    Object.defineProperty(globalThis, 'localStorage', {value: {getItem() {return 'ar';}, setItem(key, value) {writes.push([key, value]);}}, configurable: true});
    const game = {name: ['اسم تجريبي', 'Example game'], description: ['وصف خاص باللعبة', 'A custom game description']};
    initPlaceholder(game);
    assert.equal(nodes['placeholder-name'].textContent, game.name[0]);
    assert.equal(nodes['placeholder-description'].textContent, game.description[0]);
    assert.equal(metadata.content, game.description[0]);
    button.click();
    assert.equal(nodes['placeholder-name'].textContent, game.name[1]);
    assert.equal(nodes['placeholder-description'].textContent, game.description[1]);
    assert.equal(metadata.content, game.description[1]);
    assert.ok(document.title.includes(game.name[1]));
    assert.deepEqual(writes, [['asmaa.plus.language', 'de']]);
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
