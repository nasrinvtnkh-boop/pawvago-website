// Regression: choosing Train (or Car) on the dashboard must never show airline results,
// in any of the site's languages. The mode belongs to the saved trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('app.js');
const ui = read('ui-fixes.js');

test('airline-only dashboard cards are marked in the markup, not by translated headings', () => {
  const marked = app.match(/<div class="pv-card pv-air-only" data-pv-transport="air">\s*<h3>\s*(Airlines matching your pet|Travel in the aircraft hold)/g) || [];
  assert.equal(marked.length, 2);
  assert.doesNotMatch(ui, /Airlines matching your pet\|aircraft hold/);
});

test('airline cards are hidden for every mode except air, before ui-fixes.js loads', () => {
  assert.match(app, /\.pv-engine:not\(\.pv-mode-air\) \[data-pv-transport="air"\] \{ display:none !important; \}/);
  assert.match(app, /<div class="pv-engine\$\{tripModeClass\(\)\}">/);
  assert.match(ui, /\.pv-engine:not\(\.pv-mode-air\) \[data-pv-transport=\\?"air\\?"\]\{display:none!important\}/);
});

test('the chosen mode is read from and saved to trips.transport_mode', () => {
  assert.match(ui, /MODES\[t\?\.transport_mode\]/);
  assert.match(ui, /from\('trips'\)\.update\(\{transport_mode: m\}\)\.eq\('id', t\.id\)/);
  assert.doesNotMatch(ui, /localStorage\.setItem\(STORE, mode\)/, 'mode must not be one global browser setting');
});

test('the engine mode helper only accepts the five supported modes', () => {
  const block = app.match(/const TRIP_MODES = (\[[^\]]+\]);[\s\S]*?function tripModeClass\(\) \{[\s\S]*?\n\}/)[0];
  const run = new Function('trip', block + '; return tripModeClass();');
  assert.equal(run({transport_mode: 'rail'}), ' pv-mode-rail');
  assert.equal(run({transport_mode: 'air'}), ' pv-mode-air');
  assert.equal(run({transport_mode: 'boat'}), '');
  assert.equal(run(null), '');
});

test('airline headings are translated in other languages, which is why text matching failed', () => {
  // Documents the root cause: in French the heading text differs, so it cannot drive visibility.
  assert.match(read('i18n/fr.js'), /"Airlines matching your pet":"Compagnies adaptées à votre animal"/);
});
