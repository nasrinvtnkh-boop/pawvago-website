import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, hotelPolicy, species, emailKind, phoneE164, slugify, overpassQuery } from '../scripts/places-core.mjs';

const city = { name: 'Paris', country_code: 'FR', country_name: 'France' };
const node = (id, tags, lat = 48.86, lon = 2.35) => ({ type: 'node', id, lat, lon, tags });

test('query covers every category and both dog keys', () => {
  const q = overpassQuery('area["wikidata"="Q90"]');
  for (const s of ['veterinary', 'pet_grooming', 'animal_boarding', 'dog_park', '["dog"]', '["dogs"]', '["cat"]', '["pets"]']) assert.ok(q.includes(s), s);
});

test('hotels are public only when OSM says pets are accepted', () => {
  const rows = normalize([
    node(1, { tourism: 'hotel', name: 'Hôtel A', dog: 'yes' }),
    node(2, { tourism: 'hotel', name: 'Hôtel B', dogs: 'no' }),
    node(3, { tourism: 'hotel', name: 'Hôtel C', pets: 'unknown' }),
    node(4, { tourism: 'hotel', name: 'Hôtel D', cat: 'yes' })
  ], city);
  assert.deepEqual(rows.map(r => r.is_active), [true, false, false, true]);
  assert.deepEqual(rows[3].species, ['cat']);
  assert.equal(hotelPolicy({ dog: 'leashed' }), 'leashed');
});

test('species: exotic vets, boarding lists, cats and birds', () => {
  assert.deepEqual(species({ name: 'Clinique vétérinaire NAC Paris' }, 'vet'), ['dog', 'cat', 'bird', 'small_mammal', 'reptile']);
  assert.deepEqual(species({ animal_boarding: 'cat;bird;rabbit' }, 'boarding'), ['cat', 'bird', 'small_mammal']);
  assert.deepEqual(species({ name: 'Aquarium Shop' }, 'pet_shop'), ['fish']);
  assert.deepEqual(species({ name: 'Nacional' }, 'pet_shop'), []);
});

test('only generic business addresses are eligible for outreach', () => {
  assert.equal(emailKind('contact@vet-paris.fr'), 'generic');
  assert.equal(emailKind('accueil.paris11@clinique.fr'), 'generic');
  assert.equal(emailKind('marie.dupont@gmail.com'), 'personal');
  assert.equal(emailKind('not-an-email'), null);
});

test('phones, slugs, closed places and duplicates', () => {
  assert.equal(phoneE164('01 43 55 22 11'), '+33143552211');
  assert.equal(phoneE164('+33 1 43 55 22 11; 06 00 00 00 00'), '+33143552211');
  assert.equal(slugify('Clinique Vétérinaire des Batignolles & Co', '75017'), 'clinique-veterinaire-des-batignolles-et-co-75017');
  const rows = normalize([
    node(5, { amenity: 'veterinary', name: 'Véto Bastille', 'addr:postcode': '75011' }),
    node(6, { amenity: 'veterinary', name: 'Véto Bastille', 'addr:postcode': '75011' }, 48.86001, 2.35001),
    node(7, { shop: 'pet', name: 'Old shop', 'disused:shop': 'pet' }),
    node(8, { amenity: 'veterinary' })
  ], city);
  assert.equal(rows[0].district, 'Paris 11e');
  assert.notEqual(rows[0].slug, rows[1].slug);
  assert.match(rows[1].review_reason, /possible_duplicate/);
  assert.equal(rows[2].is_active, false);
  assert.equal(rows[3].is_active, false);
  assert.match(rows[3].review_reason, /missing_name/);
});

test('London: UK phones, outward-code districts and clean slugs', () => {
  const london = { name: 'London', country_code: 'GB', country_name: 'United Kingdom', language: 'en' };
  assert.equal(phoneE164('020 7946 0018', 'GB'), '+442079460018');
  assert.equal(phoneE164('+44 20 7946 0018', 'GB'), '+442079460018');
  const [vet] = normalize([node(9, { amenity: 'veterinary', name: 'Camden Vets', 'addr:postcode': 'NW1 8NH', phone: '020 7946 0018' }, 51.54, -0.14)], london);
  assert.equal(vet.district, 'NW1');
  assert.equal(vet.slug, 'camden-vets-nw18nh');
  assert.equal(vet.phone, '+442079460018');
  const [park] = normalize([node(10, { leisure: 'dog_park' }, 51.5, -0.1)], london);
  assert.equal(park.name, 'Dog park');
  assert.equal(slugify('Véto', '75011'), 'veto-75011');
});

