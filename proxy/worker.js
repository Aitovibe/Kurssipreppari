/**
 * Kurssipreppari – Gemini-välipalvelin (Cloudflare Worker, ilmainen taso riittää).
 * Pitää opettajan Gemini API -avaimen piilossa: opiskelijan sovellus ei koskaan näe avainta.
 *
 * Ympäristömuuttujat (Cloudflaren hallinnassa: Settings → Variables and Secrets):
 *   GEMINI_API_KEY   (Secret)  – Google AI Studion avain
 *   ALLOWED_ORIGINS  (teksti)  – sovelluksen osoite, esim. https://koulu.github.io  (useampi pilkulla; * = kaikki)
 *   ALLOWED_MODELS   (valinn.) – sallitut mallit pilkulla, esim. gemini-2.5-flash,gemini-2.5-flash-lite
 *   RATE_PER_MINUTE  (valinn.) – pyyntöjä minuutissa / IP-osoite, oletus 20
 */
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const hits = new Map(); // ip -> [timestamps]   (per Worker-instanssi; karkea suoja väärinkäyttöä vastaan)

function cors(env, origin) {
  const list = (env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
  const any = list.includes('*');
  const ok = any || list.includes(origin);
  return { ok, headers: {
    'Access-Control-Allow-Origin': any ? '*' : (ok ? origin : 'null'),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin' } };
}
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, 'content-type': 'application/json' } });
const err = (msg, status, headers) => json({ error: { message: msg } }, status, headers);

function limited(ip, perMin) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > perMin;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const c = cors(env, origin);
    const path = new URL(req.url).pathname.replace(/\/+$/, '');
    // Tila-sivu: avaa välipalvelimen osoite selaimessa nähdäksesi, onko kaikki kunnossa (ei paljasta avainta).
    if (req.method === 'GET' && path === '') return json({
      palvelu: 'Kurssipreppari-välipalvelin', toimii: true,
      avain_asetettu: !!env.GEMINI_API_KEY,
      sallitut_osoitteet: env.ALLOWED_ORIGINS || '* (kaikki – vaihda sovelluksesi osoitteeksi)'
    }, 200, { 'Access-Control-Allow-Origin': '*' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c.headers });
    // Väärä osoite: kerro syy selaimelle luettavasti (pelkkä virheilmoitus, avainta ei käytetä).
    if (!c.ok) return err(`Välipalvelimen ALLOWED_ORIGINS ei salli osoitetta ${origin || '(tuntematon)'}. Aseta Cloudflaressa ALLOWED_ORIGINS = ${origin || 'sovelluksen osoite'}`, 403, { ...c.headers, 'Access-Control-Allow-Origin': origin || '*' });
    if (!env.GEMINI_API_KEY) return err('GEMINI_API_KEY puuttuu välipalvelimen asetuksista.', 500, c.headers);
    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    if (limited(ip, Number(env.RATE_PER_MINUTE) || 20)) return err('Liian monta pyyntöä. Odota hetki.', 429, c.headers);

    const key = { 'x-goog-api-key': env.GEMINI_API_KEY };

    if (req.method === 'GET' && path.endsWith('/models')) {
      const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: key });
      const allowed = (env.ALLOWED_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
      const data = await r.json();
      if (allowed.length && Array.isArray(data.models)) data.models = data.models.filter(m => allowed.includes(m.name.replace(/^models\//, '')));
      return json(data, r.status, c.headers);
    }

    if (req.method === 'POST' && path.endsWith('/generate')) {
      if (Number(req.headers.get('content-length') || 0) > 20e6) return err('Pyyntö on liian suuri.', 413, c.headers);
      let body; try { body = await req.json(); } catch { return err('Virheellinen pyyntö.', 400, c.headers); }
      const model = String(body.model || 'gemini-2.5-flash');
      const allowed = (env.ALLOWED_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
      if (!/^gemini-[\w.-]+$/.test(model) || (allowed.length && !allowed.includes(model))) return err('Mallia ei sallita.', 400, c.headers);
      const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
        method: 'POST', headers: { ...key, 'content-type': 'application/json' }, body: JSON.stringify(body.request || {}) });
      return new Response(r.body, { status: r.status, headers: { ...c.headers, 'content-type': 'application/json' } });
    }
    return err('Tuntematon osoite.', 404, c.headers);
  }
};
