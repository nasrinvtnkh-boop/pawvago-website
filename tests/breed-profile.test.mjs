// One breed classifier for every PawVago planner (breed-profile.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const Breeds = require('../breed-profile.js');
const snapshot = JSON.parse(readFileSync(new URL('../data/pet-policy-snapshot.json', import.meta.url)));

test('scenario breeds from the test plan are short-nosed', () => {
  assert.equal(Breeds.classify('dog', 'Shih Tzu').canonical, 'Shih Tzu');
  assert.equal(Breeds.classify('dog', 'French Bulldog').canonical, 'French Bulldog');
  assert.equal(Breeds.classify('cat', 'Persian').canonical, 'Persian');
  for (const breed of ['English Bulldog', 'Pug', 'Boston Terrier', 'Pekingese', 'Boxer'])
    assert.ok(Breeds.isBrachycephalic('dog', breed), breed);
  for (const breed of ['Exotic Shorthair', 'Himalayan'])
    assert.ok(Breeds.isBrachycephalic('cat', breed), breed);
});

test('French and Persian breed names are recognised', () => {
  assert.equal(Breeds.classify('dog', 'Bouledogue français').canonical, 'French Bulldog');
  assert.equal(Breeds.classify('dog', 'Carlin').canonical, 'Pug');
  assert.equal(Breeds.classify('dog', 'شیتزو').canonical, 'Shih Tzu');
  assert.equal(Breeds.classify('cat', 'پرشین').canonical, 'Persian');
  assert.equal(Breeds.classify('chat', 'Persan').canonical, 'Persian');
});

test('similar names that are not short-nosed are not flagged', () => {
  for (const [species, breed] of [['dog', 'Tibetan Mastiff'], ['dog', 'Labrador'], ['dog', 'Puggle'],
    ['cat', 'Birman'], ['cat', 'Maine Coon'], ['dog', 'Persian'], ['dog', '']])
    assert.equal(Breeds.isBrachycephalic(species, breed), false, species + ' ' + breed);
});

test('species is respected: a cat breed never flags a dog and vice versa', () => {
  assert.equal(Breeds.isBrachycephalic('cat', 'Pug'), false);
  assert.equal(Breeds.isBrachycephalic('dog', 'Himalayan'), false);
});

test('every breed in the published policy snapshot is covered by the shared module', () => {
  for (const species of ['dog', 'cat'])
    for (const name of snapshot.brachycephalic_breeds[species])
      assert.ok(Breeds.isBrachycephalic(species, name), species + ': ' + name);
});

test('the module only classifies; it never claims operator acceptance', () => {
  const result = Breeds.classify('dog', 'Pug');
  assert.deepEqual(Object.keys(result).sort(), ['brachycephalic', 'breedKnown', 'canonical', 'risks', 'species']);
});

test('no planner keeps its own breed list any more', () => {
  const ui = readFileSync(new URL('../ui-fixes.js', import.meta.url), 'utf8');
  const journey = readFileSync(new URL('../journey.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /const SNUB\s*=/);
  assert.match(ui, /PawVagoBreeds\?\.isBrachycephalic/);
  assert.match(journey, /PawVagoBreeds\?\.isBrachycephalic/);
  assert.match(app, /function petIsShortNosed\(\)[\s\S]{0,120}PawVagoBreeds\?\.isBrachycephalic/);
  for (const page of ['../index.html', '../fr/index.html']) {
    const html = readFileSync(new URL(page, import.meta.url), 'utf8');
    const at = name => html.indexOf(name);
    assert.ok(at('breed-profile.js') > 0 && at('breed-profile.js') < at('app.js?') && at('breed-profile.js') < at('journey.js?'), page);
  }
});
