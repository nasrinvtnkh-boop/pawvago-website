// Server-rendered pet places directory: /places/:city[/:category[/:slug]].
// Public data only (service_providers where is_active). Data © OpenStreetMap contributors (ODbL) + businesses.

const SB = 'https://zlwxnycvdihxnfsoobjl.supabase.co';
const ANON = 'sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
const SITE = 'https://www.pawvago.com';
// Keep in sync with data/places-cities.json (tests/places-page.test.mjs checks this).
// Inlined: Vercel bundles api/*.js as CommonJS, so file URLs relative to the module do not work here.
export const CITIES = {
  paris: { name: 'Paris', country_code: 'FR', country_name: 'France', language: 'fr', center: [48.8566, 2.3522], zoom: 12 },
  london: { name: 'London', country_code: 'GB', country_name: 'United Kingdom', language: 'en', center: [51.5072, -0.1276], zoom: 11 },
  barcelona: { name: 'Barcelona', country_code: 'ES', country_name: 'Spain', language: 'es', center: [41.3874, 2.1686], zoom: 12 },
  madrid: { name: 'Madrid', country_code: 'ES', country_name: 'Spain', language: 'es', center: [40.4168, -3.7038], zoom: 12 },
  'new-york': { name: 'New York', country_code: 'US', country_name: 'United States', language: 'en', center: [40.705, -73.98], zoom: 11 },
  'los-angeles': { name: 'Los Angeles', country_code: 'US', country_name: 'United States', language: 'en', center: [34.02, -118.41], zoom: 11 },
  chicago: { name: 'Chicago', country_code: 'US', country_name: 'United States', language: 'en', center: [41.835, -87.73], zoom: 11 },
  houston: { name: 'Houston', country_code: 'US', country_name: 'United States', language: 'en', center: [29.815, -95.405], zoom: 11 },
  miami: { name: 'Miami', country_code: 'US', country_name: 'United States', language: 'en', center: [25.78, -80.22], zoom: 11 },
  'san-francisco': { name: 'San Francisco', country_code: 'US', country_name: 'United States', language: 'en', center: [37.765, -122.435], zoom: 11 },
  seattle: { name: 'Seattle', country_code: 'US', country_name: 'United States', language: 'en', center: [47.615, -122.34], zoom: 11 },
  boston: { name: 'Boston', country_code: 'US', country_name: 'United States', language: 'en', center: [42.31, -71.09], zoom: 11 },
  washington: { name: 'Washington', country_code: 'US', country_name: 'United States', language: 'en', center: [38.895, -77.015], zoom: 11 },
  'las-vegas': { name: 'Las Vegas', country_code: 'US', country_name: 'United States', language: 'en', center: [36.195, -115.205], zoom: 11 },
  dallas: { name: 'Dallas', country_code: 'US', country_name: 'United States', language: 'en', center: [32.82, -96.77], zoom: 11 },
  atlanta: { name: 'Atlanta', country_code: 'US', country_name: 'United States', language: 'en', center: [33.765, -84.42], zoom: 11 },
  'san-diego': { name: 'San Diego', country_code: 'US', country_name: 'United States', language: 'en', center: [32.82, -117.095], zoom: 11 },
  philadelphia: { name: 'Philadelphia', country_code: 'US', country_name: 'United States', language: 'en', center: [40.005, -75.12], zoom: 11 },
  orlando: { name: 'Orlando', country_code: 'US', country_name: 'United States', language: 'en', center: [28.485, -81.37], zoom: 11 },
  berlin: { name: 'Berlin', country_code: 'DE', country_name: 'Germany', language: 'en', center: [52.52, 13.405], zoom: 11 },
  munich: { name: 'Munich', country_code: 'DE', country_name: 'Germany', language: 'en', center: [48.137, 11.575], zoom: 12 },
  hamburg: { name: 'Hamburg', country_code: 'DE', country_name: 'Germany', language: 'en', center: [53.55, 9.99], zoom: 11 },
  amsterdam: { name: 'Amsterdam', country_code: 'NL', country_name: 'Netherlands', language: 'en', center: [52.37, 4.9], zoom: 12 },
  brussels: { name: 'Brussels', country_code: 'BE', country_name: 'Belgium', language: 'fr', center: [50.85, 4.35], zoom: 12 },
  rome: { name: 'Rome', country_code: 'IT', country_name: 'Italy', language: 'en', center: [41.9, 12.5], zoom: 11 },
  milan: { name: 'Milan', country_code: 'IT', country_name: 'Italy', language: 'en', center: [45.464, 9.19], zoom: 12 },
  lisbon: { name: 'Lisbon', country_code: 'PT', country_name: 'Portugal', language: 'en', center: [38.72, -9.14], zoom: 12 },
  vienna: { name: 'Vienna', country_code: 'AT', country_name: 'Austria', language: 'en', center: [48.21, 16.37], zoom: 12 },
  zurich: { name: 'Zurich', country_code: 'CH', country_name: 'Switzerland', language: 'en', center: [47.37, 8.54], zoom: 12 },
  geneva: { name: 'Geneva', country_code: 'CH', country_name: 'Switzerland', language: 'fr', center: [46.2, 6.14], zoom: 12 },
  prague: { name: 'Prague', country_code: 'CZ', country_name: 'Czechia', language: 'en', center: [50.08, 14.44], zoom: 12 },
  copenhagen: { name: 'Copenhagen', country_code: 'DK', country_name: 'Denmark', language: 'en', center: [55.68, 12.57], zoom: 12 },
  stockholm: { name: 'Stockholm', country_code: 'SE', country_name: 'Sweden', language: 'en', center: [59.33, 18.07], zoom: 12 },
  dublin: { name: 'Dublin', country_code: 'IE', country_name: 'Ireland', language: 'en', center: [53.35, -6.26], zoom: 12 },
  lyon: { name: 'Lyon', country_code: 'FR', country_name: 'France', language: 'fr', center: [45.76, 4.84], zoom: 12 },
  marseille: { name: 'Marseille', country_code: 'FR', country_name: 'France', language: 'fr', center: [43.3, 5.37], zoom: 12 },
  nice: { name: 'Nice', country_code: 'FR', country_name: 'France', language: 'fr', center: [43.7, 7.27], zoom: 12 },
  nantes: { name: 'Nantes', country_code: 'FR', country_name: 'France', language: 'fr', center: [47.218, -1.554], zoom: 12 },
  toulouse: { name: 'Toulouse', country_code: 'FR', country_name: 'France', language: 'fr', center: [43.604, 1.444], zoom: 12 },
  bordeaux: { name: 'Bordeaux', country_code: 'FR', country_name: 'France', language: 'fr', center: [44.838, -0.579], zoom: 12 },
  lille: { name: 'Lille', country_code: 'FR', country_name: 'France', language: 'fr', center: [50.629, 3.057], zoom: 12 },
  strasbourg: { name: 'Strasbourg', country_code: 'FR', country_name: 'France', language: 'fr', center: [48.573, 7.752], zoom: 12 },
  montpellier: { name: 'Montpellier', country_code: 'FR', country_name: 'France', language: 'fr', center: [43.611, 3.877], zoom: 12 },
  rennes: { name: 'Rennes', country_code: 'FR', country_name: 'France', language: 'fr', center: [48.111, -1.68], zoom: 12 },
  athens: { name: 'Athens', country_code: 'GR', country_name: 'Greece', language: 'en', center: [37.98, 23.73], zoom: 12 },
  istanbul: { name: 'Istanbul', country_code: 'TR', country_name: 'Türkiye', language: 'en', center: [41.01, 28.98], zoom: 11 },
  tokyo: { name: 'Tokyo', country_code: 'JP', country_name: 'Japan', language: 'en', center: [35.68, 139.69], zoom: 11 },
  osaka: { name: 'Osaka', country_code: 'JP', country_name: 'Japan', language: 'en', center: [34.69, 135.5], zoom: 12 },
  beijing: { name: 'Beijing', country_code: 'CN', country_name: 'China', language: 'en', center: [39.9, 116.4], zoom: 11 },
  shanghai: { name: 'Shanghai', country_code: 'CN', country_name: 'China', language: 'en', center: [31.23, 121.47], zoom: 11 },
  shenzhen: { name: 'Shenzhen', country_code: 'CN', country_name: 'China', language: 'en', center: [22.54, 114.06], zoom: 11 },
  guangzhou: { name: 'Guangzhou', country_code: 'CN', country_name: 'China', language: 'en', center: [23.13, 113.26], zoom: 11 },
  'hong-kong': { name: 'Hong Kong', country_code: 'HK', country_name: 'Hong Kong', language: 'en', center: [22.32, 114.17], zoom: 11 },
  dubai: { name: 'Dubai', country_code: 'AE', country_name: 'United Arab Emirates', language: 'en', center: [25.2, 55.27], zoom: 11 },
  'abu-dhabi': { name: 'Abu Dhabi', country_code: 'AE', country_name: 'United Arab Emirates', language: 'en', center: [24.45, 54.38], zoom: 11 },
  sharjah: { name: 'Sharjah', country_code: 'AE', country_name: 'United Arab Emirates', language: 'en', center: [25.34, 55.42], zoom: 12 },
  'kuwait-city': { name: 'Kuwait City', country_code: 'KW', country_name: 'Kuwait', language: 'en', center: [29.33, 47.98], zoom: 11 },
  doha: { name: 'Doha', country_code: 'QA', country_name: 'Qatar', language: 'en', center: [25.29, 51.53], zoom: 11 },
  tehran: { name: 'Tehran', country_code: 'IR', country_name: 'Iran', language: 'fa', center: [35.69, 51.39], zoom: 11 },
  sydney: { name: 'Sydney', country_code: 'AU', country_name: 'Australia', language: 'en', center: [-33.87, 151.21], zoom: 11 },
  melbourne: { name: 'Melbourne', country_code: 'AU', country_name: 'Australia', language: 'en', center: [-37.81, 144.96], zoom: 11 },
  brisbane: { name: 'Brisbane', country_code: 'AU', country_name: 'Australia', language: 'en', center: [-27.47, 153.03], zoom: 11 },
  perth: { name: 'Perth', country_code: 'AU', country_name: 'Australia', language: 'en', center: [-31.95, 115.86], zoom: 11 },
  auckland: { name: 'Auckland', country_code: 'NZ', country_name: 'New Zealand', language: 'en', center: [-36.85, 174.76], zoom: 11 },
  wellington: { name: 'Wellington', country_code: 'NZ', country_name: 'New Zealand', language: 'en', center: [-41.29, 174.78], zoom: 12 },
  'mexico-city': { name: 'Mexico City', country_code: 'MX', country_name: 'Mexico', language: 'es', center: [19.43, -99.13], zoom: 11 },
  cancun: { name: 'Cancún', country_code: 'MX', country_name: 'Mexico', language: 'es', center: [21.16, -86.85], zoom: 12 },
  'sao-paulo': { name: 'São Paulo', country_code: 'BR', country_name: 'Brazil', language: 'en', center: [-23.55, -46.63], zoom: 11 },
  'rio-de-janeiro': { name: 'Rio de Janeiro', country_code: 'BR', country_name: 'Brazil', language: 'en', center: [-22.91, -43.3], zoom: 11 },
  'buenos-aires': { name: 'Buenos Aires', country_code: 'AR', country_name: 'Argentina', language: 'es', center: [-34.6, -58.44], zoom: 11 },
  santiago: { name: 'Santiago', country_code: 'CL', country_name: 'Chile', language: 'es', center: [-33.45, -70.65], zoom: 11 },
  bogota: { name: 'Bogotá', country_code: 'CO', country_name: 'Colombia', language: 'es', center: [4.65, -74.08], zoom: 11 },
  lima: { name: 'Lima', country_code: 'PE', country_name: 'Peru', language: 'es', center: [-12.07, -77.03], zoom: 11 }
};

