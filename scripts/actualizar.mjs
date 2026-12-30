// ============================================================================
//  ACTUALIZAR RESÚMENES TV
//  Se ejecuta cada pocos minutos en GitHub Actions (pasada rápida) y cada 6 h a fondo. Consulta YouTube y football-data.org
//  y escribe data/datos.json (lo que lee la web) y AVISOS.md (lo que hay que revisar).
//  Variables de entorno: YOUTUBE_API_KEY (obligatoria), FOOTBALL_DATA_TOKEN (opcional).
// ============================================================================
import { readFile, writeFile } from "node:fs/promises";
import { LIGAS, TEMPORADA_DESDE, CALENDARIO_PREMIER_RESPALDO, CLASIFICACION_RESPALDO, CORRECCIONES, NOMBRES } from "./ajustes.mjs";

const RAIZ = new URL("../", import.meta.url);
const SALIDA = new URL("data/datos.json", RAIZ);
const AVISOS = new URL("AVISOS.md", RAIZ);
const EQUIPOS = new URL("data/equipos.json", RAIZ);   // goleadores de cada equipo
const YT_KEY = process.env.YOUTUBE_API_KEY;
const FD_TOKEN = process.env.FOOTBALL_DATA_TOKEN;
const CACHE = new URL("data/cache.json", RAIZ);
const avisos = [];
let unidadesYouTube = 0;
// Pasada RÁPIDA (cada pocos minutos): solo relee las listas de las jornadas más recientes y las subidas nuevas,
// y reutiliza lo ya guardado en data/cache.json. Pasada COMPLETA (cada 6 h o con COMPLETA=1): lo relee todo.
const HORAS_COMPLETA = 6;
let cache = { canales: {}, listas: {}, items: {}, fichas: {}, espn: {}, completa: "" };
let rapido = false;

// ---------------------------------------------------------------- utilidades
const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pausa = ms => new Promise(r => setTimeout(r, ms));
const segundos = iso => { const m = iso?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const duracion = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };

