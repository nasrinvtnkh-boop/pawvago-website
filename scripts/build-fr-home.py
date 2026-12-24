#!/usr/bin/env python3
"""Build fr/index.html: the homepage with its French text in the HTML, so Google sees French.

Source: index.html + the French UI strings in i18n/fr.js and languages.js (the same ones the
language picker uses). Run after editing index.html or the translations:
    python3 scripts/build-fr-home.py
Strings without a French translation stay in English and are listed at the end.
"""
import json, os, re, sys
from bs4 import BeautifulSoup, Comment, NavigableString

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
read = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

def obj_after(src, marker):
    i = src.index(marker) + len(marker)
    return json.JSONDecoder().raw_decode(src[i:])[0]

fr = obj_after(read('i18n/fr.js'), '["fr"]=')['t']
lang_js = read('languages.js')
dicts = obj_after(lang_js, 'const dict=')
for en, tr in zip(dicts['en'], dicts['fr']):
    fr.setdefault(en, tr)
norm = lambda s: re.sub(r'\s+', ' ', s).strip()
FR = {norm(k): v for k, v in fr.items()}

html = read('index.html')
soup = BeautifulSoup(html, 'html.parser')
IGNORED = {'script', 'style', 'svg', 'code', 'pre', 'textarea'}
missing = set()

def translate(text):
    key = norm(text)
    if not key or not re.search(r'[A-Za-z]', key):
        return None
    if key in FR:
        lead = text[:len(text) - len(text.lstrip())]
        trail = text[len(text.rstrip()):]
        return lead + FR[key] + trail
    missing.add(key)
    return None

for node in soup.find_all(string=True):
    if isinstance(node, Comment) or not isinstance(node, NavigableString):
        continue
    if any(p.name in IGNORED for p in node.parents) or node.find_parent(class_='brand') or node.find_parent(id='pvLanguage'):
        continue
    out = translate(str(node))
    if out is not None:
        node.replace_with(out)

for el in soup.find_all(True):
    if el.name in IGNORED or el.find_parent(IGNORED):
        continue
    for attr in ('placeholder', 'aria-label', 'title', 'alt'):
        if el.has_attr(attr):
            out = translate(el[attr])
            if out is not None:
                el[attr] = out

# Hero title is split over a <br>: set it from the picker's French strings.
h1 = soup.select_one('.hero h1')
if h1:
    i = dicts['en'].index(next(s for s in dicts['en'] if s.startswith('Travel the world')))
    h1.clear()
    h1.append(dicts['fr'][i]); h1.append(soup.new_tag('br'))
    span = soup.new_tag('span'); span.string = dicts['fr'][i + 1]; h1.append(span)

# Head: language, canonical, hreflang, French title and description.
soup.html['lang'] = 'fr'
soup.html['data-page-lang'] = 'fr'
soup.title.string = 'Voyager avec son chien ou son chat : planificateur | PawVago'
desc = soup.find('meta', attrs={'name': 'description'})
desc['content'] = ("Planifiez un voyage avec votre chien ou votre chat : règles des compagnies en cabine et en soute, taille du sac, "
                   "formalités par pays et liste de documents.")
for prop, val in (('og:title', soup.title.string), ('og:description', desc['content']), ('og:url', 'https://www.pawvago.com/fr/')):
    tag = soup.find('meta', attrs={'property': prop})
    if tag: tag['content'] = val
# The WebPage entity describes this French page; the organisation and site entities are shared.
ld = soup.find('script', type='application/ld+json')
graph = json.loads(ld.string)
for node in graph['@graph']:
    if node['@type'] == 'WebPage':
        node.update({'@id': 'https://www.pawvago.com/fr/#webpage', 'url': 'https://www.pawvago.com/fr/',
                     'name': soup.title.string, 'description': desc['content'], 'inLanguage': 'fr'})
ld.string.replace_with(json.dumps(graph, ensure_ascii=False))
soup.find('link', rel='canonical')['href'] = 'https://www.pawvago.com/fr/'
for link in soup.find_all('link', rel='alternate'):
    link.decompose()
anchor = soup.find('link', rel='canonical')
for hl, href in (('en', 'https://www.pawvago.com/'), ('fr', 'https://www.pawvago.com/fr/'), ('x-default', 'https://www.pawvago.com/')):
    tag = soup.new_tag('link', rel='alternate', hreflang=hl, href=href)
    anchor.insert_after(tag)

# Links: French airline pages; relative asset paths become absolute (the page lives in /fr/).
for a in soup.find_all('a', href=True):
    if a['href'] == '/airlines':
        a['href'] = '/fr/compagnies-aeriennes'
    elif a['href'] == '/pet-friendly-airlines':
        a['href'] = '/fr/compagnies-aeriennes-animaux'
    elif a['href'] == '/which-airlines-take-my-pet':
        a['href'] = '/fr/quelle-compagnie-accepte-mon-animal'
    elif a['href'] == '/airline-pet-carrier-size':
        a['href'] = '/fr/taille-sac-animal-avion'
    elif a['href'] == '/guides':
        a['href'] = '/fr/guides'
    elif a['href'] == '/privacy':
        a['href'] = '/confidentialite'
        a.string = 'Confidentialité'
for el in soup.find_all(['link', 'script', 'img', 'source', 'a']):
    for attr in ('href', 'src', 'srcset'):
        v = el.get(attr)
        if v and not re.match(r'^(https?:|//|/|#|mailto:|tel:|data:)', v):
            el[attr] = '/' + v

out = '<!-- Generated by scripts/build-fr-home.py from index.html: do not edit by hand. -->\n' + str(soup)
os.makedirs(os.path.join(ROOT, 'fr'), exist_ok=True)
open(os.path.join(ROOT, 'fr', 'index.html'), 'w', encoding='utf-8').write(out)
print(f'fr/index.html written. {len(missing)} strings without a French translation.')
if '--missing' in sys.argv:
    for m in sorted(missing): print('  -', m[:120])
