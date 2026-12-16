"""Add countries that were missing from PawVago (2026-12-12 batch): snapshot records + destination guides.
English rules come from official government sources (see each record's source / extra_sources);
French text and titles are translations of the same rules. Run from the repo root."""
import json

T = '2026-12-12'
new = json.load(open('scripts/new-countries-2026-12-12.json', encoding='utf-8'))
fr = json.load(open('scripts/new-countries-2026-12-12.fr.json', encoding='utf-8'))
snap = json.load(open('data/pet-policy-snapshot.json', encoding='utf-8'))
guides = json.load(open('data/destination-guides.json', encoding='utf-8'))
have = {c['code'] for c in snap['countries']}
gh = {c['code'] for c in guides['countries']}
for c in new:
    code = c['code']
    assert code not in have and code not in gh, code
    pe = {'source': c['source'], 'checklist': c['checklist'], 'reviewed_on': T}
    if c['extra_sources']:
        pe['extra_sources'] = c['extra_sources']
    snap['countries'].append({'code': code, 'name': c['name'], 'region': c['region'], 'pet_entry': pe})
    f = fr[code]
    assert len(f['rules']) == len(c['checklist']), code
    src2 = (c['extra_sources'] or [None])[0]
    rules = []
    for en, (t_en, t_fr, txt) in zip(c['checklist'], f['rules']):
        r = {'title_en': t_en, 'title_fr': t_fr, 'en': en, 'fr': txt, 'source': c['source']}
        if src2:
            r['source2'] = src2
        rules.append(r)
    guides['countries'].append({'code': code, 'slug': f['slug'], 'slug_fr': f['slug_fr'], 'name_en': f['name_en'], 'name_fr': f['name_fr'],
                                'fr_prep': f['fr_prep'], 'system': 'OTHER', 'cities': [], 'answer_en': f['answer_en'], 'answer_fr': f['answer_fr'],
                                'rules': rules, 'reviewed_on': T})
snap['reviewed_on'] = max(snap['reviewed_on'], T)
with open('data/pet-policy-snapshot.json', 'w', encoding='utf-8') as fh:
    json.dump(snap, fh, ensure_ascii=False, indent=2); fh.write('\n')
with open('data/destination-guides.json', 'w', encoding='utf-8') as fh:
    json.dump(guides, fh, ensure_ascii=False, indent=1); fh.write('\n')
print('added', len(new))