async function youtube(ruta, params) {
  const u = new URL("https://www.googleapis.com/youtube/v3/" + ruta);
  Object.entries({ ...params, key: YT_KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
  for (let intento = 1; ; intento++) {
    const r = await fetch(u); unidadesYouTube++;
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if (intento < 3 && r.status >= 500) { await pausa(2000 * intento); continue; }
    throw new Error("YouTube " + r.status + ": " + (j.error?.message || "error"));
  }
}
let ultimaFD = 0;
async function futbolData(ruta) {   // plan gratuito: 10 llamadas por minuto → una cada 6,5 s
  const espera = ultimaFD + (+process.env.PAUSA_FD || 6500) - Date.now(); if (espera > 0) await pausa(espera);
  ultimaFD = Date.now();
  const r = await fetch("https://api.football-data.org/v4/" + ruta, { headers: { "X-Auth-Token": FD_TOKEN } });
  if (!r.ok) throw new Error("football-data " + r.status);
  return r.json();
}
async function paginas(ruta, params, max) {
  let todo = [], token = "";
  do { const r = await youtube(ruta, { ...params, maxResults: 50, ...(token ? { pageToken: token } : {}) }); todo.push(...(r.items || [])); token = r.nextPageToken || ""; }
  while (token && todo.length < max);
  return todo;
}
async function fichas(ids) {   // título, miniatura, duración y si se puede incrustar (1 unidad cada 50)
  const F = {}, faltan = rapido ? ids.filter(id => !cache.fichas[id]) : ids;
  if (rapido) for (const id of ids) if (cache.fichas[id]) F[id] = cache.fichas[id];
  for (let k = 0; k < faltan.length; k += 50) {
    const r = await youtube("videos", { part: "snippet,contentDetails,status", id: faltan.slice(k, k + 50).join(",") });
    for (const v of r.items || []) F[v.id] = cache.fichas[v.id] =
      { id: v.id, snippet: { title: v.snippet.title, publishedAt: v.snippet.publishedAt, thumbnails: { high: v.snippet.thumbnails?.high || v.snippet.thumbnails?.medium || v.snippet.thumbnails?.default } },
        contentDetails: { duration: v.contentDetails?.duration }, status: { embeddable: v.status?.embeddable } };
  }
  return F;
}
const mini = i => ({ snippet: { title: i.snippet.title, publishedAt: i.snippet.publishedAt, resourceId: { videoId: i.snippet.resourceId.videoId } }, contentDetails: { videoPublishedAt: i.contentDetails?.videoPublishedAt } });
async function itemsLista(id, max, paginasRapido) {   // en pasada rápida: solo las primeras páginas, unidas a lo guardado
  if (!rapido || !cache.items[id]) return (cache.items[id] = (await paginas("playlistItems", { part: "snippet,contentDetails", playlistId: id }, max)).map(mini));
  const nuevos = (await paginas("playlistItems", { part: "snippet,contentDetails", playlistId: id }, paginasRapido * 50)).map(mini);
  const ids = new Set(nuevos.map(i => i.snippet.resourceId.videoId));
  return (cache.items[id] = [...nuevos, ...cache.items[id].filter(i => !ids.has(i.snippet.resourceId.videoId))]);
}

// ---------------------------------------------------------- nombres de equipos
function parEquipos(titulo) {   // [A, B] si el título nombra un partido
  const segs = titulo.split("|").map(s => s.replace(/\(?\b\d+\s*[-–:]\s*\d+\b\)?/g, " – ").replace(/\s+/g, " ").trim());
  for (const s of segs) {
    let p = s.split(/\s+vs\.?\s+|\s+[-–]\s+/i).map(x => x.replace(/[\s–-]+$/, "").trim()).filter(Boolean);
    if (p.length !== 2 && /^[^a-z]+$/.test(s) && (s.match(/-/g) || []).length === 1) p = s.split("-");
    if (p.length === 2 && p.every(x => /[A-Za-zÀ-ÿ]{3}/.test(x) && !/highlight|resumen|résumé|matchday|journée|bundesliga|serie a|laliga|ligue 1/i.test(x))) return p.map(x => x.trim());
  }
  return null;
}
const GENERICAS = new Set("borussia eintracht olympique stade paris racing club sporting real city united town manchester fc sc sv vfb vfl tsg rb bayer 1899 1904 1846 berlin highlights highlight goal goals gol tor tore scores scored score matchday bundesliga extended all every from and the vs resumo liga".split(" "));
function palabrasEquipo(titulo) {
  const ROTULO = /journ[ée]e|\bweek\b|matchday|\bround\b|ligue 1|serie a|bundesliga|premier league|laliga|highlights|resumen|r[ée]sum[ée]/i;   // partes que son competición o jornada
  const segs = titulo.split("|").map(s => s.trim()).filter(s => !ROTULO.test(s) || /\svs\.?\s/i.test(s));
  if (!segs.length) segs.push(titulo.split("|")[0].trim());
  const seg = segs.find(s => /\svs\.?\s/i.test(s)) || segs.find(s => /\s[-–]\s/.test(s)) || segs.find(s => /^[^a-z\d]+-[^a-z\d]+$/.test(s)) || segs[0];
  return new Set(norm(seg).replace(/\(?\d+\s*[-–:]\s*\d+\)?/g, " ").split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !GENERICAS.has(w)));
}
function clave(s) {   // "Manchester Utd" = "Manchester United FC", "Hull" = "Hull City AFC"…
  s = norm(s).replace(/[^a-z0-9 ]/g, " ").replace(/\butd\b/g, "united").replace(/\b(fc|afc|town|hotspur|albion|hove|and|wanderers)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!/^manchester/.test(s)) s = s.replace(/\s(city|united)$/, "");
  return s.replace(/^nott m /, "nottingham ");
}
function jornadaPorCalendario(cal, titulo) {
  const m = titulo.split("|")[0].replace(/\(\s*\d+\s*[-–:]\s*\d+\s*\)/g, "").split(/\s+vs\.?\s+/i);
  if (m.length !== 2) return null;
  const a = clave(m[0]), b = clave(m[1]);
  for (const p of cal) if (clave(p.local) === a && clave(p.visitante) === b) return p;
  return null;
}
function unoPorPartido(items) {   // primero los fijados a mano, luego los más largos
  const fuera = [];
  for (const o of [...items].sort((a, b) => (!!b.forzado - !!a.forzado) || b.seg - a.seg)) {
    const w = palabrasEquipo(o.titulo);
    if (fuera.some(k => o.partido && k.partido ? k.partido === o.partido : k.jornada === o.jornada && [...w].some(x => k.w.has(x)))) continue;
    fuera.push({ ...o, w });
  }
  return fuera.map(({ w, ...o }) => o);
}

// jornada de un resumen que no está en ninguna lista: la que diga el título; si no, la del partido del calendario
// (football-data) cuyos dos equipos nombra; si no (ESPN no da jornadas), la de los resúmenes subidos esos mismos días.
function jornadaSuelta(titulo, f, cal, crudos, l) {
  const m = l.jornadaTitulo && titulo.match(l.jornadaTitulo);
  if (m) return +m[1];
  const t = new Set(norm(titulo).split(/[^a-z0-9]+/)), dia = 864e5;
  const p = (cal || []).filter(p => p.jornada != null && p.eqL && p.hora && Math.abs(new Date(f) - new Date(p.hora)) < 8 * dia)
    .find(p => [...palabrasDe(p.eqL)].some(w => t.has(w)) && [...palabrasDe(p.eqV)].some(w => t.has(w)));
  if (p) return p.jornada;
  const cerca = crudos.filter(o => o.jornada != null && o.fecha && Math.abs(new Date(o.fecha) - new Date(f)) < 3 * dia);
  if (!cerca.length) return null;
  const votos = {}; for (const o of cerca) votos[o.jornada] = (votos[o.jornada] || 0) + 1;
  return +Object.entries(votos).sort((a, b) => b[1] - a[1])[0][0];
}

// ------------------------------------------------------------------ una liga
async function cargarLiga(l, calendario) {
  let canal = rapido && cache.canales[l.handle];
  if (!canal) { const c = (await youtube("channels", { part: "contentDetails", forHandle: l.handle })).items?.[0];
    canal = c && (cache.canales[l.handle] = { id: c.id, contentDetails: { relatedPlaylists: { uploads: c.contentDetails.relatedPlaylists.uploads } } }); }
  if (!canal) throw new Error("no encuentro el canal " + l.handle);
  const fecha = i => i.contentDetails?.videoPublishedAt || i.snippet.publishedAt || "";
  let crudos = [];   // { id, titulo, jornada, partido }

  if (l.lista) {
    const [a, b] = await Promise.all([itemsLista(l.lista, 1500, 1),
                                      itemsLista(canal.contentDetails.relatedPlaylists.uploads, l.subidas || 0, 1)]);
    for (const i of [...a, ...b]) {
      if (!l.filtro.test(i.snippet.title) || fecha(i) < TEMPORADA_DESDE) continue;
      const p = l.porCalendario ? jornadaPorCalendario(calendario || [], i.snippet.title) : null;
      if (l.porCalendario && !p) continue;
      crudos.push({ id: i.snippet.resourceId.videoId, titulo: i.snippet.title, jornada: p?.jornada ?? null, partido: p ? p.jornada + ":" + p.local + "|" + p.visitante : null });
    }
  } else if (l.listas) {
    let listas;
    if (rapido && cache.listas[l.id]) {   // la primera página trae las listas recién creadas (p. ej. la de la jornada nueva)
      const nuevas = (await paginas("playlists", { part: "snippet", channelId: canal.id }, 50)).map(p => ({ id: p.id, snippet: { title: p.snippet.title, publishedAt: p.snippet.publishedAt } }));
      const ids = new Set(nuevas.map(p => p.id));
      listas = cache.listas[l.id] = [...nuevas, ...cache.listas[l.id].filter(p => !ids.has(p.id))];
    } else listas = cache.listas[l.id] = (await paginas("playlists", { part: "snippet", channelId: canal.id }, 1000)).map(p => ({ id: p.id, snippet: { title: p.snippet.title, publishedAt: p.snippet.publishedAt } }));
    const jornadas = listas.filter(p => !l.excluir?.test(p.snippet.title) && (!l.listasDesde || p.snippet.publishedAt >= l.listasDesde))
      .map(p => { const m = p.snippet.title.match(l.listas); return m && { id: p.id, jornada: +m[1] }; }).filter(Boolean);
    if (!jornadas.length) throw new Error("no encuentro listas con el nombre configurado");
    const recientes = new Set([...new Set(jornadas.map(j => j.jornada))].sort((a, b) => b - a).slice(0, 2));   // las 2 últimas jornadas
    for (const j of jornadas) {
      const items = rapido && cache.items[j.id] && !recientes.has(j.jornada) ? cache.items[j.id] : await itemsLista(j.id, 100, 2);
      for (const i of items) crudos.push({ id: i.snippet.resourceId.videoId, titulo: i.snippet.title, jornada: j.jornada, fecha: fecha(i) });
    }
    // red de seguridad: la liga a veces sube un resumen y se olvida de meterlo en la lista de su jornada.
    // Se miran también las últimas subidas del canal y se coloca cada resumen suelto en su jornada.
    if (l.subidasExtra) {
      const ya = new Set(crudos.map(o => o.id));
      const subidas = await itemsLista(canal.contentDetails.relatedPlaylists.uploads, l.subidas || 150, 1);
      for (const i of subidas) {
        const id = i.snippet.resourceId.videoId, t = i.snippet.title, f = fecha(i);
        if (ya.has(id) || !l.subidasExtra.test(t) || f < TEMPORADA_DESDE) continue;
        const j = jornadaSuelta(t, f, calendario, crudos, l);
        if (j == null) { console.log(`  ${l.nombre}: resumen suelto sin jornada: ${t}`); continue; }
        const w = palabrasEquipo(t);   // ese partido ya tiene su resumen en la lista (la liga a veces sube una segunda versión): fuera
        if (crudos.some(o => o.jornada === j && (() => { const k = palabrasEquipo(o.titulo), n = [...w].filter(x => k.has(x)).length; return n >= Math.min(2, w.size, k.size) && n > 0; })())) continue;
        console.log(`  ${l.nombre}: resumen fuera de su lista, añadido a la J${j}: ${t}`);
        crudos.push({ id, titulo: t, jornada: j, fecha: f }); ya.add(id);
      }
    }
  }

  crudos = crudos.filter(o => o.titulo !== "Private video" && o.titulo !== "Deleted video");
  if (l.excluir) crudos = crudos.filter(o => !l.excluir.test(o.titulo));
  if (l.soloTitulos) crudos = crudos.filter(o => l.soloTitulos.test(o.titulo));
  if (l.soloPartidos) crudos = crudos.filter(o => parEquipos(o.titulo));
  if (l.jornadaTitulo) crudos = crudos.map(o => { const m = o.titulo.match(l.jornadaTitulo); return m ? { ...o, jornada: +m[1] } : o; });

  // correcciones a mano
  if (l.fijos) {
    const js = new Set(Object.keys(l.fijos).map(Number));
    crudos = crudos.filter(o => !js.has(o.jornada));
    for (const [j, ids] of Object.entries(l.fijos)) for (const id of ids) crudos.push({ id, jornada: +j, forzado: true, partido: "fijo:" + id });
  }
  if (l.forzar) {
    const ids = new Set(Object.values(l.forzar).flat());
    crudos = crudos.filter(o => !ids.has(o.id));
    for (const [j, lista] of Object.entries(l.forzar)) for (const id of lista) crudos.push({ id, jornada: +j, forzado: true });
  }

  // fichas de YouTube: título real, duración, miniatura, si se puede incrustar
  const F = await fichas([...new Set(crudos.map(o => o.id))]);
  const vistos = new Set();
  let items = [];
  for (const o of crudos) {
    const f = F[o.id]; if (!f || vistos.has(o.id)) continue;
    const seg = segundos(f.contentDetails?.duration);
    if (!o.forzado && (seg < 60 || (l.maxMinutos && seg > l.maxMinutos * 60))) continue;
    vistos.add(o.id);
    items.push({ ...o, titulo: f.snippet.title, seg, f });
  }
  if (l.unoPorPartido) items = unoPorPartido(items);

  return items.map(o => {
    const t = o.f.snippet.thumbnails || {};
    return { id: o.id, lg: l.id, round: o.jornada, title: o.titulo, date: o.f.contentDetails?.videoPublishedAt || o.f.snippet.publishedAt,
             thumb: (t.high || t.medium || t.default || {}).url || "", dur: duracion(o.seg), embed: o.f.status?.embeddable !== false };
  });
}

// ------------------------------------------------------ marcador de cada vídeo
// Cruza el título del vídeo con los partidos terminados de su jornada: el partido cuyos dos equipos
// aparecen en el título (por nombre, nombre corto o siglas) y con más palabras en común.
const GEN_EQ = new Set("club futbol football calcio sport sports real association de la del".split(" "));
const palabrasDe = eq => new Set([...norm([eq?.name, eq?.shortName].filter(Boolean).join(" ")).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !GEN_EQ.has(w)),
                                   ...(eq?.tla ? [eq.tla.toLowerCase()] : [])]);
