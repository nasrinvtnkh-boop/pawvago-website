import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
const url = p => new URL('../' + p, import.meta.url), read = p => readFileSync(url(p), 'utf8');

test('both home pages load the trip builder after the form logic, and never load 3D code up front', () => {
  for (const file of ['index.html', 'fr/index.html']) {
    const html = read(file);
    assert.ok(html.indexOf('/journey.js?') < html.indexOf('/trip-builder.js?') && html.includes('/trip-builder.css?'), file);
    assert.ok(!html.includes('trip-scene.js') && !html.includes('three.module'), file);
  }
});
test('every site language has every builder text', () => {
  const source = read('trip-builder.js'), start = source.indexOf('const TEXT = ') + 13;
  const TEXT = new Function('return ' + source.slice(start, source.indexOf('\n  };', start) + 4))();
  const languages = [...read('index.html').match(/<select id="pvLanguage"[\s\S]*?<\/select>/)[0].matchAll(/value="(\w+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(Object.keys(TEXT).sort(), languages);
  for (const [lang, t] of Object.entries(TEXT)) {
    assert.deepEqual(Object.keys(t), Object.keys(TEXT.en), lang);
    assert.equal(t.steps.length, 4, lang); assert.equal(t.h.length, 4, lang);
    for (const s of [t.fit(1), t.fit(5), t.docs(1), t.docs(5), t.progress(1, 4)]) assert.ok(s.length > 1, lang);
  }
});
test('the 3D library is a recorded, unmodified release and the pictures stay small', () => {
  const v = JSON.parse(read('vendor/versions.json')).three, sha = p => createHash('sha384').update(readFileSync(url(p))).digest('base64');
  assert.equal(sha('vendor/three/three.module.min.js'), v.source_sha384); assert.equal(sha('vendor/three/three.core.min.js'), v.core_sha384);
  const kb = ['titi.webp', 'bag.webp', 'titi-depth.png', 'bag-depth.png', 'stage-poster.webp'].reduce((n, f) => n + statSync(url('assets/trip3d/' + f)).size, 0) / 1024;
  assert.ok(kb < 260, Math.round(kb) + ' KB');
});
