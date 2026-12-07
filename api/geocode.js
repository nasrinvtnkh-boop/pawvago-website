import { allow } from '../lib/rate-limit.js';
export default async function handler(req, res) {
  if (req.query?.mode === 'city') return suggestCities(req, res);
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const text = String(req.query?.text || '').trim();
  if (!text || text.length > 120) return res.status(400).json({ error: 'Enter a place name up to 120 characters' });
  if (!(await allow(req, res, 'geocode', { perIp: 120, globalPerDay: 20000 }))) return;
  const geoKey = process.env.GEOAPIFY_API_KEY;
  if (geoKey) {
    try {
      const url = new URL('https://api.geoapify.com/v1/geocode/search');
      for (const [k, v] of Object.entries({ text, format: 'json', limit: '5', apiKey: geoKey })) url.searchParams.set(k, v);
      const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) return res.status(502).json({ error: 'Geocoding provider error', providerStatus: response.status });
      const data = await response.json();
      const results = (data.results || []).map(r => ({
        label: r.formatted || text,
        coordinates: Number.isFinite(r.lon) && Number.isFinite(r.lat) ? [r.lon, r.lat] : null,
        country: r.country || null,
        locality: r.city || r.county || null
      }));
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      return res.status(200).json({ results });
    } catch (error) {
      return res.status(504).json({ error: 'Geocoding request failed' });
    }
  }
  const apiKey = process.env.ORS_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Geocoding is not available right now' });

  try {
    const url = new URL('https://api.openrouteservice.org/geocode/search');
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('text', text);
    url.searchParams.set('size', '5');

    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return res.status(502).json({ error: 'Geocoding provider error', providerStatus: response.status });
    const data = await response.json();

    const results = (data.features || []).map(feature => ({
      label: feature.properties?.label || text,
      coordinates: feature.geometry?.coordinates || null,
      country: feature.properties?.country || null,
      locality: feature.properties?.locality || feature.properties?.county || null
    }));

    return res.status(200).json({ results });
  } catch (error) {
    return res.status(500).json({ error: 'Geocoding request failed' });
  }
}

// ISO 3166-1 alpha-3 to alpha-2 for Pelias country_a values.
const countryCodes = new Map(
  `ABWAW AFGAF AGOAO AIAAI ALAAX ALBAL ANDAD AREAE ARGAR ARMAM ASMAS ATAAQ ATFTF ATGAG
  AUSAU AUTAT AZEAZ BDIBI BELBE BENBJ BESBQ BFABF BGDBD BGRBG BHRBH BHSBS BIHBA BLMBL
  BLRBY BLZBZ BMUBM BOLBO BRABR BRBBB BRNBN BTNBT BVTBV BWABW CAFCF CANCA CCKCC CHECH
  CHLCL CHNCN CIVCI CMRCM CODCD COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CUWCW CXRCX
  CYMKY CYPCY CZECZ DEUDE DJIDJ DMADM DNKDK DOMDO DZADZ ECUEC EGYEG ERIER ESHEH ESPES
  ESTEE ETHET FINFI FJIFJ FLKFK FRAFR FROFO FSMFM GABGA GBRGB GEOGE GGYGG GHAGH GIBGI
  GINGN GLPGP GMBGM GNBGW GNQGQ GRCGR GRDGD GRLGL GTMGT GUFGF GUMGU GUYGY HKGHK HMDHM
  HNDHN HRVHR HTIHT HUNHU IDNID IMNIM INDIN IOTIO IRLIE IRNIR IRQIQ ISLIS ISRIL ITAIT
  JAMJM JEYJE JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI KNAKN KORKR KWTKW LAOLA LBNLB
  LBRLR LBYLY LCALC LIELI LKALK LSOLS LTULT LUXLU LVALV MACMO MAFMF MARMA MCOMC MDAMD
  MDGMG MDVMV MEXMX MHLMH MKDMK MLIML MLTMT MMRMM MNEME MNGMN MNPMP MOZMZ MRTMR MSRMS
  MTQMQ MUSMU MWIMW MYSMY MYTYT NAMNA NCLNC NERNE NFKNF NGANG NICNI NIUNU NLDNL NORNO
  NPLNP NRUNR NZLNZ OMNOM PAKPK PANPA PCNPN PERPE PHLPH PLWPW PNGPG POLPL PRIPR PRKKP
  PRTPT PRYPY PSEPS PYFPF QATQA REURE ROURO RUSRU RWARW SAUSA SDNSD SENSN SGPSG SGSGS
  SHNSH SJMSJ SLBSB SLESL SLVSV SMRSM SOMSO SPMPM SRBRS SSDSS STPST SURSR SVKSK SVNSI
  SWESE SWZSZ SXMSX SYCSC SYRSY TCATC TCDTD TGOTG THATH TJKTJ TKLTK TKMTM TLSTL TONTO
  TTOTT TUNTN TURTR TUVTV TWNTW TZATZ UGAUG UKRUA UMIUM URYUY USAUS UZBUZ VATVA VCTVC
  VENVE VGBVG VIRVI VNMVN VUTVU WLFWF WSMWS YEMYE ZAFZA ZMBZM ZWEZW`
    .split(/\s+/).map(code => [code.slice(0, 3), code.slice(3)])
);

