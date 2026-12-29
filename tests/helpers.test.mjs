import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Load the pure helpers from the extension source (everything before the Toolbar component).
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'src', 'client', 'index.js'), 'utf8');
const helperSource = src.slice(src.indexOf('const LIMIT'), src.indexOf('function Toolbar'));

function load() {
  const store = {};
  globalThis.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  };
  const api = new Function(`${helperSource}; return { loadHistory, validUrl, nameFromUrl, keyFor, LEGACY_PREFIX };`)();
  return { ...api, store };
}

test('validUrl accepts http(s) and rejects other schemes and credentials', () => {
  const { validUrl } = load();
  assert.equal(validUrl('https://example.com/a.jar'), 'https://example.com/a.jar');
  assert.equal(validUrl('ftp://example.com/a'), null);
  assert.equal(validUrl('https://user:pw@example.com/a'), null);
  assert.equal(validUrl('not a url'), null);
});

test('nameFromUrl decodes the last path segment and rejects empty names', () => {
  const { nameFromUrl } = load();
  assert.equal(nameFromUrl('https://e.com/files/my%20mod.jar'), 'my mod.jar');
  assert.equal(nameFromUrl('https://e.com/'), null);
});

test('loadHistory migrates the legacy OpenPull key', () => {
  const { loadHistory, keyFor, LEGACY_PREFIX, store } = load();
  store[LEGACY_PREFIX + 'srv1'] = JSON.stringify([{ id: '1', state: 'submitted', url: 'https://e.com/x' }]);
  assert.equal(loadHistory('srv1').length, 1);
  assert.ok(store[keyFor('srv1')], 'new key written');
  assert.equal(store[LEGACY_PREFIX + 'srv1'], undefined, 'legacy key removed');
});

test('loadHistory marks interrupted queued records as failed and drops junk entries', () => {
  const { loadHistory, keyFor, store } = load();
  store[keyFor('srv2')] = JSON.stringify([{ id: 'q', state: 'queued', url: 'https://e.com/y' }, null, 5]);
  const recovered = loadHistory('srv2');
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].state, 'failed');
});

test('loadHistory returns an empty list for corrupt data', () => {
  const { loadHistory, keyFor, store } = load();
  store[keyFor('srv3')] = '{bad json';
  assert.deepEqual(loadHistory('srv3'), []);
});