test('bbox queries for big cities', () => {
  const q = overpassQuery(null, [51.28, -0.51, 51.7, 0.34]);
  assert.ok(q.includes('["amenity"="veterinary"](51.28,-0.51,51.7,0.34)'));
  assert.ok(!q.includes('area.a'));
});

test('Spain: phone numbers and Spanish dog-park name', () => {
  const bcn = { name: 'Barcelona', country_code: 'ES', country_name: 'Spain', language: 'es' };
  assert.equal(phoneE164('933 12 34 56', 'ES'), '+34933123456');
  assert.equal(phoneE164('+34 933 12 34 56', 'ES'), '+34933123456');
  assert.equal(normalize([node(11, { leisure: 'dog_park' }, 41.39, 2.17)], bcn)[0].name, 'Parque para perros');
});

test('US: phone numbers and borough as district', () => {
  const ny = { name: 'New York', country_code: 'US', country_name: 'United States', language: 'en' };
  assert.equal(phoneE164('(212) 555-0147', 'US'), '+12125550147');
  assert.equal(phoneE164('+1 212-555-0147', 'US'), '+12125550147');
  const [v] = normalize([node(12, { amenity: 'veterinary', name: 'Park Slope Vet', 'addr:city': 'Brooklyn', 'addr:postcode': '11215' }, 40.67, -73.98)], ny);
  assert.equal(v.district, 'Brooklyn');
  assert.equal(v.slug, 'park-slope-vet-11215');
});

test('world cities: phones, English names for non-Latin scripts, stable slugs', () => {
  assert.equal(phoneE164('030 1234567', 'DE'), '+49301234567');
  assert.equal(phoneE164('06 1234 5678', 'IT'), '+390612345678');
  assert.equal(phoneE164('03-1234-5678', 'JP'), '+81312345678');
  assert.equal(phoneE164('04 123 4567', 'AE'), '+97141234567');
  assert.equal(phoneE164('021 8888 7777', 'IR'), '+982188887777');
  assert.equal(phoneE164('(02) 9123 4567', 'AU'), '+61291234567');
  assert.equal(phoneE164('11 4321 1234', 'AR'), '+541143211234');
  const tokyo = { name: 'Tokyo', country_code: 'JP', language: 'en', name_lang: 'en' };
  const [a, b] = normalize([
    node(123456, { amenity: 'veterinary', name: '渋谷動物病院', 'name:en': 'Shibuya Animal Hospital' }, 35.66, 139.70),
    node(654321, { amenity: 'veterinary', name: '新宿動物病院' }, 35.69, 139.70)], tokyo);
  assert.equal(a.name, 'Shibuya Animal Hospital');
  assert.equal(a.slug, 'shibuya-animal-hospital-23456');
  assert.equal(b.name, '新宿動物病院');
  assert.equal(b.slug, 'vet-54321');
  const tehran = { name: 'Tehran', country_code: 'IR', language: 'fa', name_lang: 'fa' };
  const [c] = normalize([node(777, { amenity: 'veterinary', name: 'Pet Clinic', 'name:fa': 'کلینیک دامپزشکی', 'name:en': 'Pet Clinic' }, 35.7, 51.4)], tehran);
  assert.equal(c.name, 'کلینیک دامپزشکی');
  assert.equal(c.slug, 'pet-clinic-777');
  const paris = { name: 'Paris', country_code: 'FR', language: 'fr' };
  assert.equal(normalize([node(98765, { amenity: 'veterinary', name: 'Gwendog' })], paris)[0].slug, 'gwendog-98765');
});

test('pet-friendly hotel chains are shown as "chain" in Europe only', async () => {
  const { hotelPolicy, overpassQuery } = await import('../scripts/places-core.mjs');
  assert.equal(hotelPolicy({ brand: 'ibis Styles', name: 'ibis Styles Paris Gare' }, 'FR'), 'chain');
  assert.equal(hotelPolicy({ name: 'B&B HOTEL Paris 17 Batignolles' }, 'FR'), 'chain');
  assert.equal(hotelPolicy({ brand: 'ibis' }, 'JP'), 'unknown');
  assert.equal(hotelPolicy({ brand: 'ibis', dogs: 'no' }, 'FR'), 'no');
  assert.equal(hotelPolicy({ brand: 'Novotel' }, 'FR'), 'unknown');
  assert.match(overpassQuery(null, [1, 2, 3, 4]), /\["brand"~"\^\(ibis/);
});
