import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

for (const [lang,file,canonical,air,guide,match] of [
  ['en','index.html','https://www.pawvago.com/','/airlines','/guides','/which-airlines-take-my-pet'],
  ['fr','fr/index.html','https://www.pawvago.com/fr/','/fr/compagnies-aeriennes','/fr/guides','/fr/quelle-compagnie-accepte-mon-animal']
]) test(lang + ' landing keeps an indexable descriptive heading, crawlable links, and existing trip anchor',()=>{
  const html=read(file);
  assert.equal((html.match(/<h1>/g)||[]).length,1);
  assert.doesNotMatch(html,/<h1>.*(?:Travel the world|Parcourez le monde)/);
  assert.match(html,/<h1>(?:Your personal pet travel assistant|Votre assistant de voyage avec un animal)<\/h1>/);
  assert.ok(html.includes('href="'+canonical+'"'));
  assert.match(html,/<meta[^>]*name="robots"[^>]*content="index,follow"|<meta[^>]*content="index,follow"[^>]*name="robots"/);
  assert.ok(html.includes('id="journey-lab"'));
  for(const path of [air,guide,match,'/places','/about','#contact','#businesses','#how']) assert.ok(html.includes('href="'+path+'"'),path);
  assert.doesNotMatch(html, /id="mobile-app"|href="#mobile-app"|mobile-preview\.(?:js|css)|mpPhoneContent|mobile%20early%20access/);
  assert.match(html, /class="desktop-nav pv-top-nav"/);
  assert.match(html, /class="pv-footer pv-compact-footer"/);
  assert.equal((html.match(/<details class="pv-footer-col pv-footer-group">/g)||[]).length,2);
  assert.equal((html.match(/href="\/fa\/airlines" hreflang="fa"/g)||[]).length,2);
  assert.doesNotMatch(html, /قوانین ایرلاین‌ها \(فارسی\)/);
  assert.doesNotMatch(html, /class="pvj-map(?:"|-head|-disclaimer)|id="pvj-route-arc"/);
  assert.ok(html.includes('id="pvj-results"'));
  assert.match(html,/class="pvj-result-placeholder pvj-idle-placeholder"/);
  assert.ok(html.includes('id="pvj-form"'));
  assert.doesNotMatch(html, /id="video"|pv-teaser-play|youtube-teaser\.js|i\.ytimg\.com/);
  assert.ok(html.includes('href="https://www.youtube.com/@pawvagotravel"'));
  assert.doesNotMatch(html, /class="pvj-explorer-jumps"|class="pvj-explorer-trigger"/);
  assert.match(html,/<a class="pv-coral-prompt" href="#journey-lab">/);
  assert.match(html,/<a class="pv-hero-cta" href="#journey-lab">/);
  assert.match(html,/<a class="pv-coral-trip-watch" href="#journey-lab">/);
  assert.match(html,/<script[^>]*journey\.js\?/);
  assert.ok(html.includes('/coral-landing.css?v=7'));
});
test('globe uses responsive compressed assets, with no paid or blocking 3D dependency',()=>{
  for(const [size,budget] of [[480,55000],[960,125000]]) {
    const file=new URL('../assets/coral-globe-'+size+'.webp',import.meta.url);
    assert.ok(statSync(file).size<budget);
  }
  assert.ok(!read('index.html').includes('three.min.js'));
  assert.match(read('index.html'),/coral-globe-480\.webp 480w, \/assets\/coral-globe-960\.webp 960w/);
  assert.match(read('coral-landing.css'),/prefers-reduced-motion:reduce/);
});