function resultadoPara(v, cal) {
  if (!cal || v.round == null) return null;
  const t = new Set(norm(v.title).split(/[^a-z0-9]+/));
  let mejor = null, max = 0;
  for (const p of cal) {
    if (!p.terminado || p.goles?.[0] == null) continue;
    if (p.jornada == null ? !(new Date(p.hora) <= new Date(v.date) && new Date(v.date) - new Date(p.hora) < 8 * 864e5) : p.jornada !== v.round) continue;
    const a = [...palabrasDe(p.eqL)].filter(w => t.has(w)).length, b = [...palabrasDe(p.eqV)].filter(w => t.has(w)).length;
    if (a && b && a + b > max) { max = a + b; mejor = p; }
  }
  return mejor && { local: mejor.eqL.shortName || mejor.eqL.name, visitante: mejor.eqV.shortName || mejor.eqV.name, goles: mejor.goles };
}

// Marcador escrito en el título por la propia liga: "SEVILLA FC 6 - 1 MÁLAGA CF | …" o "Le Mans - Brest (0-2) | …"
const capital = s => s.toLowerCase().replace(/(^|[\s\-.(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Fc|Cf|Afc|Ac|As|Ss|Ssc|Rc|Rcd|Ud|Cd|Sc|Rb|Vfb|Vfl|Tsg|Fsv|Psg|Ogc|Losc|Bvb)\b/g, x => x.toUpperCase());
function marcadorTitulo(titulo) {
  const s = titulo.split("|")[0].replace(/^Resumo:\s*/i, "").replace(/\s*\(Liga[^)]*\)\s*$/i, "").trim();   // "Resumo: A 3-1 B (Liga 26/27 #16)"
  let m = s.match(/^(.+?)\s(\d{1,2})\s*-\s*(\d{1,2})\s(.+)$/);
  if (m && /\p{L}{3}/u.test(m[1]) && /\p{L}{3}/u.test(m[4])) return { local: capital(m[1].trim()), visitante: capital(m[4].trim()), goles: [+m[2], +m[3]] };
  m = s.match(/^(.+?)\s+(?:vs\.?|-)\s+(.+?)\s*\((\d{1,2})\s*-\s*(\d{1,2})\)/i);
  if (m) return { local: capital(m[1].trim()), visitante: capital(m[2].trim()), goles: [+m[3], +m[4]] };
  return null;
}

// ------------------------------------------------------- football-data.org
async function datosFutbol(l) {
  const [tabla, partidos] = [await futbolData(`competitions/${l.futbolData}/standings`), await futbolData(`competitions/${l.futbolData}/matches`)];
  const total = (tabla.standings || []).find(s => s.type === "TOTAL")?.table || [];
  const filas = total.map(f => [f.team.shortName || f.team.name, f.playedGames, f.won, f.draw, f.lost, f.points]);
  const calendario = (partidos.matches || []).map(m => ({ jornada: m.matchday, local: m.homeTeam.name || m.homeTeam.shortName, visitante: m.awayTeam.name || m.awayTeam.shortName,
    terminado: ["FINISHED", "AWARDED"].includes(m.status), hora: m.utcDate, estado: m.status,
    eqL: m.homeTeam, eqV: m.awayTeam, goles: [m.score?.fullTime?.home, m.score?.fullTime?.away] }));
  const escudos = {};   // escudo de cada equipo (lo da football-data)
  for (const m of [...total.map(f => f.team), ...(partidos.matches || []).flatMap(m => [m.homeTeam, m.awayTeam])])
    if (m?.crest) escudos[m.shortName || m.name] = m.crest;
  return { filas, calendario, escudos };
}

// ESPN (sin clave): para ligas que football-data no da gratis. Mismo formato que datosFutbol.
// El calendario se pide día a día y se guarda en la caché (los días ya jugados no se vuelven a pedir).
async function espn(ruta) {
  await pausa(+process.env.PAUSA_FD ? 0 : 250);
  const r = await fetch("https://site.api.espn.com/apis/" + ruta);
  if (!r.ok) throw new Error("ESPN " + r.status);
  return r.json();
}
const ESTADO_ESPN = s => /FULL_TIME|FINAL|FT|END/i.test(s) ? "FINISHED" : /POSTPONED/i.test(s) ? "POSTPONED" : /CANCEL/i.test(s) ? "CANCELLED"
  : /SUSPEND|ABANDON/i.test(s) ? "SUSPENDED" : /HALF/i.test(s) ? "PAUSED" : /PROGRESS|LIVE|FIRST|SECOND|EXTRA/i.test(s) ? "IN_PLAY" : "TIMED";
async function datosEspn(l, hoy) {
  const tabla = await espn(`v2/sports/soccer/${l.espn}/standings`);
  const ent = tabla.children?.[0]?.standings?.entries || [];
  const st = (e, n) => +(e.stats.find(s => s.name === n)?.value ?? 0);
  const filas = ent.map(e => ({ e, r: st(e, "rank") })).sort((a, b) => (a.r || 99) - (b.r || 99) || st(b.e, "points") - st(a.e, "points"))
    .map(({ e }) => [e.team.displayName, st(e, "gamesPlayed"), st(e, "wins"), st(e, "ties"), st(e, "losses"), st(e, "points")]);
  const escudos = Object.fromEntries(ent.map(e => [e.team.displayName, e.team.logos?.[0]?.href]).filter(x => x[1]));
  // días: desde el inicio de temporada hasta dentro de 3 semanas
  const dia = d => d.toISOString().slice(0, 10).replace(/-/g, "");
  const dias = cache.espn[l.id] ??= {};
  const desde = new Date(TEMPORADA_DESDE), hasta = new Date(+hoy + 21 * 864e5);
  for (let d = new Date(desde); d <= hasta; d = new Date(+d + 864e5)) {
    const k = dia(d), dif = (d - hoy) / 864e5;
    const refrescar = !dias[k] || (dif > -4 && dif < 2) || (!rapido && dif > -10);   // los recientes y próximos se vuelven a pedir
    if (!refrescar) continue;
    try {
      const sb = await espn(`site/v2/sports/soccer/${l.espn}/scoreboard?dates=${k}`);
      dias[k] = (sb.events || []).map(ev => { const c = ev.competitions?.[0]?.competitors || [], h = c.find(x => x.homeAway === "home"), a = c.find(x => x.homeAway === "away");
        return { hora: ev.date, estado: ESTADO_ESPN(ev.status?.type?.name || ""), local: h?.team?.displayName, visitante: a?.team?.displayName,
          logoL: h?.team?.logo, logoV: a?.team?.logo, goles: [h?.score, a?.score].map(x => x == null || x === "" ? null : +x) }; });
    } catch (e) { if (!dias[k]) throw e; }
  }
  const vistos = new Set(), calendario = [];
  for (const ps of Object.values(dias)) for (const p of ps) {
    const k = p.local + "|" + p.visitante; if (!p.local || vistos.has(k + p.hora)) continue; vistos.add(k + p.hora);
    calendario.push({ jornada: null, local: p.local, visitante: p.visitante, terminado: p.estado === "FINISHED", hora: p.hora, estado: p.estado,
      eqL: { name: p.local, shortName: p.local }, eqV: { name: p.visitante, shortName: p.visitante }, goles: p.estado === "FINISHED" ? p.goles : [null, null] });
    if (p.logoL) escudos[p.local] ??= p.logoL; if (p.logoV) escudos[p.visitante] ??= p.logoV;
  }
  return { filas, calendario, escudos };
}

// ------------------------------------------------------------- principal
async function main() {
  if (!YT_KEY) throw new Error("Falta YOUTUBE_API_KEY");
  let previo = {};
  try { previo = JSON.parse(await readFile(SALIDA, "utf8")); } catch {}
  try { cache = { ...cache, ...JSON.parse(await readFile(CACHE, "utf8")) }; } catch {}
  rapido = process.env.COMPLETA !== "1" && !!cache.completa && Date.now() - new Date(cache.completa) < HORAS_COMPLETA * 36e5;
  if (!rapido) cache.fichas = {};   // en la completa se refresca todo (títulos, si se puede incrustar…)
  console.log(rapido ? "Pasada rápida (jornadas recientes)" : "Pasada completa");
  const hoy = new Date();
  const fechaTxt = hoy.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" });

  // 1) calendarios y clasificaciones
  const futbol = {};
  if (FD_TOKEN) {
    for (const l of LIGAS) if (l.futbolData) {
      try { futbol[l.id] = await datosFutbol(l); }
      catch (e) { avisos.push(`${l.nombre}: football-data no respondió (${e.message}). Se usan los datos anteriores.`); }
    }
  }
  for (const l of LIGAS) if (l.espn) {
    try { futbol[l.id] = await datosEspn(l, hoy); }
    catch (e) { avisos.push(`${l.nombre}: ESPN no respondió (${e.message}). Se usan los datos anteriores.`); }
  }
  if (!FD_TOKEN) avisos.push("Falta FOOTBALL_DATA_TOKEN: las clasificaciones no se actualizan y la Premier usa el calendario de respaldo.");

  const calendarioDe = l => futbol[l.id]?.calendario?.length ? futbol[l.id].calendario
    : l.id === "epl" ? Object.entries(CALENDARIO_PREMIER_RESPALDO).flatMap(([j, ps]) => ps.map(p => { const [local, visitante] = p.split("|"); return { jornada: +j, local, visitante, terminado: true }; })) : null;

  // 2) vídeos de cada liga (si una falla, se conservan sus vídeos anteriores)
  const videos = [];
  for (const l of LIGAS) {
    try {
      const v = await cargarLiga(l, calendarioDe(l));
      if (!v.length && (previo.videos || []).some(x => x.lg === l.id)) throw new Error("no ha devuelto ningún vídeo");
      videos.push(...v);
    } catch (e) {
      avisos.push(`${l.nombre}: no se pudo actualizar (${e.message}). Se mantienen los vídeos anteriores.`);
      videos.push(...(previo.videos || []).filter(x => x.lg === l.id));
    }
  }
  videos.sort((a, b) => b.date.localeCompare(a.date));

  // marcador de cada vídeo (para "los partidos con más goles"): manda el resultado oficial de football-data;
  // si aún no lo tiene, el que escribe la liga en el título. Si no coinciden, se corrige también el título que se muestra.
  for (const l of LIGAS) {
    const cal = futbol[l.id]?.calendario;
    const vs = videos.filter(v => v.lg === l.id);
    let distintos = 0;
    for (const v of vs) {
      const r = cal ? resultadoPara(v, cal) : null, t = marcadorTitulo(v.title);
      if (r && t && (r.goles[0] !== t.goles[0] || r.goles[1] !== t.goles[1])) {
        distintos++; console.log(`  marcador distinto (manda football-data ${r.goles.join("-")}): ${v.title.slice(0, 70)}`);
        v.title = v.title.replace(/\(\s*\d{1,2}\s*-\s*\d{1,2}\s*\)/, `(${r.goles[0]}-${r.goles[1]})`).replace(/(\s)\d{1,2}\s*-\s*\d{1,2}(\s)/, `$1${r.goles[0]} - ${r.goles[1]}$2`);
      }
      const goles = r?.goles || t?.goles;
      const nom = x => NOMBRES?.[l.id]?.[x] || x;
      if (goles) { v.home = nom(r?.local || t.local); v.away = nom(r?.visitante || t.visitante); v.score = goles; }
      else if (cal) { delete v.home; delete v.away; delete v.score; }
    }
    console.log(`${l.nombre}: ${vs.filter(v => v.score).length} de ${vs.length} vídeos con marcador${distintos ? ` (${distintos} título corregido)` : ""}`);
  }

  // correcciones a mano de ajustes.mjs (marcador o título de un vídeo concreto)
  for (const [id, c] of Object.entries(CORRECCIONES || {})) {
    const v = videos.find(x => x.id === id); if (!v) continue;
    if (c.marcador) v.score = c.marcador;
    if (c.titulo) v.title = c.titulo;
  }

  // 3) clasificaciones
  const clasificaciones = {};
  for (const l of LIGAS) {
    const fd = futbol[l.id]?.filas;
    clasificaciones[l.id] = fd?.length ? { fecha: fechaTxt, zonas: l.zonas, filas: fd.map(f => [NOMBRES?.[l.id]?.[f[0]] || f[0], ...f.slice(1)]) }
      : previo.clasificaciones?.[l.id] || (CLASIFICACION_RESPALDO[l.id] && { fecha: CLASIFICACION_RESPALDO.fecha, zonas: l.zonas, filas: CLASIFICACION_RESPALDO[l.id] });
  }

  // 3b) calendario: próximos partidos de cada liga (los 10 días siguientes; los que están en juego también)
  const proximos = {};
  for (const l of LIGAS) {
    const cal = futbol[l.id]?.calendario;
    if (!cal) { if (previo.proximos?.[l.id]) proximos[l.id] = previo.proximos[l.id].filter(p => new Date(p.hora) > hoy - 3 * 36e5); continue; }
    const nom = x => NOMBRES?.[l.id]?.[x] || x;
    // los 10 días siguientes al primer partido pendiente (así, en un parón, se ve cuándo vuelve la liga)
    const pend = cal.filter(p => !p.terminado && p.hora && !["POSTPONED", "CANCELLED", "SUSPENDED"].includes(p.estado) && new Date(p.hora) > hoy - 3 * 36e5)
      .sort((a, b) => a.hora.localeCompare(b.hora));
    const hasta = pend.length ? new Date(pend[0].hora).getTime() + 10 * 864e5 : 0;
    proximos[l.id] = pend.filter(p => new Date(p.hora) < hasta)
      .map(p => ({ j: p.jornada, hora: p.hora, local: nom(p.eqL.shortName || p.eqL.name), visitante: nom(p.eqV.shortName || p.eqV.name),
        ...(["IN_PLAY", "PAUSED"].includes(p.estado) ? { vivo: true } : {}) }));
  }

  // 3b2) goleadores de cada equipo (solo en la pasada completa: 1 llamada más por liga)
  let fichasEq = {};
  try { fichasEq = JSON.parse(await readFile(EQUIPOS, "utf8")); } catch {}
  if (FD_TOKEN && !rapido) for (const l of LIGAS) if (l.futbolData) {
    try {
      const nom = x => NOMBRES?.[l.id]?.[x] || x;
      const gol = await futbolData(`competitions/${l.futbolData}/scorers?limit=100`);
      const liga = {};
      for (const s of gol.scorers || []) {
        const e = liga[nom(s.team?.shortName || s.team?.name)] ??= { goleadores: [] };
        e.goleadores.push({ n: s.player?.name, g: s.goals || 0, a: s.assists || 0, p: s.penalties || 0, pj: s.playedMatches || null });
      }
      fichasEq[l.id] = liga;
    } catch (e) { console.log(`${l.nombre}: no se pudieron leer los goleadores (${e.message})`); }
  }

  // 3c) escudos, con el mismo nombre que se muestra en la web
  const escudos = {};
  for (const l of LIGAS) {
    const e = futbol[l.id]?.escudos;
    escudos[l.id] = e ? Object.fromEntries(Object.entries(e).map(([n, u]) => [NOMBRES?.[l.id]?.[n] || n, u])) : previo.escudos?.[l.id] || {};
  }

  // 4) cruce: partidos terminados (hace más de 24 h) frente a vídeos encontrados
  for (const l of LIGAS) {
    const cal = futbol[l.id]?.calendario; if (!cal) continue;
    if (l.espn) {   // sin jornadas en el calendario: partido a partido
      const nom = x => NOMBRES?.[l.id]?.[x] || x;
      for (const p of cal) if (p.terminado && new Date(p.hora) < new Date(hoy - 26 * 3600e3) && !(l.sinVideo || []).includes(p.local + "|" + p.visitante)
          && !videos.some(v => v.lg === l.id && v.home === nom(p.local) && v.away === nom(p.visitante)))
        avisos.push(`${l.nombre}: falta el resumen del ${nom(p.local)}–${nom(p.visitante)} (${p.hora.slice(0, 10)}).`);
      continue;
    }
    // faltan: solo partidos terminados hace más de 26 h (da tiempo a que suban el vídeo)
    // sobran: frente a todos los partidos ya terminados, aunque sean de ayer
    const viejos = {}, jugados = {};
    const sinVideo = p => (l.sinVideo || []).some(x => { const [a, b] = x.split("|").map(norm), L = norm(p.local), V = norm(p.visitante), ok = (y, n) => y === "*" || n.includes(y);
      return (ok(a, L) && ok(b, V)) || (a !== "*" && b !== "*" && ok(a, V) && ok(b, L)); });
    for (const p of cal) if (p.terminado && !sinVideo(p)) {
      jugados[p.jornada] = (jugados[p.jornada] || 0) + 1;
      if (new Date(p.hora) < new Date(hoy - 26 * 3600e3)) viejos[p.jornada] = (viejos[p.jornada] || 0) + 1;
    }
    for (const j of Object.keys(jugados)) {
      const hay = videos.filter(v => v.lg === l.id && v.round === +j).length;
      if (viejos[j] && hay < viejos[j]) avisos.push(`${l.nombre} J${j}: ${hay} de ${viejos[j]} partidos con vídeo.`);
      if (hay > jugados[j] && !cal.some(p => p.jornada === +j && !p.terminado)) avisos.push(`${l.nombre} J${j}: ${hay} vídeos para ${jugados[j]} partidos (sobra alguno).`);
    }
  }

  const datos = { actualizado: hoy.toISOString(), ligas: LIGAS.map(({ id, nombre, color, pais, soloYouTube }) => ({ id, nombre, color, pais, soloYouTube: !!soloYouTube })), videos, clasificaciones, proximos, escudos };
  await writeFile(SALIDA, JSON.stringify(datos));
  await writeFile(EQUIPOS, JSON.stringify(fichasEq));
  if (!rapido) cache.completa = new Date().toISOString();
  await writeFile(CACHE, JSON.stringify(cache));
  await writeFile(AVISOS, `# Avisos\n\nÚltima actualización: ${hoy.toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}\n\n` +
    (avisos.length ? avisos.map(a => "- " + a).join("\n") : "Todo en orden: cada jornada terminada tiene todos sus vídeos.") + "\n");
  // para el aviso por correo (GitHub Actions): lista de avisos, vacía si todo está en orden
  if (process.env.AVISOS_TXT) await writeFile(process.env.AVISOS_TXT, avisos.length ? "Hay jornadas que revisar en Resúmenes TV:\n\n" + avisos.map(a => "- " + a).join("\n") + "\n\nCorrígelo en scripts/ajustes.mjs (forzar) o pásale los enlaces a Claude.\n" : "");
  console.log(`${videos.length} vídeos · ${unidadesYouTube} unidades de YouTube · ${avisos.length} avisos`);
  avisos.forEach(a => console.log("AVISO: " + a));
}

main().catch(e => { console.error(e); process.exit(1); });
