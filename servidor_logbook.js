// IndoorIRT · intermediario con el Logbook de Concept2 (Cloudflare Worker)
// Guarda el secreto de la API: la app nunca lo ve.
// Variables a cargar en Cloudflare (Settings → Variables and Secrets):
//   C2_ID      → ID de cliente (texto)
//   C2_SECRET  → secreto de cliente (tipo "Secret")
//   C2_BASE    → https://log.concept2.com   (o https://log-dev.concept2.com para pruebas)
//   IRT_VMIN   → versión mínima de la app para subir al Logbook (texto, ej. 1.11). Vacío = sin control.
const ORIGEN = 'https://nano7798.github.io';
const SCOPE = 'user:read,results:write';
const vNum = v => String(v || '0').split('.').map(x => parseInt(x, 10) || 0);
const vMenor = (a, b) => { const A = vNum(a), B = vNum(b); for (let i = 0; i < Math.max(A.length, B.length); i++) { if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) < (B[i] || 0); } return false; };

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': ORIGEN,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-IRT-V',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const base = (env.C2_BASE || 'https://log.concept2.com').replace(/\/$/, '');
    const u = new URL(req.url);
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    const pasa = async r => new Response(await r.text(), { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
    const api = { 'Accept': 'application/vnd.c2logbook.v1+json', 'Authorization': req.headers.get('Authorization') || '' };
    try {
      if (u.pathname === '/config') return json({ base, client_id: env.C2_ID, scope: SCOPE, vmin: env.IRT_VMIN || null });

      // versiones viejas de la app: no pueden conectar ni subir (la app muestra este mensaje)
      if (env.IRT_VMIN && req.method === 'POST' && (u.pathname === '/token' || u.pathname === '/results')) {
        const v = req.headers.get('X-IRT-V');
        if (!v || vMenor(v, env.IRT_VMIN))
          return json({ error: 'version', message: `Actualizá IndoorIRT a la versión ${env.IRT_VMIN} o más nueva: cerrá la app del todo y volvé a abrirla.` }, 426);
      }

      if (u.pathname === '/token' && req.method === 'POST') {
        const b = await req.json();
        const f = new URLSearchParams({ client_id: env.C2_ID, client_secret: env.C2_SECRET, scope: SCOPE });
        if (b.refresh_token) { f.set('grant_type', 'refresh_token'); f.set('refresh_token', b.refresh_token); }
        else { f.set('grant_type', 'authorization_code'); f.set('code', b.code || ''); f.set('redirect_uri', b.redirect_uri || ''); }
        return pasa(await fetch(base + '/oauth/access_token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: f }));
      }

      if (u.pathname === '/me' && req.method === 'GET')
        return pasa(await fetch(base + '/api/users/me', { headers: api }));

      if (u.pathname === '/results' && req.method === 'POST')
        return pasa(await fetch(base + '/api/users/me/results', { method: 'POST', headers: { ...api, 'Content-Type': 'application/json' }, body: await req.text() }));

      return json({ error: 'no encontrado' }, 404);
    } catch (e) {
      return json({ error: String(e) }, 500);
    }
  }
};
