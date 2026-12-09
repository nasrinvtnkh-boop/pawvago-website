// SYNTHETIC test fixtures in the shape of Duffel API responses (places/suggestions and
// offer_requests). They exercise PawVago's filtering logic only. They are NOT real schedules
// and must never be served to users; production always calls the live API.

const airport = (iata_code, name, city_name, country, iata_city_code = null) =>
  ({type: 'airport', iata_code, name, city_name, iata_country_code: country, iata_city_code});
const city = (iata_code, name, country, airports) =>
  ({type: 'city', iata_code, name, city_name: name, iata_country_code: country, airports: airports.map(c => ({iata_code: c}))});

export const PLACES = {
  paris: [city('PAR', 'Paris', 'FR', ['CDG', 'ORY', 'BVA']), airport('CDG', 'Paris Charles de Gaulle Airport', 'Paris', 'FR', 'PAR'),
    airport('PRX', 'Cox Field', 'Paris', 'US')],
  yerevan: [airport('EVN', 'Zvartnots International Airport', 'Yerevan', 'AM')],
  nantes: [airport('NTE', 'Nantes Atlantique Airport', 'Nantes', 'FR')],
  london: [city('LON', 'London', 'GB', ['LHR', 'LGW', 'STN', 'LTN', 'LCY', 'SEN']), city('YXU', 'London', 'CA', ['YXU'])],
  'new york': [city('NYC', 'New York', 'US', ['JFK', 'EWR', 'LGA'])],
  lyon: [airport('LYS', 'Lyon-Saint Exupéry Airport', 'Lyon', 'FR')],
  istanbul: [city('IST', 'Istanbul', 'TR', ['IST', 'SAW'])],
  tromso: [airport('TOS', 'Tromsø Airport', 'Tromsø', 'NO')],
  'saint-pierre': [airport('FSP', 'Saint-Pierre Airport', 'Saint-Pierre', 'PM')]
};

const C = {
  AF: {iata_code: 'AF', name: 'Air France'}, A9: {iata_code: 'A9', name: 'Georgian Airways'},
  SU: {iata_code: 'SU', name: 'Aeroflot'}, TK: {iata_code: 'TK', name: 'Turkish Airlines'},
  PC: {iata_code: 'PC', name: 'Pegasus Airlines'}, DL: {iata_code: 'DL', name: 'Delta Air Lines'},
  KL: {iata_code: 'KL', name: 'KLM'}, ZZ: {iata_code: 'ZZ', name: 'Example Regional Air'}
};
const seg = (from, to, dep, arr, marketing, mNo, operating = marketing, oNo = mNo) => ({
  origin: {iata_code: from}, destination: {iata_code: to}, departing_at: dep, arriving_at: arr,
  marketing_carrier: C[marketing], marketing_carrier_flight_number: mNo,
  operating_carrier: C[operating], operating_carrier_flight_number: oNo, stops: []
});
const offer = (...segments) => ({slices: [{segments}]});

export const OFFERS = {
  'PAR-EVN': [
    offer(seg('CDG', 'EVN', '2027-03-10T10:05:00', '2027-03-10T16:40:00', 'AF', '1060')),
    offer(seg('CDG', 'EVN', '2027-03-10T10:05:00', '2027-03-10T16:40:00', 'AF', '1060')), // duplicate fare, same flight
    offer(seg('CDG', 'TBS', '2027-03-10T08:00:00', '2027-03-10T14:00:00', 'A9', '640'), seg('TBS', 'EVN', '2027-03-10T16:00:00', '2027-03-10T16:50:00', 'A9', '102'))
  ],
  'NTE-LON': [
    offer(seg('NTE', 'CDG', '2027-03-10T07:00:00', '2027-03-10T08:05:00', 'AF', '7723'), seg('CDG', 'LHR', '2027-03-10T10:00:00', '2027-03-10T10:20:00', 'AF', '1680'))
  ],
  'PAR-NYC': [
    offer(seg('CDG', 'JFK', '2027-03-10T10:30:00', '2027-03-10T12:55:00', 'AF', '006')),
    offer(seg('CDG', 'JFK', '2027-03-10T13:30:00', '2027-03-10T15:55:00', 'AF', '3636', 'DL', '263')), // codeshare: sold by AF, flown by DL
    offer(seg('CDG', 'AMS', '2027-03-10T07:10:00', '2027-03-10T08:35:00', 'KL', '1224'), seg('AMS', 'JFK', '2027-03-10T10:20:00', '2027-03-10T12:30:00', 'KL', '641'))
  ],
  'LYS-IST': [
    offer(seg('LYS', 'IST', '2027-03-10T11:40:00', '2027-03-10T16:15:00', 'TK', '1810')),
    offer(seg('LYS', 'SAW', '2027-03-10T13:05:00', '2027-03-10T17:40:00', 'PC', '1250'))
  ],
  'TOS-FSP': []
};

/* A fetch() stand-in that answers like Duffel and records every request. */
export function duffelFetcher(calls = []) {
  return async (url, init = {}) => {
    calls.push({url, init});
    const u = new URL(url);
    if (u.pathname === '/places/suggestions') {
      const data = PLACES[u.searchParams.get('query').toLowerCase()] || [];
      return {ok: true, json: async () => ({data})};
    }
    if (u.pathname === '/air/offer_requests') {
      const s = JSON.parse(init.body).data.slices[0];
      const offers = OFFERS[s.origin + '-' + s.destination];
      if (!offers) return {ok: false, status: 422, json: async () => ({})};
      return {ok: true, json: async () => ({data: {offers}})};
    }
    return {ok: false, status: 404, json: async () => ({})};
  };
}
