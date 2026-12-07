import test from 'node:test';
import assert from 'node:assert/strict';
import { uniqueCities } from '../api/geocode.js';

test('city suggestions drop duplicates and keep different regions', () => {
  const paris = { name: 'Paris', code: 'FR', region: 'Ile-de-France' };
  const list = [paris, { ...paris }, { name: 'paris ', code: 'FR', region: 'ILE-DE-FRANCE' },
    { name: 'Paris', code: 'US', region: 'Texas' }, { ...paris }];
  assert.deepEqual(uniqueCities(list), [paris, { name: 'Paris', code: 'US', region: 'Texas' }]);
});

test('city suggestions are capped', () => {
  const list = Array.from({ length: 20 }, (_, i) => ({ name: 'C' + i, code: 'FR', region: '' }));
  assert.equal(uniqueCities(list).length, 7);
});