const CATS = ['vet', 'pet_shop', 'grooming', 'boarding', 'hotel', 'dog_park', 'pet_sitter', 'pet_taxi'];
const SPECIES = ['dog', 'cat', 'bird', 'small_mammal', 'reptile', 'fish', 'horse'];
const LANGS = ['fr', 'en', 'es', 'fa'];

// A change to the directory lists, independent of the verification date of any business.
export const DIRECTORY_SEARCH_UPDATED = '2027-01-01';
export const searchableList = count => count > 1;
const T = {
  fr: {
    find: 'Nom, rue ou quartier', byName: 'Rechercher par nom', results: 'Résultats',
    nearby: (c, n, shops) => `Trouvez sur la carte ${n} ${shops ? 'animaleries' : 'vétérinaires'} à ${c} et aux alentours. Recherchez par nom ou par rue.`,
    catDesc: {
      vet: (c, n) => `${n} vétérinaires à ${c} pour chiens, chats et NAC, sur la carte.`,
      pet_shop: (c, n) => `${n} animaleries à ${c} : nourriture, accessoires et soins pour chiens, chats et autres animaux, sur la carte.`,
      grooming: (c, n) => `${n} toiletteurs pour chiens et chats à ${c}, sur la carte.`,
      boarding: (c, n) => `${n} pensions et gardes pour animaux à ${c} : où faire garder votre chien ou votre chat pendant le voyage.`,
      hotel: (c, n) => `${n} hôtels qui acceptent les animaux à ${c}, avec leur politique chiens et chats et la carte.`,
      dog_park: (c, n) => `${n} espaces canins et parcs à chiens à ${c}, sur la carte.`
    },
    placeDesc: (name, one, where, sp, has, hours, street) => `${name}, ${one.toLowerCase()} à ${where}.${hours ? ` ${hours}.` : ''}${has.length ? ` ${has.join(', ')} et itinéraire.` : street ? ' Adresse et itinéraire.' : ' Carte et itinéraire.'}${sp ? ` Animaux : ${sp.toLowerCase()}.` : ''}`,
    hasWords: { phone: 'Téléphone', site: 'site web', hours: 'horaires' },
    cat: { vet: 'Vétérinaires', pet_shop: 'Animaleries', grooming: 'Toiletteurs', boarding: 'Pensions pour animaux', hotel: 'Hôtels acceptant les animaux', dog_park: 'Espaces canins', pet_sitter: 'Pet-sitters', pet_taxi: 'Taxis animaliers' },
    one: { vet: 'Vétérinaire', pet_shop: 'Animalerie', grooming: 'Toiletteur', boarding: 'Pension pour animaux', hotel: 'Hôtel', dog_park: 'Espace canin', pet_sitter: 'Pet-sitter', pet_taxi: 'Taxi animalier' },
    sp: { dog: 'Chiens', cat: 'Chats', bird: 'Oiseaux', small_mammal: 'Petits mammifères (NAC)', reptile: 'Reptiles', fish: 'Poissons', horse: 'Chevaux' },
    cityTitle: c => `${c} avec son animal : vétérinaires, animaleries, hôtels et pensions`,
    cityDesc: (c, n) => `${n} adresses pour chiens, chats, oiseaux et NAC à ${c} : vétérinaires, animaleries, toiletteurs, pensions et hôtels qui acceptent les animaux.`,
    catTitle: (k, c) => `${k} à ${c}`,
    all: 'Tout', species: 'Animal', places: 'adresses', map: 'Carte', list: 'Liste', call: 'Appeler', site: 'Site web', directions: 'Itinéraire',
    hours: 'Horaires', address: 'Adresse', accepts: 'Animaux acceptés', notStated: 'Non précisé — appelez avant de venir',
    policy: { yes: 'Animaux acceptés', leashed: 'Chiens acceptés en laisse', chain: 'Animaux généralement acceptés par la chaîne (supplément), à confirmer avec l’hôtel', unknown: 'Politique non confirmée', no: 'Animaux non acceptés' },
    claimQ: 'Cet établissement est à vous ?', claimP: 'Complétez votre fiche gratuitement : photos, horaires, animaux acceptés.', claimBtn: 'Revendiquer cette fiche',
    fixQ: 'Une information est fausse ?', fixBtn: 'Signaler une correction',
    badgeQ: 'Vous êtes l’établissement ? Affichez votre fiche sur votre site', badgeP: 'Copiez ce code dans votre site pour montrer que vous êtes sur PawVago :',
    suggestQ: 'Vous connaissez une adresse qui manque ?', suggestBtn: 'Proposer un lieu',
    name: 'Nom', yourName: 'Votre nom', role: 'Votre fonction', proof: 'Comment pouvons-nous vérifier ? (e-mail pro, téléphone…)', note: 'Votre message', send: 'Envoyer',
    signIn: 'Connectez-vous à PawVago pour envoyer ce formulaire.', signInBtn: 'Se connecter', thanks: 'Merci ! Nous vérifions et revenons vers vous.', error: 'Envoi impossible. Réessayez plus tard.',
    source: 'Données : © les contributeurs d’OpenStreetMap et les établissements.', checked: 'Vérifié', updated: 'Mis à jour',
    back: 'Tous les lieux', home: 'Accueil', none: 'Aucune adresse pour ce filtre.', category: 'Catégorie', petsTitle: 'Pour quels animaux ?'
  },
  en: {
    find: 'Name, street or area', byName: 'Search by name', results: 'Results',
    nearby: (c, n, shops) => `Find ${n} ${shops ? 'pet shops' : 'vets'} in and around ${c} on the map. Search by name or street.`,
    catDesc: {
      vet: (c, n) => `${n} vets in ${c} for dogs, cats and exotic pets, on the map.`,
      pet_shop: (c, n) => `${n} pet shops in ${c}: food, accessories and care for dogs, cats and other pets, on the map.`,
      grooming: (c, n) => `${n} dog and cat groomers in ${c}, on the map.`,
      boarding: (c, n) => `${n} pet boarding places in ${c}: where to leave your dog or cat while you travel.`,
      hotel: (c, n) => `${n} pet-friendly hotels in ${c}, with their dog and cat policy and the map.`,
      dog_park: (c, n) => `${n} dog parks and off-leash areas in ${c}, on the map.`
    },
    placeDesc: (name, one, where, sp, has, hours, street) => `${name}, ${one.toLowerCase()} in ${where}.${hours ? ` ${hours}.` : ''}${has.length ? ` ${has.join(', ')} and directions.` : street ? ' Address and directions.' : ' Map and directions.'}${sp ? ` Pets: ${sp.toLowerCase()}.` : ''}`,
    hasWords: { phone: 'Phone', site: 'website', hours: 'opening hours' },
    cat: { vet: 'Vets', pet_shop: 'Pet shops', grooming: 'Groomers', boarding: 'Pet boarding', hotel: 'Pet-friendly hotels', dog_park: 'Dog parks', pet_sitter: 'Pet sitters', pet_taxi: 'Pet taxis' },
    one: { vet: 'Vet', pet_shop: 'Pet shop', grooming: 'Groomer', boarding: 'Pet boarding', hotel: 'Hotel', dog_park: 'Dog park', pet_sitter: 'Pet sitter', pet_taxi: 'Pet taxi' },
    sp: { dog: 'Dogs', cat: 'Cats', bird: 'Birds', small_mammal: 'Small mammals', reptile: 'Reptiles', fish: 'Fish', horse: 'Horses' },
    cityTitle: c => `${c} with your pet: vets, pet shops, hotels and boarding`,
    cityDesc: (c, n) => `${n} places for dogs, cats, birds and exotic pets in ${c}: vets, pet shops, groomers, boarding and pet-friendly hotels.`,
    catTitle: (k, c) => `${k} in ${c}`,
    all: 'All', species: 'Pet', places: 'places', map: 'Map', list: 'List', call: 'Call', site: 'Website', directions: 'Directions',
    hours: 'Opening hours', address: 'Address', accepts: 'Pets accepted', notStated: 'Not stated — call before you go',
    policy: { yes: 'Pets accepted', leashed: 'Dogs accepted on a leash', chain: 'The chain generally accepts pets (fee), confirm with the hotel', unknown: 'Pet policy not confirmed', no: 'Pets not accepted' },
    claimQ: 'Is this your business?', claimP: 'Complete your listing for free: photos, opening hours, pets you accept.', claimBtn: 'Claim this listing',
    fixQ: 'Something wrong?', fixBtn: 'Suggest a correction',
    badgeQ: 'Is this your business? Show your listing on your website', badgeP: 'Copy this code into your website to show you are on PawVago:',
    suggestQ: 'Know a place that is missing?', suggestBtn: 'Suggest a place',
    name: 'Name', yourName: 'Your name', role: 'Your role', proof: 'How can we verify? (work email, phone…)', note: 'Your message', send: 'Send',
    signIn: 'Sign in to PawVago to send this form.', signInBtn: 'Sign in', thanks: 'Thank you! We will check and get back to you.', error: 'Could not send. Please try again later.',
    source: 'Data: © OpenStreetMap contributors and the businesses.', checked: 'Verified', updated: 'Updated',
    back: 'All places', home: 'Home', none: 'No places for this filter.', category: 'Category', petsTitle: 'Which pets?'
  },
  es: {
    find: 'Nombre, calle o barrio', byName: 'Buscar por nombre', results: 'Resultados',
    nearby: (c, n, shops) => `Encuentra ${n} ${shops ? 'tiendas de mascotas' : 'veterinarios'} en ${c} y alrededores. Busca por nombre o calle en el mapa.`,
    catDesc: {
      vet: (c, n) => `${n} veterinarios en ${c} para perros, gatos y exóticos, en el mapa.`,
      pet_shop: (c, n) => `${n} tiendas de mascotas en ${c}: comida, accesorios y cuidados para perros, gatos y otras mascotas, en el mapa.`,
      grooming: (c, n) => `${n} peluquerías caninas y felinas en ${c}, en el mapa.`,
      boarding: (c, n) => `${n} residencias para mascotas en ${c}: dónde dejar a tu perro o gato mientras viajas.`,
      hotel: (c, n) => `${n} hoteles que admiten mascotas en ${c}, con su política para perros y gatos y el mapa.`,
      dog_park: (c, n) => `${n} parques para perros en ${c}, en el mapa.`
    },
    placeDesc: (name, one, where, sp, has, hours, street) => `${name}, ${one.toLowerCase()} en ${where}.${hours ? ` ${hours}.` : ''}${has.length ? ` ${has.join(', ')} y cómo llegar.` : street ? ' Dirección y cómo llegar.' : ' Mapa y cómo llegar.'}${sp ? ` Mascotas: ${sp.toLowerCase()}.` : ''}`,
    hasWords: { phone: 'Teléfono', site: 'web', hours: 'horario' },
    cat: { vet: 'Veterinarios', pet_shop: 'Tiendas de mascotas', grooming: 'Peluquerías caninas', boarding: 'Residencias para mascotas', hotel: 'Hoteles que admiten mascotas', dog_park: 'Parques para perros', pet_sitter: 'Cuidadores de mascotas', pet_taxi: 'Taxis para mascotas' },
    one: { vet: 'Veterinario', pet_shop: 'Tienda de mascotas', grooming: 'Peluquería canina', boarding: 'Residencia para mascotas', hotel: 'Hotel', dog_park: 'Parque para perros', pet_sitter: 'Cuidador de mascotas', pet_taxi: 'Taxi para mascotas' },
    sp: { dog: 'Perros', cat: 'Gatos', bird: 'Aves', small_mammal: 'Pequeños mamíferos', reptile: 'Reptiles', fish: 'Peces', horse: 'Caballos' },
    cityTitle: c => `${c} con tu mascota: veterinarios, tiendas, hoteles y residencias`,
    cityDesc: (c, n) => `${n} lugares para perros, gatos, aves y mascotas exóticas en ${c}: veterinarios, tiendas, peluquerías, residencias y hoteles que admiten mascotas.`,
    catTitle: (k, c) => `${k} en ${c}`,
    all: 'Todo', species: 'Mascota', places: 'lugares', map: 'Mapa', list: 'Lista', call: 'Llamar', site: 'Web', directions: 'Cómo llegar',
    hours: 'Horario', address: 'Dirección', accepts: 'Mascotas admitidas', notStated: 'No indicado: llama antes de ir',
    policy: { yes: 'Admite mascotas', leashed: 'Admite perros con correa', chain: 'La cadena suele admitir mascotas (suplemento), confírmalo con el hotel', unknown: 'Política no confirmada', no: 'No admite mascotas' },
    claimQ: '¿Es tu negocio?', claimP: 'Completa tu ficha gratis: fotos, horario, mascotas que aceptas.', claimBtn: 'Reclamar esta ficha',
    fixQ: '¿Algo no es correcto?', fixBtn: 'Sugerir una corrección',
    badgeQ: '¿Es su negocio? Muestre su ficha en su sitio web', badgeP: 'Copie este código en su sitio web para mostrar que está en PawVago:',
    suggestQ: '¿Conoces un lugar que falta?', suggestBtn: 'Sugerir un lugar',
    name: 'Nombre', yourName: 'Tu nombre', role: 'Tu cargo', proof: '¿Cómo podemos verificarlo? (email profesional, teléfono…)', note: 'Tu mensaje', send: 'Enviar',
    signIn: 'Inicia sesión en PawVago para enviar este formulario.', signInBtn: 'Iniciar sesión', thanks: '¡Gracias! Lo revisamos y te respondemos.', error: 'No se pudo enviar. Inténtalo más tarde.',
    source: 'Datos: © colaboradores de OpenStreetMap y los propios negocios.', checked: 'Verificado', updated: 'Actualizado',
    back: 'Todos los lugares', home: 'Inicio', none: 'No hay lugares para este filtro.', category: 'Categoría', petsTitle: '¿Para qué mascota?'
  },
  fa: {
    find: 'نام، خیابان یا محله', byName: 'جست‌وجو بر اساس نام', results: 'نتایج',
    nearby: (c, n, shops) => `${n} ${shops ? 'پت‌شاپ' : 'دامپزشک'} در ${c} و اطراف آن را روی نقشه ببینید. با نام یا خیابان جست‌وجو کنید.`,
    catDesc: {
      vet: (c, n) => `${n} دامپزشک در ${c} برای سگ، گربه و حیوانات خاص، روی نقشه.`,
      pet_shop: (c, n) => `${n} پت‌شاپ در ${c}: غذا، لوازم و مراقبت برای سگ، گربه و حیوانات دیگر، روی نقشه.`,
      grooming: (c, n) => `${n} آرایشگاه سگ و گربه در ${c}، روی نقشه.`,
      boarding: (c, n) => `${n} پانسیون حیوانات در ${c}: جایی برای نگه‌داری سگ یا گربه‌تان در سفر.`,
      hotel: (c, n) => `${n} هتل پت‌فرندلی در ${c}، با قوانین پذیرش سگ و گربه و نقشه.`,
      dog_park: (c, n) => `${n} پارک سگ در ${c}، روی نقشه.`
    },
    placeDesc: (name, one, where, sp, has, hours, street) => `${name}، ${one} در ${where}.${hours ? ` ${hours}.` : ''}${has.length ? ` ${has.join('، ')} و مسیریابی.` : street ? ' آدرس و مسیریابی.' : ' نقشه و مسیریابی.'}${sp ? ` حیوانات: ${sp}.` : ''}`,
    hasWords: { phone: 'تلفن', site: 'وب‌سایت', hours: 'ساعت کاری' },
    cat: { vet: 'دامپزشک‌ها', pet_shop: 'پت‌شاپ‌ها', grooming: 'آرایشگاه‌های حیوانات', boarding: 'پانسیون‌ها', hotel: 'هتل‌های پت‌فرندلی', dog_park: 'پارک‌های سگ', pet_sitter: 'پت‌سیترها', pet_taxi: 'تاکسی حیوانات' },
    one: { vet: 'دامپزشک', pet_shop: 'پت‌شاپ', grooming: 'آرایشگاه حیوانات', boarding: 'پانسیون حیوانات', hotel: 'هتل', dog_park: 'پارک سگ', pet_sitter: 'پت‌سیتر', pet_taxi: 'تاکسی حیوانات' },
    sp: { dog: 'سگ', cat: 'گربه', bird: 'پرنده', small_mammal: 'جوندگان و پستانداران کوچک', reptile: 'خزندگان', fish: 'ماهی', horse: 'اسب' },
    cityTitle: c => `${c} با حیوان خانگی: دامپزشک، پت‌شاپ، هتل و پانسیون`,
    cityDesc: (c, n) => `${n} مکان برای سگ، گربه، پرنده و حیوانات خاص در ${c}: دامپزشک، پت‌شاپ، آرایشگاه، پانسیون و هتل‌های پت‌فرندلی.`,
    catTitle: (k, c) => `${k} در ${c}`,
    all: 'همه', species: 'حیوان', places: 'مکان', map: 'نقشه', list: 'فهرست', call: 'تماس', site: 'وب‌سایت', directions: 'مسیریابی',
    hours: 'ساعت کاری', address: 'آدرس', accepts: 'حیوانات پذیرفته‌شده', notStated: 'مشخص نشده؛ قبل از رفتن تماس بگیرید',
    policy: { yes: 'حیوان خانگی پذیرفته می‌شود', leashed: 'سگ با قلاده پذیرفته می‌شود', chain: 'این زنجیره معمولاً حیوان می‌پذیرد (با هزینه)؛ با هتل تأیید کنید', unknown: 'سیاست پذیرش تأیید نشده', no: 'حیوان خانگی پذیرفته نمی‌شود' },
    claimQ: 'این کسب‌وکار مال شماست؟', claimP: 'پروفایلتان را رایگان کامل کنید: عکس، ساعت کاری و حیواناتی که می‌پذیرید.', claimBtn: 'ثبت مالکیت این صفحه',
    fixQ: 'اطلاعات اشتباه است؟', fixBtn: 'پیشنهاد اصلاح',
    badgeQ: 'این کسب‌وکار شماست؟ صفحه‌تان را در سایت خودتان نشان دهید', badgeP: 'این کد را در سایت خود بگذارید تا نشان دهید در PawVago هستید:',
    suggestQ: 'جایی را می‌شناسید که اینجا نیست؟', suggestBtn: 'پیشنهاد یک مکان',
    name: 'نام', yourName: 'نام شما', role: 'سمت شما', proof: 'چطور تأیید کنیم؟ (ایمیل کاری، تلفن…)', note: 'پیام شما', send: 'ارسال',
    signIn: 'برای ارسال این فرم وارد PawVago شوید.', signInBtn: 'ورود', thanks: 'ممنون! بررسی می‌کنیم و خبر می‌دهیم.', error: 'ارسال نشد. بعداً دوباره امتحان کنید.',
    source: 'داده‌ها: © مشارکت‌کنندگان OpenStreetMap و خود کسب‌وکارها.', checked: 'تأییدشده', updated: 'به‌روزرسانی',
    back: 'همه‌ی مکان‌ها', home: 'خانه', none: 'برای این فیلتر مکانی پیدا نشد.', category: 'دسته', petsTitle: 'برای کدام حیوان؟'
  }
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');
const COLS = 'id,name,category,slug,district,address,latitude,longitude,phone,website_url,opening_hours,species,pet_policy,plan,is_claimed,verified_at,description,osm_key,updated_at';

async function load(cityName, filter = '') {
  const url = `${SB}/rest/v1/service_providers?select=${COLS}&city_name=eq.${encodeURIComponent(cityName)}&is_active=eq.true${filter}&order=name.asc&limit=5000`;
  const r = await fetch(url, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('supabase ' + r.status);
  const rank = { featured: 0, founding: 1, free: 2 };
  return (await r.json()).sort((a, b) => (rank[a.plan] ?? 2) - (rank[b.plan] ?? 2));
}

// A place page goes to Google only when it says something useful, or when a business claimed or we verified it.
// Useful = a real name, at least one way to reach it (website, phone or opening hours) AND either a street address
// or two of those contact facts. A name + one phone number + "Paris" as the address is an automatically imported stub:
// it stays on the map and in the city lists, but is noindex and left out of the sitemap.
const GENERIC_NAMES = new Set(['espace canin', 'dog park', 'parque para perros', 'unnamed', 'lieu']);
export const hasStreetAddress = (p, cityName = p.city_name) => {
  const a = String(p.address || '').trim();
  return a.length > 3 && /\d/.test(a) && a.toLowerCase() !== String(cityName || '').trim().toLowerCase();
};
export const placeIndexable = (p, cityName = p.city_name) => {
  if (p.is_claimed || p.verified_at) return true;
  if (GENERIC_NAMES.has(String(p.name || '').trim().toLowerCase())) return false;
  const facts = [p.website_url, p.phone, p.opening_hours].filter(Boolean).length;
  return facts >= 1 && (hasStreetAddress(p, cityName) || facts >= 2);
};

// Same business imported twice (same city, category and name, under ~80 m apart): only the record with the lowest id
// is indexed; the copy points its canonical at it. Branches of a chain are farther apart and stay separate pages.
const NEAR = 0.0008;
const nameKey = n => String(n || '').trim().toLowerCase();
export const twinOf = (p, rows) => rows.find(o => o.id !== p.id && o.slug && o.category === p.category && nameKey(o.name) === nameKey(p.name)
  && String(o.id) < String(p.id) && Math.abs(o.latitude - p.latitude) < NEAR && Math.abs(o.longitude - p.longitude) < NEAR) || null;
// Copy-paste HTML for a business to link to its PawVago page (a real link from their site helps both in search).
export const badgeCode = url => `<a href="${url}" target="_blank" rel="noopener"><img src="${SITE}/assets/featured-on-pawvago.svg" alt="Featured on PawVago" width="200" height="56"></a>`;
// A short place label that tells branches apart in titles: district, else the street part of the address.
export const placeArea = (p, cityName) => {
  if (p.district && p.district !== cityName) return p.district;
  const first = String(p.address || '').split(',')[0].trim();
  return first && first.toLowerCase() !== String(cityName).toLowerCase() && !/^\d{4,}/.test(first) ? first : '';
};

// ---- Search titles and contact details ----
// A title or description only mentions a phone number or opening hours that the listings really have.
const SEO_T = {
  fr: { days: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], to: '–', daily: 'tous les jours', open: h => `Ouvert ${h}`,
    list: { both: ' : téléphone et horaires', hours: ' : horaires et carte', phone: ' : téléphone et carte', map: ' : carte et liste' },
    place: { both: ' : téléphone et horaires', hours: ' : horaires', phone: ' : téléphone et itinéraire' },
    withPhone: n => `${n} avec téléphone`, withHours: n => `${n} avec horaires`, comma: ', ' },
  en: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], to: '–', daily: 'daily', open: h => `Open ${h}`,
    list: { both: ': phone and opening hours', hours: ': opening hours and map', phone: ': phone and map', map: ': map and list' },
    place: { both: ': phone and hours', hours: ': opening hours', phone: ': phone and directions' },
    withPhone: n => `${n} with a phone number`, withHours: n => `${n} with opening hours`, comma: ', ' },
  es: { days: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], to: '–', daily: 'todos los días', open: h => `Abierto ${h}`,
    list: { both: ': teléfono y horario', hours: ': horario y mapa', phone: ': teléfono y mapa', map: ': mapa y lista' },
    place: { both: ': teléfono y horario', hours: ': horario', phone: ': teléfono y cómo llegar' },
    withPhone: n => `${n} con teléfono`, withHours: n => `${n} con horario`, comma: ', ' },
  fa: { days: ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه'], to: ' تا ', daily: 'هر روز', open: h => `ساعت کاری: ${h}`,
    list: { both: ': تلفن و ساعت کاری', hours: ': ساعت کاری و نقشه', phone: ': تلفن و نقشه', map: ': نقشه و فهرست' },
    place: { both: ': تلفن و ساعت کاری', hours: ': ساعت کاری', phone: ': تلفن و مسیریابی' },
    withPhone: n => `${n} مورد با تلفن`, withHours: n => `${n} مورد با ساعت کاری`, comma: '، ' }
};
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY_LIST = /^(?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,\s*(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*$/;
const TIME_LIST = /^\d{2}:\d{2}-\d{2}:\d{2}(?:,\s*\d{2}:\d{2}-\d{2}:\d{2})*$/;
// OpenStreetMap opening hours in plain words, for the simple cases only ("Mo-Fr 09:00-19:00; Sa 09:00-12:00").
// Anything else (comments, dates, overlapping rules, long lists) returns '' so nothing wrong or unreadable is shown.
export function hoursText(raw, hl = 'en') {
  const S = SEO_T[hl], value = String(raw || '').trim();
  if (value === '24/7') return value;
  const seen = new Set(), out = [];
  for (const part of value.split(';').map(x => x.trim()).filter(Boolean)) {
    if (/^(PH|SH)(,\s*(PH|SH))*\s/.test(part)) continue; // public and school holidays
    const at = part.search(/\s(?=\d{2}:|off$|closed$)/);
    const days = at < 0 ? 'Mo-Su' : part.slice(0, at).trim(), times = at < 0 ? part : part.slice(at).trim();
    const closed = times === 'off' || times === 'closed';
    if (!DAY_LIST.test(days) || !(closed || TIME_LIST.test(times))) return '';
    const names = [];
    for (const token of days.split(',').map(x => x.trim()).filter(x => x !== 'PH')) {
      const [from, to = from] = token.split('-'), a = DAYS.indexOf(from), b = DAYS.indexOf(to);
      if (a < 0 || b < a) return '';
      for (let i = a; i <= b; i++) { if (seen.has(i)) return ''; seen.add(i); }
      names.push(a === 0 && b === 6 ? S.daily : b === a ? S.days[a] : b === a + 1 ? S.days[a] + S.comma + S.days[b] : S.days[a] + S.to + S.days[b]);
    }
    if (!closed) out.push(`${names.join(S.comma)} ${times.replace(/,\s*/g, ' / ').replace(/-/g, '–')}`);
  }
  const text = out.join(S.comma);
  return out.length && out.length <= 3 && text.length <= 90 ? text : '';
}
// Longest version that fits in a search result (about 60 characters). The details win over the brand name, which
// Google shows above the title anyway; the part that tells pages apart is never cut.
export function searchTitle(base, extra = '', max = 60) {
  const brand = ' | PawVago';
  return [base + extra + brand, base + extra, base + brand].find(t => t.length <= max) || base;
}
const contactKind = (phone, hours) => phone && hours ? 'both' : hours ? 'hours' : phone ? 'phone' : '';
// The country tells Vienna in Austria from Vienna in Virginia. Left out where readers of that language expect the city.
const HOME = { en: ['US', 'GB', 'AU', 'NZ', 'IE'], fr: ['FR'], es: ['ES'], fa: ['IR'] };
const countryLabel = (city, hl) => {
  if (HOME[hl].includes(city.country_code) || city.name === city.country_name) return '';
  try { return new Intl.DisplayNames([hl], { type: 'region' }).of(city.country_code) || ''; } catch { return ''; }
};
export function categoryTitle(cat, city, rows, hl) {
  const L = T[hl], S = SEO_T[hl], n = rows.length;
  const share = k => rows.filter(r => r[k]).length / (n || 1);
  // Use "pet stores" in the English search title and keep "pet shops" in the visible directory.
  const plural = hl === 'en' && cat === 'pet_shop' && searchableList(n) ? 'Pet stores' : L.cat[cat];
  const label = n < 5 ? plural : hl === 'fa' ? `${n} ${L.one[cat]}` : `${n} ${plural.toLowerCase()}`;
  const country = countryLabel(city, hl), place = country ? city.name + S.comma + country : city.name;
  const extra = S.list[contactKind(share('phone') >= .5, share('opening_hours') >= .5) || 'map'];
  const full = searchTitle(L.catTitle(label, place), extra);
  return full.includes(extra) ? full : searchTitle(L.catTitle(label, city.name), extra);
}
const contactCounts = (cat, rows, hl) => {
  if (!['vet', 'pet_shop', 'grooming', 'boarding'].includes(cat)) return '';
  const S = SEO_T[hl], phones = rows.filter(r => r.phone).length, hours = rows.filter(r => r.opening_hours).length;
  const text = [phones && S.withPhone(phones), hours && S.withHours(hours)].filter(Boolean).join(S.comma);
  return text ? ` ${text}.` : '';
};
// "North Harbour Veterinary Clinic" already says it is a vet; "Domvet" and "Ziggy" need the word.
const SAYS_IT = { vet: /veterin|vétérin|tierarzt|tierärzt|tierklinik|dierenarts|animal hospital|\bvets?\b/i, hotel: /h[oôó]tel/i };
export function placeTitle(p, city, hl) {
  const L = T[hl], S = SEO_T[hl], area = placeArea(p, city.name), one = L.one[p.category];
  const known = SAYS_IT[p.category]?.test(p.name) || p.name.toLowerCase().includes(one.toLowerCase());
  const base = p.name + (known ? S.comma : ` — ${one}${S.comma}`) + (area ? area + S.comma : '') + city.name;
  return searchTitle(base, S.place[contactKind(p.phone, p.opening_hours)] || '');
}

const path = (city, cat, slug) => `/places/${city}${cat ? '/' + cat : ''}${slug ? '/' + encodeURIComponent(slug) : ''}`;
const withHl = (p, hl, def) => hl === def ? p : `${p}?hl=${hl}`;
export const cityLang = c => LANGS.includes(c?.language) ? c.language : 'en';

// Small inlined subset of data/destination-guides.json, checked in tests/seo-journey.test.mjs.
// No new upstream fetch on directory requests. Only use guides covering the actual destination.
const ENTRY_GUIDES = {
  AE: ["united-arab-emirates", "emirats-arabes-unis", "the United Arab Emirates", "aux Émirats arabes unis"],
  AR: ["argentina", "argentine", "Argentina", "en Argentine"],
  AT: ["austria", "autriche", "Austria", "en Autriche"],
  AU: ["australia", "australie", "Australia", "en Australie"],
  BE: ["belgium", "belgique", "Belgium", "en Belgique"],
  BR: ["brazil", "bresil", "Brazil", "au Brésil"],
  CH: ["switzerland", "suisse", "Switzerland", "en Suisse"],
  CL: ["chile", "chili", "Chile", "au Chili"],
  CN: ["china", "chine", "China", "en Chine"],
  CO: ["colombia", "colombie", "Colombia", "en Colombie"],
  CZ: ["czechia", "tchequie", "Czechia", "en Tchéquie"],
  DE: ["germany", "allemagne", "Germany", "en Allemagne"],
  DK: ["denmark", "danemark", "Denmark", "au Danemark"],
  ES: ["spain", "espagne", "Spain", "en Espagne"],
  FR: ["france", "france", "France", "en France"],
  GB: ["great-britain", "grande-bretagne", "Great Britain", "en Grande-Bretagne"],
  GR: ["greece", "grece", "Greece", "en Grèce"],
  HK: ["hong-kong", "hong-kong", "Hong Kong", "à Hong Kong"],
  IE: ["ireland", "irlande", "Ireland", "en Irlande"],
  IR: ["iran", "iran", "Iran", "en Iran"],
  IT: ["italy", "italie", "Italy", "en Italie"],
  JP: ["japan", "japon", "Japan", "au Japon"],
  KW: ["kuwait", "koweit", "Kuwait", "au Koweït"],
  MX: ["mexico", "mexique", "Mexico", "au Mexique"],
  NL: ["netherlands", "pays-bas", "the Netherlands", "aux Pays-Bas"],
  NZ: ["new-zealand", "nouvelle-zelande", "New Zealand", "en Nouvelle-Zélande"],
  PE: ["peru", "perou", "Peru", "au Pérou"],
  PT: ["portugal", "portugal", "Portugal", "au Portugal"],
  QA: ["qatar", "qatar", "Qatar", "au Qatar"],
  SE: ["sweden", "suede", "Sweden", "en Suède"],
  TR: ["turkey", "turquie", "Türkiye", "en Turquie"],
  US: ["united-states", "etats-unis", "the United States", "aux États-Unis"]
};

export function destinationLink(hl, cityId) {
  const match = ENTRY_GUIDES[CITIES[cityId]?.country_code];
  if (!match) return '';
  const [slug, frSlug, name, frPlace] = match;
  const href = hl === 'fr' ? '/fr/guides/' + frSlug : '/guides/' + slug;
  const label = {
    en: 'Pet entry requirements for ' + name,
    fr: 'Formalités pour voyager avec un animal ' + frPlace,
    es: 'Requisitos de entrada con mascota (en inglés)',
    fa: 'شرایط ورود حیوان خانگی به کشور مقصد (به انگلیسی)'
  };
  return `<a class="pvp-entry" href="${esc(href)}" hreflang="${hl === 'fr' ? 'fr' : 'en'}">${esc(label[hl] || label.en)}</a>`;
}

// City, category and index pages also lead to the flight guide (place pages keep one action per visit).
const FLIGHT_LINK = { en: ['/pet-friendly-airlines', 'Flying with a dog or cat: airlines and rules'], fr: ['/fr/compagnies-aeriennes-animaux', 'Voyager avec son chien ou son chat en avion'],
  es: ['/pet-friendly-airlines', 'Aerolíneas que aceptan mascotas (en inglés)'], fa: ['/pet-friendly-airlines', 'ایرلاین‌هایی که حیوان خانگی می‌پذیرند (به انگلیسی)'] };
const flightLink = hl => `<p class="pvp-flight"><a href="${FLIGHT_LINK[hl][0]}" hreflang="${hl === 'fr' ? 'fr' : 'en'}">${esc(FLIGHT_LINK[hl][1])}</a></p>`;
const LOCALE = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', fa: 'fa-IR' };
// The day the newest listing on the page changed in the directory, not the day the page was built.
function updatedLine(rows, hl) {
  const last = rows.map(r => Date.parse(r.updated_at)).filter(Number.isFinite).sort((a, b) => a - b).at(-1);
  if (!last) return '';
  const d = new Date(last);
  return `<p class="pvp-source">${esc(T[hl].updated)} <time datetime="${d.toISOString().slice(0, 10)}">${esc(d.toLocaleDateString(LOCALE[hl], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }))}</time></p>`;
}

function plannerLink(hl, cityId) {
  const name = cityId && CITIES[cityId]?.name;
  const text = {
    fr: name ? 'Préparer un voyage à ' + name + ' avec mon animal' : 'Préparer un voyage avec mon animal',
    es: name ? 'Planear un viaje a ' + name + ' con mi mascota' : 'Planear un viaje con mi mascota',
    fa: name ? 'برنامه‌ریزی سفر به ' + name + ' با حیوان خانگی' : 'برنامه‌ریزی سفر با حیوان خانگی',
    en: name ? 'Plan a trip to ' + name + ' with my pet' : 'Plan a trip with my pet'
  };
  const query = new URLSearchParams({hl, place:cityId || 'directory'});
  const url = (hl === 'fr' ? '/fr/' : '/') + '?' + query + '#journey-lab';
  return '<p class="pvp-plan"><a class="pvp-btn" href="' + esc(url) + '">' + esc(text[hl] || text.en) + '</a>' + destinationLink(hl, cityId) + '</p>';
}

function layout({ hl, def, title, titleTag = `${title} | PawVago`, desc, canonicalPath, body, jsonld, data, robots = 'index,follow', hreflang = true, canonicalLang = hl }) {
  const L = T[hl];
  // x-default is the English version, as on the home page. No hreflang on noindex pages or single-language pages.
  const alt = hreflang && robots.startsWith('index') ? LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${withHl(canonicalPath, l, def)}">`).join('') +
    `<link rel="alternate" hreflang="x-default" href="${SITE}${withHl(canonicalPath, 'en', def)}">` : '';
  const switcher = LANGS.map(l => `<a href="${esc(withHl(canonicalPath, l, def))}"${l === hl ? ' aria-current="true"' : ''} lang="${l}">${{ fr: 'FR', en: 'EN', es: 'ES', fa: 'فا' }[l]}</a>`).join('');
  return `<!doctype html><html lang="${hl}" dir="${hl === 'fa' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titleTag)}</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}"><meta name="theme-color" content="#1E3A5F">
<link rel="canonical" href="${SITE}${esc(withHl(canonicalPath, canonicalLang, def))}">${alt}
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<link rel="stylesheet" href="/assets/fonts/fonts.css?v=2"><link rel="stylesheet" href="/places.css?v=7">
${jsonld ? `<script type="application/ld+json">${json(jsonld)}</script>` : ''}
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="https://www.rampify.dev/tracker.js" data-site-id="14ccee4c-1dc2-4378-87b3-dcdf1cdccd94"></script>
</head><body class="pvp">
<header class="pvp-top"><a class="pvp-brand" href="/"><img src="/assets/logo.svg" alt="" width="28" height="28">PawVago</a><nav class="pvp-lang" aria-label="Language">${switcher}</nav></header>
<main class="pvp-main">${body}</main>
<footer class="pvp-foot"><p>${esc(L.source)} <a href="https://www.openstreetmap.org/copyright" rel="noopener">ODbL</a></p><p><a href="/about">PawVago</a> · <a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité / Privacy</a> · SIREN 133 507 962 · <a href="mailto:contact@pawvago.com">contact@pawvago.com</a></p></footer>
<script type="application/json" id="pvp-data">${json({ hl, ...data, t: { thanks: L.thanks, error: L.error, signIn: L.signIn, signInBtn: L.signInBtn, call: L.call, site: L.site, none: L.none, cat: L.one, sp: L.sp } })}</script>
<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script src="/vendor/supabase.js?v=1"></script>
<script src="/places.js?v=4" defer></script></body></html>`;
}

const chips = (L, counts) => `<div class="pvp-filters" role="group" aria-label="${esc(L.species)}">
<span class="pvp-filter-label">${esc(L.petsTitle)}</span>
<button type="button" class="pvp-chip" data-species="" aria-pressed="true">${esc(L.all)}</button>
${SPECIES.filter(s => counts[s]).map(s => `<button type="button" class="pvp-chip" data-species="${s}" aria-pressed="false">${esc(L.sp[s])}</button>`).join('')}</div>`;

function card(p, L, cityId, hl, def, searchable) {
  const href = withHl(path(cityId, p.category, p.slug), hl, def);
  const address = searchable && hasStreetAddress(p, CITIES[cityId].name) ? p.address.trim() : '';
  const district = p.district && !address.toLowerCase().includes(p.district.toLowerCase()) ? p.district : '';
  const sp = (p.species || []).map(s => L.sp[s]).join(' · ');
  const hours = hoursText(p.opening_hours, hl);
  const contact = [p.phone && `<bdi dir="ltr">${esc(p.phone)}</bdi>`, hours && `<bdi>${esc(hours).replace(/ (?=\d{2}:)/g, '&nbsp;')}</bdi>`].filter(Boolean).join(' · ');
  return `<li class="pvp-card" data-id="${esc(p.id)}" data-cat="${esc(p.category)}" data-species="${esc((p.species || []).join(' '))}">
<a href="${esc(href)}"><span class="pvp-dot pvp-c-${esc(p.category)}" aria-hidden="true"></span><strong>${esc(p.name)}</strong>
${p.plan !== 'free' || p.verified_at ? `<span class="pvp-badge">${esc(L.checked)}</span>` : ''}
<small class="pvp-location">${esc(L.one[p.category])}${district ? ' · ' + esc(district) : ''}${address ? ' · <bdi>' + esc(address) + '</bdi>' : ''}</small>${sp ? `<small class="pvp-sp">${esc(sp)}</small>` : ''}${contact ? `<small class="pvp-contact">${contact}</small>` : ''}</a></li>`;
}

const form = (kind, L, extra = '') => `<form class="pvp-form" data-form="${kind}" hidden>
${extra}<label>${esc(L.note)}<textarea name="note" maxlength="600" rows="3"></textarea></label>
<button type="submit">${esc(L.send)}</button><p class="pvp-msg" role="status"></p></form>`;

function cityPage(cityId, city, rows, hl, def, cat) {
  const L = T[hl];
  const shown = cat ? rows.filter(r => r.category === cat) : rows;
  const counts = {}; for (const r of shown) for (const s of r.species || []) counts[s] = (counts[s] || 0) + 1;
  const byCat = Object.fromEntries(CATS.map(c => [c, rows.filter(r => r.category === c).length]));
  const title = cat ? L.catTitle(L.cat[cat], city.name) : L.cityTitle(city.name);
  const titleTag = cat ? categoryTitle(cat, city, shown, hl) : undefined;
  const searchable = searchableList(shown.length);
  const hasStreets = searchable && shown.some(p => hasStreetAddress(p, city.name));
  const hint = hasStreets || shown.some(p => p.district) ? L.find : L.byName;
  const intro = hasStreets && (cat === 'pet_shop' || cat === 'vet')
    ? L.nearby(city.name, shown.length, cat === 'pet_shop')
    : cat && L.catDesc[cat] ? L.catDesc[cat](city.name, shown.length) : L.cityDesc(city.name, rows.length);
  const desc = intro + contactCounts(cat, shown, hl);
  const search = searchable ? `<div class="pvp-find" hidden>
<input type="search" id="pvp-search" dir="auto" autocomplete="off" maxlength="100" placeholder="${esc(hint)}" aria-label="${esc(hint)}" aria-controls="pvp-results">
<span role="status" aria-live="polite" aria-atomic="true">${esc(L.results)} <bdi id="pvp-count">${shown.length}</bdi></span></div>` : '';
  const tabs = `<nav class="pvp-cats" aria-label="${esc(L.category)}"><a href="${esc(withHl(path(cityId), hl, def))}"${!cat ? ' aria-current="page"' : ''}>${esc(L.all)} <span>${rows.length}</span></a>${CATS.filter(c => byCat[c]).map(c =>
    `<a href="${esc(withHl(path(cityId, c), hl, def))}"${c === cat ? ' aria-current="page"' : ''}><span class="pvp-dot pvp-c-${c}" aria-hidden="true"></span>${esc(L.cat[c])} <span>${byCat[c]}</span></a>`).join('')}</nav>`;
  const suggest = `<section class="pvp-cta"><h2>${esc(L.suggestQ)}</h2><button type="button" class="pvp-btn" data-open="suggest">${esc(L.suggestBtn)}</button>
${form('suggest', L, `<label>${esc(L.name)}<input name="name" required maxlength="160"></label>
<label>${esc(L.category)}<select name="category">${CATS.filter(c => c !== 'pet_sitter').map(c => `<option value="${c}">${esc(L.one[c])}</option>`).join('')}</select></label>
<label>${esc(L.address)}<input name="address" maxlength="300"></label>
<fieldset><legend>${esc(L.accepts)}</legend>${SPECIES.map(s => `<label class="pvp-check"><input type="checkbox" name="species" value="${s}">${esc(L.sp[s])}</label>`).join('')}</fieldset>`)}</section>`;
  const body = `<nav class="pvp-crumbs"><a href="/">${esc(L.home)}</a> / ${cat ? `<a href="${esc(withHl(path(cityId), hl, def))}">${esc(city.name)}</a> / ${esc(L.cat[cat])}` : esc(city.name)}</nav>
<h1>${esc(title)}</h1><p class="pvp-lead">${esc(desc)}</p>${plannerLink(hl, cityId)}${flightLink(hl)}${updatedLine(shown, hl)}${tabs}${chips(L, counts)}${search}
<div class="pvp-view" role="group" aria-label="${esc(L.map)} / ${esc(L.list)}"><button type="button" data-view="map" aria-pressed="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>${esc(L.map)}</button><button type="button" data-view="list" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>${esc(L.list)}</button></div><div class="pvp-split" data-view="map"><div id="pvp-map" class="pvp-map" role="region" aria-label="${esc(L.map)}"></div>
<ul class="pvp-list" id="pvp-results" aria-label="${esc(L.list)}">${shown.map(p => card(p, L, cityId, hl, def, searchable)).join('') || `<li class="pvp-empty">${esc(L.none)}</li>`}</ul></div>${suggest}`;
  const points = shown.map(p => [p.id, p.latitude, p.longitude, p.category, p.name, withHl(path(cityId, p.category, p.slug), hl, def), (p.species || []).join(' ')]);
  // A city or category with no place yet is an empty shell: keep it for visitors, not for search engines.
  return layout({ hl, def, title, titleTag, desc, canonicalPath: path(cityId, cat), body, data: { mode: 'city', city: city.name, center: city.center, zoom: city.zoom, points },
    robots: shown.length ? 'index,follow' : 'noindex,follow',
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, inLanguage: hl, url: SITE + withHl(path(cityId, cat), hl, def) } });
}


const INDEX_T = {
  fr: { title: 'Lieux pour animaux par ville : vétérinaires, hôtels, parcs', lead: (n, c) => `Vétérinaires, animaleries, toiletteurs, pensions, hôtels et parcs à chiens dans ${n} villes de ${c} pays. Choisissez la ville où vous arrivez avec votre chien ou votre chat.` },
  en: { title: 'Pet-friendly places by city: vets, hotels, dog parks', lead: (n, c) => `Vets, pet shops, groomers, boarding, hotels and dog parks in ${n} cities across ${c} countries. Pick the city where you will arrive with your dog or cat.` },
  es: { title: 'Lugares para mascotas por ciudad', lead: (n, c) => `Veterinarios, tiendas, peluquerías, residencias, hoteles y parques en ${n} ciudades de ${c} países. Elige la ciudad a la que llegas con tu perro o gato.` },
  fa: { title: 'مکان‌های مخصوص حیوانات خانگی در هر شهر', lead: (n, c) => `دامپزشک، پت‌شاپ، آرایشگاه، پانسیون، هتل و پارک سگ در ${n.toLocaleString('fa-IR')} شهر از ${c.toLocaleString('fa-IR')} کشور. شهری را انتخاب کنید که با سگ یا گربه‌تان به آن می‌رسید.` }
};
function indexPage(hl) {
  const L = INDEX_T[hl];
  const byCountry = {};
  for (const [id, c] of Object.entries(CITIES)) (byCountry[c.country_name] ||= []).push([id, c]);
  const lead = L.lead(Object.keys(CITIES).length, Object.keys(byCountry).length);
  const body = `<h1>${esc(L.title)}</h1><p class="pvp-lead">${esc(lead)}</p>${plannerLink(hl)}${flightLink(hl)}` + Object.entries(byCountry).map(([country, list]) =>
    `<h2>${esc(country)}</h2><nav class="pvp-cats">${list.map(([id, c]) => `<a href="${esc(withHl(path(id), hl, cityLang(c)))}">${esc(c.name)}</a>`).join('')}</nav>`).join('');
  return layout({ hl, def: 'en', title: L.title, desc: lead, canonicalPath: '/places', body, data: { mode: 'index', center: [0, 0], zoom: 2, points: [] },
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: L.title, inLanguage: hl, url: SITE + withHl('/places', hl, 'en') } });
}

