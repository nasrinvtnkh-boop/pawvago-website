import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('privacy pages exist in FR and EN with reciprocal hreflang', () => {
  const fr = read('confidentialite.html'), en = read('privacy.html');
  for (const h of [fr, en]) {
    assert.match(h, /hreflang="fr" href="https:\/\/www\.pawvago\.com\/confidentialite"/);
    assert.match(h, /hreflang="en" href="https:\/\/www\.pawvago\.com\/privacy"/);
    assert.match(h, /SIREN 133 507 962/);
    assert.match(h, /contact@pawvago\.com/);
    for (const p of ['Supabase', 'Vercel', 'OpenAI', 'Brevo', 'Google Fonts', 'CNIL']) assert.ok(h.includes(p), p);
  }
});

test('privacy pages are routed, in the sitemap and linked from footers', () => {
  const v = JSON.parse(read('vercel.json'));
  const srcs = v.rewrites.map(r => r.source);
  assert.ok(srcs.includes('/privacy') && srcs.includes('/confidentialite'));
  const sm = read('api/sitemap.js');
  assert.ok(sm.includes("'/privacy'") && sm.includes("'/confidentialite'"));
  for (const f of ['index.html', 'about.html', 'api/places-page.js', 'api/guide-page.js', 'api/airline-page.js']) assert.match(read(f), /href="\/privacy"|href="\/confidentialite"/, f);
  assert.match(read('fr/index.html'), /href="\/confidentialite">Confidentialité/);
  assert.match(read('mentions-legales.html'), /href="\/confidentialite"/);
});
