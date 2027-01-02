// =====================================================================
//  Resúmenes TV · avisos (Web Push)
//  · POST /suscribir {subscription, equipos}  → guarda quién quiere aviso y de qué equipos
//  · POST /baja {endpoint}                     → borra la suscripción
//  · POST /sorteo {id, equipos, endpoint}    → da (o recupera) el código del sorteo de ese dispositivo
//  · GET  /clave                               → clave pública VAPID (la usa la web al suscribir)
//  · cada 10 min (cron): lee https://resumenestv.com/data/ultimos.json y, por cada resumen nuevo,
//    manda un aviso VACÍO a quienes siguen a alguno de sus equipos. El propio navegador (sw.js)
//    descarga después qué hay de nuevo y muestra la notificación. Así no hay que cifrar nada.
//  No guarda nombres, correos ni teléfonos: solo la dirección técnica del aviso y los equipos.
// =====================================================================
const ORIGENES = ["https://resumenestv.com", "https://www.resumenestv.com", "http://localhost:8790"];
const MAX_ENVIOS = 40;
const SORTEO_HASTA = "2027-01-10T22:59:59Z";             // domingo 10 de enero, 23:59 hora peninsular
const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";       // sin 0/O, 1/I/L para que no se confundan al copiarlo   // el plan gratuito permite 50 peticiones salientes por ejecución

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...h } });
const cors = req => { const o = req.headers.get("origin"); return ORIGENES.includes(o) ? { "access-control-allow-origin": o, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type", vary: "origin" } : {}; };

async function conf(env, k) { return (await env.DB.prepare("SELECT v FROM config WHERE k=?").bind(k).first())?.v ?? null; }
async function ponConf(env, k, v) { await env.DB.prepare("INSERT INTO config (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, v).run(); }

// Claves VAPID: se crean solas la primera vez y se guardan en la base de datos
async function claves(env) {
  let c = await conf(env, "vapid");
  if (!c) {
    const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    c = JSON.stringify({ privada: await crypto.subtle.exportKey("jwk", par.privateKey), publica: b64u(await crypto.subtle.exportKey("raw", par.publicKey)) });
    await ponConf(env, "vapid", c);
  }
  const { privada, publica } = JSON.parse(c);
  return { publica, firmar: await crypto.subtle.importKey("jwk", privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
}
async function jwt(k, aud, sub) {
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const datos = `${enc({ typ: "JWT", alg: "ES256" })}.${enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })}`;
  return `${datos}.${b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.firmar, new TextEncoder().encode(datos)))}`;
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), h = cors(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (u.pathname === "/clave") return json({ publica: (await claves(env)).publica }, 200, h);
    if (req.method === "POST" && u.pathname === "/suscribir") {
      const b = await req.json().catch(() => null), s = b?.subscription;
      const equipos = [...new Set((b?.equipos || []).filter(x => typeof x === "string" && x.length < 80 && /^[a-z0-9]+\|/.test(x)))].slice(0, 40);
      if (!s?.endpoint?.startsWith("https://") || s.endpoint.length > 1000 || !s.keys?.p256dh || !s.keys?.auth) return json({ error: "suscripción no válida" }, 400, h);
      await env.DB.batch([
        env.DB.prepare("INSERT INTO subs (endpoint,p256dh,auth,creado) VALUES (?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth").bind(s.endpoint, s.keys.p256dh, s.keys.auth, new Date().toISOString()),
        env.DB.prepare("DELETE FROM eq WHERE endpoint=?").bind(s.endpoint),
        ...equipos.map(e => env.DB.prepare("INSERT OR IGNORE INTO eq (endpoint,equipo) VALUES (?,?)").bind(s.endpoint, e)),
      ]);
      return json({ ok: true, equipos: equipos.length }, 200, h);
    }
    if (req.method === "POST" && u.pathname === "/sorteo") {
      if (Date.now() > Date.parse(SORTEO_HASTA)) return json({ cerrado: true }, 200, h);
      const b = await req.json().catch(() => null);
      const id = typeof b?.id === "string" && /^[a-f0-9]{24}$/.test(b.id) ? b.id : null;
      const equipos = [...new Set((b?.equipos || []).filter(x => typeof x === "string" && x.length < 80 && /^[a-z0-9]+\|/.test(x)))].slice(0, 40);
      if (!id || !equipos.length) return json({ error: "datos no válidos" }, 400, h);
      // la ★ solo si ese dispositivo tiene de verdad los avisos activados en nuestro servidor
      const avisos = typeof b.endpoint === "string" && b.endpoint.length < 1000 && await env.DB.prepare("SELECT 1 FROM subs WHERE endpoint=?").bind(b.endpoint).first() ? 1 : 0;
      const ahora = new Date().toISOString();
      const ya = await env.DB.prepare("SELECT codigo FROM sorteo WHERE id=?").bind(id).first();
      if (ya) await env.DB.prepare("UPDATE sorteo SET equipos=?, avisos=?, actualizado=? WHERE id=?").bind(equipos.join(","), avisos, ahora, id).run();
      else for (let i = 0; i < 6; i++) {
        const c = "RTV-" + [...crypto.getRandomValues(new Uint8Array(4))].map(x => LETRAS[x % LETRAS.length]).join("");
        const r = await env.DB.prepare("INSERT OR IGNORE INTO sorteo (id,codigo,equipos,avisos,creado,actualizado) VALUES (?,?,?,?,?,?)").bind(id, c, equipos.join(","), avisos, ahora, ahora).run();
        if (r.meta.changes) break;
      }
      const f = await env.DB.prepare("SELECT codigo, avisos FROM sorteo WHERE id=?").bind(id).first();
      return f ? json({ codigo: f.codigo, avisos: !!f.avisos }, 200, h) : json({ error: "inténtalo de nuevo" }, 500, h);
    }
    if (req.method === "POST" && u.pathname === "/baja") {
      const b = await req.json().catch(() => null);
      if (b?.endpoint) await env.DB.batch([env.DB.prepare("DELETE FROM eq WHERE endpoint=?").bind(b.endpoint), env.DB.prepare("DELETE FROM subs WHERE endpoint=?").bind(b.endpoint)]);
      return json({ ok: true }, 200, h);
    }
    if (req.method === "POST" && u.pathname === "/prueba") {   // aviso de prueba al activar (solo a esa suscripción)
      const b = await req.json().catch(() => null);
      const s = b?.endpoint && await env.DB.prepare("SELECT endpoint FROM subs WHERE endpoint=?").bind(b.endpoint).first();
      if (!s) return json({ error: "no suscrito" }, 404, h);
      const k = await claves(env), aud = new URL(s.endpoint).origin;
      const r = await fetch(s.endpoint, { method: "POST", headers: { TTL: "600", Urgency: "high", "Content-Length": "0", Authorization: `vapid t=${await jwt(k, aud, env.CONTACTO)}, k=${k.publica}` } });
      return json({ ok: r.ok, estado: r.status }, 200, h);
    }
    if (u.pathname === "/estado") {   // números sin datos personales, para comprobar que funciona
      const n = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM subs) s, (SELECT COUNT(*) FROM eq) e, (SELECT COUNT(*) FROM sorteo) c").first();
      return json({ suscripciones: n.s, equipos: n.e, codigosSorteo: n.c, ultimaRevision: await conf(env, "revisado") }, 200, h);
    }
    return json({ error: "no encontrado" }, 404, h);
  },

  async scheduled(_ev, env) {
    const r = await fetch(`${env.SITIO}/data/ultimos.json?t=${Date.now()}`, { cf: { cacheTtl: 0 } });
    if (!r.ok) return;
    const feed = (await r.json()).videos || [];
    const vistos = new Set(JSON.parse((await conf(env, "vistos")) || "null") || []);
    const primeraVez = !(await conf(env, "vistos"));
    const nuevos = feed.filter(v => !vistos.has(v.id));
    await ponConf(env, "vistos", JSON.stringify([...new Set([...feed.map(v => v.id), ...vistos])].slice(0, 600)));
    await ponConf(env, "revisado", new Date().toISOString());
    if (primeraVez || !nuevos.length) return;
    const equipos = [...new Set(nuevos.flatMap(v => [v.lg + "|" + v.home, v.lg + "|" + v.away]))];
    const marcas = equipos.map(() => "?").join(",");
    const destinos = (await env.DB.prepare(`SELECT DISTINCT s.endpoint FROM subs s JOIN eq e ON e.endpoint=s.endpoint WHERE e.equipo IN (${marcas}) LIMIT ${MAX_ENVIOS}`).bind(...equipos).all()).results;
    if (!destinos.length) return;
    const k = await claves(env), jwts = {};
    const borrar = [];
    await Promise.all(destinos.map(async ({ endpoint }) => {
      const aud = new URL(endpoint).origin;
      jwts[aud] ??= jwt(k, aud, env.CONTACTO);
      const res = await fetch(endpoint, { method: "POST", headers: { TTL: "43200", Urgency: "high", "Content-Length": "0", Authorization: `vapid t=${await jwts[aud]}, k=${k.publica}` } }).catch(() => null);
      if (res && (res.status === 404 || res.status === 410)) borrar.push(endpoint);   // el usuario quitó el permiso
    }));
    if (borrar.length) await env.DB.batch(borrar.flatMap(e => [env.DB.prepare("DELETE FROM eq WHERE endpoint=?").bind(e), env.DB.prepare("DELETE FROM subs WHERE endpoint=?").bind(e)]));
    await env.DB.prepare(`UPDATE subs SET avisos=avisos+1 WHERE endpoint IN (${destinos.map(() => "?").join(",")})`).bind(...destinos.map(d => d.endpoint)).run();
  },
};