const SCHEMA = { vet: 'VeterinaryCare', pet_shop: 'PetStore', grooming: 'LocalBusiness', boarding: 'LocalBusiness', hotel: 'Hotel', dog_park: 'Park', pet_sitter: 'LocalBusiness', pet_taxi: 'LocalBusiness' };

function placePage(cityId, city, p, hl, def, twin = null) {
  const L = T[hl];
  const sp = (p.species || []).map(s => `<li>${esc(L.sp[s])}</li>`).join('');
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;
  const area = placeArea(p, city.name);
  const title = `${p.name} — ${L.one[p.category]}, ${area ? `${area}, ` : ''}${city.name}`;
  const hours = hoursText(p.opening_hours, hl);
  const has = [p.phone && L.hasWords.phone, p.website_url && L.hasWords.site, p.opening_hours && !hours && L.hasWords.hours].filter(Boolean);
  const where = p.district && p.district !== city.name ? `${p.district}, ${city.name}` : city.name;
  const desc = L.placeDesc(p.name, L.one[p.category], where, (p.species || []).map(s => L.sp[s]).join(', '), has,
    hours && SEO_T[hl].open(hours), hasStreetAddress(p, city.name));
  const osm = p.osm_key ? `https://www.openstreetmap.org/${p.osm_key}` : null;
  const body = `<nav class="pvp-crumbs"><a href="/">${esc(L.home)}</a> / <a href="${esc(withHl(path(cityId), hl, def))}">${esc(city.name)}</a> / <a href="${esc(withHl(path(cityId, p.category), hl, def))}">${esc(L.cat[p.category])}</a></nav>
<article class="pvp-place" data-id="${esc(p.id)}">
<p class="pvp-kicker"><span class="pvp-dot pvp-c-${esc(p.category)}" aria-hidden="true"></span>${esc(L.one[p.category])}${p.district ? ' · ' + esc(p.district) : ''}</p>
<h1>${esc(p.name)}</h1>${p.verified_at ? `<p class="pvp-badge">${esc(L.checked)}</p>` : ''}
${p.description ? `<p class="pvp-lead">${esc(p.description)}</p>` : ''}
<div class="pvp-actions">${p.phone ? `<a class="pvp-btn" data-track="phone" href="tel:${esc(p.phone)}">${esc(L.call)}</a>` : ''}
${p.website_url ? `<a class="pvp-btn pvp-ghost" data-track="website" href="${esc(p.website_url)}" rel="nofollow noopener" target="_blank">${esc(L.site)}</a>` : ''}
<a class="pvp-btn pvp-ghost" data-track="directions" href="${esc(dir)}" rel="noopener" target="_blank">${esc(L.directions)}</a></div>
${plannerLink(hl, cityId)}
<dl class="pvp-facts">${p.category === 'hotel' ? `<dt>🐾</dt><dd>${esc(L.policy[p.pet_policy] || L.policy.unknown)}</dd>` : ''}
<dt>${esc(L.accepts)}</dt><dd>${sp ? `<ul class="pvp-tags">${sp}</ul>` : esc(L.notStated)}</dd>
${p.address ? `<dt>${esc(L.address)}</dt><dd>${esc(p.address)}</dd>` : ''}
${p.opening_hours ? `<dt>${esc(L.hours)}</dt><dd dir="ltr">${esc(p.opening_hours)}</dd>` : ''}</dl>
<div id="pvp-map" class="pvp-map pvp-map-small" role="region" aria-label="${esc(L.map)}"></div>
${p.is_claimed ? '' : `<section class="pvp-cta"><h2>${esc(L.claimQ)}</h2><p>${esc(L.claimP)}</p><button type="button" class="pvp-btn" data-open="claim">${esc(L.claimBtn)}</button>
${form('claim', L, `<label>${esc(L.yourName)}<input name="contact_name" required minlength="2" maxlength="120"></label><label>${esc(L.role)}<input name="role" maxlength="80"></label><label>${esc(L.proof)}<input name="proof" maxlength="600"></label>`)}</section>`}
${!twin && placeIndexable(p, city.name) ? `<section class="pvp-cta pvp-quiet"><h2>${esc(L.badgeQ)}</h2><p>${esc(L.badgeP)}</p><p><img src="/assets/featured-on-pawvago.svg" alt="Featured on PawVago" width="200" height="56"></p><textarea readonly rows="3" style="width:100%;font:12px monospace" aria-label="HTML">${esc(badgeCode(SITE + path(cityId, p.category, p.slug)))}</textarea></section>` : ''}
<section class="pvp-cta pvp-quiet"><h2>${esc(L.fixQ)}</h2><button type="button" class="pvp-btn pvp-ghost" data-open="fix">${esc(L.fixBtn)}</button>${form('fix', L)}</section>
<p class="pvp-source">${osm ? `<a href="${esc(osm)}" rel="noopener">OpenStreetMap</a> · ` : ''}${esc(L.updated)} ${esc(String(p.updated_at || '').slice(0, 10))}</p>
<p><a href="${esc(withHl(path(cityId, p.category), hl, def))}">← ${esc(L.cat[p.category])}</a></p></article>`;
  const ld = { '@context': 'https://schema.org', '@type': SCHEMA[p.category] || 'LocalBusiness', name: p.name, url: SITE + path(cityId, p.category, p.slug),
    geo: { '@type': 'GeoCoordinates', latitude: p.latitude, longitude: p.longitude } };
  if (p.address) ld.address = p.address;
  if (p.phone) ld.telephone = p.phone;
  if (p.opening_hours) ld.openingHours = p.opening_hours;
  if (p.category === 'hotel' && ['yes', 'leashed'].includes(p.pet_policy)) ld.petsAllowed = true;
  // Business details (name, address, hours) are not translated, so the ?hl= versions of a place page are duplicates of
  // the city-language page: they point their canonical to it (no hreflang) so links and signals are consolidated there.
  // Only thin pages are noindex, in every language.
  const robots = !twin && placeIndexable(p, city.name) ? 'index,follow' : 'noindex,follow';
  return layout({ hl, def, title, titleTag: placeTitle(p, city, hl), desc, canonicalPath: path(cityId, p.category, (twin || p).slug), body, jsonld: ld, robots, hreflang: false, canonicalLang: def,
    data: { mode: 'place', city: city.name, id: p.id, name: p.name, category: p.category, center: [p.latitude, p.longitude], zoom: 16, points: [[p.id, p.latitude, p.longitude, p.category, p.name, '', '']] } });
}

