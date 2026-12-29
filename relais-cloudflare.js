// Relais « GVA trafic » pour Cloudflare Workers (gratuit)
// Il va chercher les avions autour de Genève chez adsb.lol (puis OpenSky en secours)
// et les renvoie au site https://michelsamy1972.github.io/gva-trafic
// À coller tel quel dans l'éditeur du Worker, puis « Deploy ».

const SITE = 'https://michelsamy1972.github.io';
const SOURCES = [
  { n: 'adsb.lol', u: 'https://api.adsb.lol/v2/point/46.238/6.109/25', p: j => j.ac || [] },
  { n: 'OpenSky', u: 'https://opensky-network.org/api/states/all?lamin=45.95&lomin=5.75&lamax=46.52&lomax=6.47',
    p: j => (j.states || []).map(s => ({
      hex: s[0], flight: (s[1] || '').trim(), lon: s[5], lat: s[6],
      alt_baro: s[8] ? 'ground' : (s[7] != null ? s[7] * 3.28084 : null),
      gs: s[9] != null ? s[9] * 1.94384 : null, track: s[10],
      baro_rate: s[11] != null ? s[11] * 196.85 : null })) }
];

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': origin === SITE ? SITE : SITE,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    for (const s of SOURCES) {
      try {
        const r = await fetch(s.u, { headers: { 'User-Agent': 'gva-trafic-relais', 'Accept': 'application/json' }, cf: { cacheTtl: 3 } });
        if (!r.ok) continue;
        const ac = s.p(await r.json());
        return new Response(JSON.stringify({ src: s.n, ac }), { headers: cors });
      } catch (e) { /* source suivante */ }
    }
    return new Response(JSON.stringify({ src: null, ac: [], erreur: 'aucune source joignable' }), { status: 502, headers: cors });
  }
};
