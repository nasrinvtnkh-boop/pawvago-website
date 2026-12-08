/* PawVago breed profile: the ONE place that recognises a breed and flags it as short-nosed
   (brachycephalic). Every planner (homepage, dashboard, rail/road) calls this module.

   This module only classifies the breed. It never decides acceptance: each airline, rail,
   bus or ferry operator publishes its own list, and those per-operator lists stay in the
   policy data with their official sources. */
(function (root) {
  'use strict';

  // Canonical breed -> names users type (English, French, Persian). Matching is on whole words.
  const SHORT_NOSED = {
    dog: {
      'Shih Tzu': ['shih tzu', 'shihtzu', 'shih-tzu', 'شیتزو', 'شیه تزو'],
      'Pug': ['pug', 'carlin', 'mops', 'پاگ'],
      'French Bulldog': ['french bulldog', 'bouledogue francais', 'frenchie', 'فرنچ بولداگ'],
      'English Bulldog': ['english bulldog', 'british bulldog', 'bouledogue anglais', 'bulldog anglais'],
      'Bulldog': ['bulldog', 'bouledogue', 'american bulldog', 'بولداگ'],
      'Boston Terrier': ['boston terrier', 'بوستون تریر'],
      'Boxer': ['boxer', 'باکسر'],
      'Pekingese': ['pekingese', 'pekinese', 'pekinois', 'پکنیز'],
      'Lhasa Apso': ['lhasa apso', 'lhasa'],
      'Cavalier King Charles Spaniel': ['cavalier king charles', 'king charles', 'cavalier'],
      'Japanese Chin': ['japanese chin', 'epagneul japonais'],
      'Brussels Griffon': ['brussels griffon', 'griffon bruxellois', 'griffon belge', 'petit brabancon'],
      'Affenpinscher': ['affenpinscher'],
      'Tibetan Spaniel': ['tibetan spaniel', 'epagneul tibetain'],
      'Chow Chow': ['chow chow', 'chowchow'],
      'Shar Pei': ['shar pei', 'sharpei', 'shar-pei'],
      'Bullmastiff': ['bullmastiff', 'bull mastiff'],
      'English Mastiff': ['english mastiff', 'mastiff anglais', 'mastiff'],
      'Neapolitan Mastiff': ['neapolitan mastiff', 'mastino napoletano'],
      'Dogue de Bordeaux': ['dogue de bordeaux', 'french mastiff'],
      'Cane Corso': ['cane corso'],
      'Staffordshire Bull Terrier': ['staffordshire bull terrier', 'staffie', 'staffy'],
      'American Bully': ['american bully']
    },
    cat: {
      'Persian': ['persian', 'persan', 'پرشین', 'ایرانی'],
      'Exotic Shorthair': ['exotic shorthair', 'exotic short hair', 'exotic', 'exotique'],
      'Himalayan': ['himalayan', 'himalayen', 'هیمالیایی'],
      'Burmese': ['burmese'],
      'British Shorthair': ['british shorthair', 'british short hair', 'british'],
      'Scottish Fold': ['scottish fold', 'اسکاتیش فولد']
    }
  };

  // Risks that apply to every short-nosed animal, whatever the transport. Operators add their own rules on top.
  const RISKS = ['breathing', 'heat'];

  const normalize = value => ' ' + String(value || '')
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .toLowerCase().replace(/[-_/.,()]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';

  const speciesOf = value => {
    const s = String(value || '').toLowerCase();
    if (s.startsWith('cat') || s === 'chat' || s === 'گربه') return 'cat';
    if (s.startsWith('dog') || s === 'chien' || s === 'سگ') return 'dog';
    return s;
  };

  // Longest alias first, so "french bulldog" wins over "bulldog".
  const index = {};
  for (const [species, breeds] of Object.entries(SHORT_NOSED)) {
    index[species] = Object.entries(breeds)
      .flatMap(([name, aliases]) => [name, ...aliases].map(alias => ({name, alias: normalize(alias)})))
      .sort((a, b) => b.alias.length - a.alias.length);
  }
  // Breeds whose names contain a short-nosed alias but are not short-nosed.
  const NOT_SHORT_NOSED = [' tibetan mastiff ', ' pyrenean mastiff ', ' spanish mastiff ', ' puggle ', ' boxerdoodle '];

  function classify(species, breed) {
    const sp = speciesOf(species);
    const text = normalize(breed);
    const known = text.trim().length > 0;
    const base = {species: sp, breedKnown: known, brachycephalic: false, canonical: null, risks: []};
    if (!known || !index[sp] || NOT_SHORT_NOSED.some(x => text.includes(x))) return base;
    const hit = index[sp].find(entry => text.includes(entry.alias));
    return hit ? {...base, brachycephalic: true, canonical: hit.name, risks: RISKS.slice()} : base;
  }

  const isBrachycephalic = (species, breed) => classify(species, breed).brachycephalic;

  // Per-operator lists (airline "restricted_breeds", etc.) are matched with the same rules.
  function inList(breed, list) {
    const text = normalize(breed);
    if (!text.trim()) return false;
    return (list || []).some(name => {
      const alias = normalize(name);
      return alias.trim() && text.includes(alias);
    });
  }

  const api = Object.freeze({classify, isBrachycephalic, inList, normalize, speciesOf,
    breeds: species => Object.keys(SHORT_NOSED[speciesOf(species)] || {})});
  root.PawVagoBreeds = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