function notFound(res, hl = 'fr') {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
  return res.status(404).send(`<!doctype html><html lang="${hl}"><meta charset="utf-8"><meta name="robots" content="noindex"><title>404 | PawVago</title><link rel="stylesheet" href="/assets/fonts/fonts.css?v=2"><link rel="stylesheet" href="/places.css?v=6"><body class="pvp"><main class="pvp-main"><h1>404</h1><p><a href="/places/paris">PawVago · Paris</a></p></main></body></html>`);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).end(); }
  const q = req.query || {};
  if (!q.city) {
    const hl = LANGS.includes(q.hl) ? q.hl : 'en';
    if (q.hl !== undefined && hl === 'en') { res.setHeader('Location', '/places'); res.setHeader('Cache-Control', 'public, s-maxage=86400'); return res.status(301).end(); }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(indexPage(hl));
  }
  const cityId = String(q.city || '').toLowerCase();
  const city = Object.hasOwn(CITIES, cityId) ? CITIES[cityId] : null;
  const def = city?.language && LANGS.includes(city.language) ? city.language : 'en';
  const hl = LANGS.includes(q.hl) ? q.hl : def;
  if (!city) return notFound(res, hl);
  const cat = q.category ? String(q.category) : null;
  if (cat && !CATS.includes(cat)) return notFound(res, hl);
  const slug = q.slug ? String(q.slug).slice(0, 120) : null;
  // ?hl= equal to the city's own language, or an unknown language, is a duplicate URL: send it to the clean one.
  if (q.hl !== undefined && hl === def) {
    res.setHeader('Location', path(cityId, cat, slug));
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    return res.status(301).end();
  }
  try {
    let html;
    if (slug) {
      const rows = await load(city.name, `&category=eq.${cat}&slug=eq.${encodeURIComponent(slug)}`);
      if (!rows.length) return notFound(res, hl);
      const same = await load(city.name, `&category=eq.${cat}&name=eq.${encodeURIComponent(rows[0].name)}`).catch(() => []);
      html = placePage(cityId, city, rows[0], hl, def, twinOf(rows[0], same));
    } else {
      html = cityPage(cityId, city, await load(city.name), hl, def, cat);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  } catch (error) {
    console.error('places-page', error?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('<!doctype html><meta charset="utf-8"><title>PawVago</title><p>Temporarily unavailable. Please retry.</p>');
  }
}
