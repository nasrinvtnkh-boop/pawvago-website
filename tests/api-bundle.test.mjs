// Vercel compiles api/*.js to CommonJS, which cannot require() an .mjs file (ERR_REQUIRE_ESM in
// production on 2026-12-09). Every module an API function imports must be a .js file.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';

const imports = file => [...readFileSync(new URL('../' + file, import.meta.url), 'utf8').matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)].map(m => m[1]);

test('no .js API function or shared module imports an .mjs file', () => {
  const files = [...readdirSync(new URL('../api/', import.meta.url)).map(f => 'api/' + f),
    ...readdirSync(new URL('../lib/', import.meta.url)).map(f => 'lib/' + f)].filter(f => f.endsWith('.js'));
  assert.ok(files.includes('api/route.js') && files.includes('lib/flight-routes.js'));
  for (const f of files)
    for (const spec of imports(f)) assert.ok(!spec.endsWith('.mjs'), f + ' imports ' + spec);
});