// Providers often return the same city several times (city, district, postcode areas): keep one per name + country + region.
export function uniqueCities(list, max = 7) {
  const seen = new Set(), out = [];
  for (const c of list) {
    const k = [c.name, c.code, c.region].map(v => String(v || '').trim().toLowerCase()).join('|');
    if (seen.has(k)) continue;
    seen.add(k); out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

async function suggestCities(req, res) {
  const text = String(req.query?.text || '').trim();
  const country = String(req.query?.country || '').toUpperCase();
  if (req.method !== 'GET') return res.status(405).json({ results: [] });
  if (text.length < 2 || text.length > 65 || (country && !/^[A-Z]{2}$/.test(country))) {
    return res.status(400).json({ results: [] });
  }
  if (!(await allow(req, res, 'cities', { perIp: 300, globalPerDay: 40000 }))) return;
  const geoKey = process.env.GEOAPIFY_API_KEY;
  if (geoKey) {
    try {
      const url = new URL('https://api.geoapify.com/v1/geocode/autocomplete');
      for (const [k, v] of Object.entries({ text, type: 'city', format: 'json', limit: '15', apiKey: geoKey })) url.searchParams.set(k, v);
      if (country) url.searchParams.set('filter', 'countrycode:' + country.toLowerCase());
      const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (!response.ok) return res.status(502).json({ results: [], providerStatus: response.status });
      const data = await response.json();
      const results = (data.results || []).flatMap(r => {
        const code = String(r.country_code || '').toUpperCase();
        const name = r.city || r.name;
        return typeof name === 'string' && /^[A-Z]{2}$/.test(code) ? [{ name, code, region: r.state || '' }] : [];
      });
      res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=300');
      return res.status(200).json({ results: uniqueCities(results) });
    } catch (_) {
      return res.status(502).json({ results: [] });
    }
  }
  const apiKey = process.env.ORS_API_KEY;
  if (!apiKey) return res.status(503).json({ results: [] });
  const url = new URL('https://api.openrouteservice.org/geocode/autocomplete');
  url.searchParams.set('text', text);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('layers', 'locality,localadmin');
  url.searchParams.set('size', '15');
  if (country) url.searchParams.set('boundary.country', country);

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(4500)
    });
    if (!response.ok) return res.status(502).json({ results: [], providerStatus: response.status });
    const data = await response.json();
    const results = (data.features || []).flatMap(({properties}) => {
      const code = countryCodes.get(properties?.country_a) || properties?.country_code;
      const name = properties?.name;
      return typeof name === 'string' && /^[A-Z]{2}$/.test(code)
        ? [{name, code, region: properties.region || ''}] : [];
    });
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=300');
    return res.status(200).json({ results: uniqueCities(results) });
  } catch (_) {
    return res.status(502).json({ results: [] });
  }
}
