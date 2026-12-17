const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const hits = new Map();
const MIME = ['image/jpeg', 'image/png', 'image/webp'];
const BAD_MODEL = /image|tts|audio|live|veo|imagen|embed|robotics|computer|native|banana|transcribe/;
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };

function cors(env, origin) {
  const list = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = list.includes('*') || (origin !== '' && list.includes(origin));
  return { ok, headers: {
    ...SEC,
    'Access-Control-Allow-Origin': list.includes('*') ? '*' : (ok ? origin : 'null'),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin' } };
}
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...SEC, ...headers, 'content-type': 'application/json' } });
const err = (msg, status, headers) => json({ error: { message: msg } }, status, headers);

function limited(key, perMin) {
  const now = Date.now(), arr = (hits.get(key) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > perMin;
}

function allowedModel(env, model) {
  const list = (env.ALLOWED_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!/^gemini-[a-z0-9.-]{1,60}$/.test(model)) return false;
  return list.length ? list.includes(model) : !BAD_MODEL.test(model);
}

function cleanRequest(rq) {
  if (!rq || !Array.isArray(rq.contents) || rq.contents.length < 1 || rq.contents.length > 4) return null;
  let imgs = 0;
  const contents = [];
  for (const c of rq.contents) {
    if (!c || !Array.isArray(c.parts) || c.parts.length < 1 || c.parts.length > 12) return null;
    const parts = [];
    for (const p of c.parts) {
      if (p && typeof p.text === 'string') { parts.push({ text: p.text }); continue; }
      const d = p && (p.inline_data || p.inlineData);
      const mt = d && (d.mime_type || d.mimeType);
      if (!d || typeof d.data !== 'string' || !MIME.includes(mt) || ++imgs > 6) return null;
      parts.push({ inline_data: { mime_type: mt, data: d.data } });
    }
    contents.push({ role: c.role === 'model' ? 'model' : 'user', parts });
  }
  const g = rq.generationConfig || {};
  const gc = { maxOutputTokens: Math.min(Math.max(Math.floor(Number(g.maxOutputTokens) || 8192), 1), 32768) };
  if (typeof g.temperature === 'number' && isFinite(g.temperature)) gc.temperature = Math.min(Math.max(g.temperature, 0), 1.5);
  if (g.responseMimeType === 'application/json' || g.responseMimeType === 'text/plain') gc.responseMimeType = g.responseMimeType;
  return { contents, generationConfig: gc };
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const c = cors(env, origin);
    const path = new URL(req.url).pathname.replace(/\/+$/, '');

    if (req.method === 'GET' && path === '') return json({
      palvelu: 'Kurssipreppari-v\u00e4lipalvelin', toimii: true,
      avain_asetettu: !!env.GEMINI_API_KEY,
      sallitut_osoitteet: env.ALLOWED_ORIGINS || '(ei asetettu - aseta ALLOWED_ORIGINS sovelluksesi osoitteeksi)'
    }, 200, { 'Access-Control-Allow-Origin': '*' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c.headers });

    if (!c.ok) return err(`V\u00e4lipalvelimen ALLOWED_ORIGINS ei salli osoitetta ${origin || '(tuntematon)'}. Aseta Cloudflaressa ALLOWED_ORIGINS = ${origin || 'sovelluksen osoite'}`, 403, { ...c.headers, 'Access-Control-Allow-Origin': origin || '*' });
    if (!env.GEMINI_API_KEY) return err('GEMINI_API_KEY puuttuu v\u00e4lipalvelimen asetuksista.', 500, c.headers);
    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    if (limited('ip:' + ip, Number(env.RATE_PER_MINUTE) || 20) || limited('*', Number(env.TOTAL_PER_MINUTE) || 300))
      return err('Liian monta pyynt\u00f6\u00e4. Odota hetki.', 429, c.headers);

    const key = { 'x-goog-api-key': env.GEMINI_API_KEY };
    try {
      if (req.method === 'GET' && path.endsWith('/models')) {
        const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: key });
        const data = await r.json();
        if (Array.isArray(data.models)) data.models = data.models
          .filter(m => allowedModel(env, String(m.name || '').replace(/^models\//, '')))
          .map(m => ({ name: m.name, displayName: m.displayName, supportedGenerationMethods: m.supportedGenerationMethods }));
        return json(data, r.status, c.headers);
      }

      if (req.method === 'POST' && path.endsWith('/generate')) {
        const max = 15e6;
        if (Number(req.headers.get('content-length') || 0) > max) return err('Pyynt\u00f6 on liian suuri.', 413, c.headers);
        const raw = await req.text();
        if (raw.length > max) return err('Pyynt\u00f6 on liian suuri.', 413, c.headers);
        let body; try { body = JSON.parse(raw); } catch { return err('Virheellinen pyynt\u00f6.', 400, c.headers); }
        const model = String((body && body.model) || 'gemini-flash-latest');
        if (!allowedModel(env, model)) return err('Mallia ei sallita.', 400, c.headers);
        const clean = cleanRequest(body.request);
        if (!clean) return err('Pyynt\u00f6\u00e4 ei sallita.', 400, c.headers);
        const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
          method: 'POST', headers: { ...key, 'content-type': 'application/json' }, body: JSON.stringify(clean) });
        return new Response(r.body, { status: r.status, headers: { ...c.headers, 'content-type': 'application/json' } });
      }
    } catch (e) {
      return err('Gemini-palveluun ei saatu yhteytt\u00e4.', 502, c.headers);
    }
    return err('Tuntematon osoite.', 404, c.headers);
  }
};
