import test from 'node:test';
import assert from 'node:assert/strict';
import { extractEmails, pickEmail, contactLinks, classify } from '../scripts/contact-email-core.mjs';

test('extracts mailto, obfuscated and plain addresses, skips images and placeholders', () => {
  const html = `<a href="mailto:Accueil@Clinique-Bastille.fr">x</a> contact&#64;clinique-bastille.fr
    secretariat [at] clinique-bastille.fr logo@2x.png you@example.com`;
  const e = extractEmails(html);
  assert.ok(e.includes('accueil@clinique-bastille.fr'));
  assert.ok(e.includes('contact@clinique-bastille.fr'));
  assert.ok(e.includes('secretariat@clinique-bastille.fr'));
  assert.ok(!e.some(x => x.includes('example.com') || x.endsWith('.png')));
});

test('prefers generic addresses on the business domain and never picks a person', () => {
  assert.equal(pickEmail(['marie.dupont@clinique.fr', 'contact@gmail.com', 'accueil@clinique.fr'], 'www.clinique.fr'), 'accueil@clinique.fr');
  assert.equal(pickEmail(['jean.martin@clinique.fr'], 'clinique.fr'), null);
  assert.equal(classify('acdv@votreveto.net', 'www.votreveto.net'), 'generic');
  assert.equal(classify('acdv75@gmail.com', 'acdv.fr'), 'unknown');
  assert.equal(pickEmail(['acdv75@gmail.com'], 'acdv.fr'), 'acdv75@gmail.com'); // business address shown on its own site
  assert.equal(pickEmail(['jean.martin@gmail.com', 'acdv75@gmail.com'], 'acdv.fr'), 'acdv75@gmail.com');
});

test('finds contact pages on the same site only', () => {
  const html = `<a href="/mentions-legales">Mentions légales</a><a href="/nous-contacter">Nous contacter</a><a href="https://facebook.com/contact">fb</a><a href="/tarifs">Tarifs</a>`;
  assert.deepEqual(contactLinks(html, 'https://www.veto.fr/'), ['https://www.veto.fr/nous-contacter', 'https://www.veto.fr/mentions-legales']);
});
