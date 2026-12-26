import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { collectSources } from '../scripts/policy-monitor-core.mjs';

const load = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const policy = load('data/pet-policy-snapshot.json');
const guides = load('data/destination-guides.json');
const monitored = new Map(collectSources(policy).map(s => [s.url, s.owners]));
const repaired = [
  ['country:TZ', 'https://assets.publishing.service.gov.uk/media/66d9ada4561701fa1c214e7a/3129NFG.pdf'],
  ['country:TZ', 'https://www.gov.uk/export-health-certificates/export-cats-and-dogs-to-tanzania-certificate-3129'],
  ['country:BZ', 'https://baha.org.bz/wp-content/uploads/2021/03/BAHA-pet_import-application-process.pdf'],
  ['country:BZ', 'https://baha.org.bz/wp-content/uploads/2023/01/DOGS-AND-CATS-REVISED-2023.pdf'],
  ['country:NC', 'https://davar.gouv.nc/sites/default/files/atoms/files/protocole_specifique_pour_limportation_en_nouvelle-caledonie_de_chiens_en_provenance_de_pays_approuves_par_lautorite_competente_caledonienne_ou_le_risque_de_rage_est_negligeable.pdf'],
  ['country:NC', 'https://davar.gouv.nc/importations-exportations-importations-animaux-et-produits-animaux/les-chiens-et-chats'],
  ['country:UA', 'https://dpss.gov.ua/mizhnarodne-spivrobitnictv/veterinariya-ta-bezpechnist/sertifikati-na-import-v-ukrayinu/zrazki-sertifikativ'],
  ['country:SA', 'https://naama.sa/en/services/details/73d691ac-c9c6-4cb7-9b44-7d210757df76'],
  ['SQ', 'https://www.singaporeair.com/en_UK/sg/travel-info/special-assistance/travelling-with-pets/'],
  ['TB', 'https://www.tuifly.be/en/faq/pets/what-are-conditions-transporting-pets-baggage-compartment'],
  ['country:BZ', 'https://baha.org.bz/animal-health/'],
];

test('repaired official sources are monitored for the intended records', () => {
  for (const [owner,url] of repaired) assert.ok(monitored.get(url)?.includes(owner), owner+' '+url);
  for (const retired of [
    'https://assets.publishing.service.gov.uk/media/654259d9d36c91000d935baf/3129NFG.pdf',
    'https://baha.org.bz/?p=398',
    'https://davar.gouv.nc/sites/default/files/atoms/files/protocole_chiens_-_pays_ou_le_risque_est_negligeable.pdf',
    'https://dpss.gov.ua/mizhnarodne-spivrobitnictv/veterinariya-ta-bezpechnist/sertifikati-na-import-v-ukrayin',
    'https://www.mewa.gov.sa/en/InformationCenter/DocsCenter/RulesLibrary/Docs/Pet%20import%20mechanism.pdf',
    'https://www.singaporeair.com/fr_FR/fr/travel-info/special-assistance/travelling-with-pets/',
    'https://www.tuifly.be/nl/faq/huisdieren/mag-ik-mijn-hond-kat-meenemen',
  ]) {
    assert.ok(!monitored.has(retired), retired);
    assert.ok(!JSON.stringify(guides).includes('"'+retired+'"'), retired);
  }
});

test('public destination guides cite the scoped official sources', () => {
  const b = guides.countries.find(c => c.code === 'BZ');
  assert.equal(b.rules[0].source, repaired[2][1]);
  assert.equal(b.rules[1].source, repaired[3][1]);
  const tz = guides.countries.find(c => c.code === 'TZ');
  const uk = tz.rules.find(r => r.title_en === 'Other vaccines');
  assert.equal(uk.source2, repaired[0][1]);
  assert.match(uk.en, /UK guidance/);
});

test('TUI fly Belgium corrected hold height is reflected in all notes, cabin unchanged', () => {
  const tb = policy.airlines.find(a => a.id === 'TB');
  assert.deepEqual(tb.hold.dimensions_cm, [121,81,86]);
  assert.deepEqual(tb.dimensions_cm,[50,35,30]);
  assert.equal(tb.cabin_max_kg,8);
  assert.match(tb.hold.notes,/121 × 81 × 86/);
  assert.match(tb.notes,/121 × 81 × 86/);
  assert.match(tb.notes_fa,/۱۲۱ × ۸۱ × ۸۶/);
  assert.equal(tb.hold.snub_nosed_restricted,true);
});
