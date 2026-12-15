// =====================================================================
//  Resúmenes TV · páginas para Google
//  A partir de data/datos.json crea una página propia (con su dirección) para:
//    · cada partido      /resumen/<local>-<visitante>-<liga>-j<n>/
//    · cada jornada      /liga/<liga>/jornada-<n>/
//    · cada liga         /liga/<liga>/
//    · cada equipo       /equipo/<equipo>/
//  y además sitemap.xml y robots.txt. Se ejecuta en GitHub Actions justo antes de publicar;
//  estas páginas no se guardan en el repositorio (se crean de nuevo en cada publicación).
// =====================================================================
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { MARCA, SITIO, TEMPORADA_DESDE } from "./ajustes.mjs";

const RAIZ = new URL("../", import.meta.url);
const d = JSON.parse(await readFile(new URL("data/datos.json", RAIZ), "utf8"));
let FE = {}; try { FE = JSON.parse(await readFile(new URL("data/equipos.json", RAIZ), "utf8")); } catch {}
const BASE = SITIO.replace(/\/$/, "");
const T0 = new Date(TEMPORADA_DESDE).getFullYear(), TEMPORADA = `${T0}/${String(T0 + 1).slice(2)}`;
const LG = Object.fromEntries(d.ligas.map(l => [l.id, l]));
const RUTA_LIGA = { laliga: "laliga", epl: "premier-league", seriea: "serie-a", bund: "bundesliga", l1: "ligue-1" };

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fecha = iso => new Date(iso).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
const fechaCorta = iso => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
const hora = iso => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
const isoDur = t => { const p = String(t || "").split(":").map(Number); if (!p.length || p.some(isNaN)) return null; const [h, m, s] = p.length === 3 ? p : [0, ...p]; return `PT${h ? h + "H" : ""}${m}M${s}S`; };
const BANDERA = {
  es: '<rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/>',
  en: '<rect width="30" height="20" fill="#fff"/><rect x="12.5" width="5" height="20" fill="#ce1124"/><rect y="7.5" width="30" height="5" fill="#ce1124"/>',
  it: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#009246"/><rect x="20" width="10" height="20" fill="#ce2b37"/>',
  de: '<rect width="30" height="20" fill="#ffce00"/><rect width="30" height="13.34" fill="#dd0000"/><rect width="30" height="6.67" fill="#000"/>',
  fr: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#002654"/><rect x="20" width="10" height="20" fill="#ce1126"/>' };
const escudo = (lg, t) => d.escudos?.[lg]?.[t] ? `<img class="esc" src="${esc(d.escudos[lg][t])}" alt="" loading="lazy" width="20" height="20">` : "";
const flag = lg => BANDERA[LG[lg]?.pais] ? `<svg class="flag" viewBox="0 0 30 20" aria-hidden="true">${BANDERA[LG[lg].pais]}</svg>` : "";

// ------------------------------------------------------------- direcciones
const urlLiga = lg => `/liga/${RUTA_LIGA[lg] || lg}/`;
const urlJornada = (lg, n) => `${urlLiga(lg)}jornada-${n}/`;
const urlEquipo = nombre => `/equipo/${slug(nombre)}/`;
// equipos: los de la clasificación de cada liga
const equipos = [];
for (const l of d.ligas) for (const [i, f] of (d.clasificaciones?.[l.id]?.filas || []).entries())
  equipos.push({ lg: l.id, nombre: f[0], pos: i + 1, fila: f });
// solo partidos con sus dos equipos ya identificados (así la dirección de la página no cambia después)
const deLiga = new Set(equipos.map(e => e.lg + "|" + e.nombre));
d.videos = d.videos.filter(v => v.home && deLiga.has(v.lg + "|" + v.home) && deLiga.has(v.lg + "|" + v.away));
const usados = new Set();
for (const v of [...d.videos].sort((a, b) => a.date.localeCompare(b.date))) {   // los antiguos se quedan con su dirección
  let s = `${slug(v.home)}-${slug(v.away)}-${RUTA_LIGA[v.lg] || v.lg}${v.round ? "-j" + v.round : ""}`;
  if (usados.has(s)) s += "-" + slug(v.id);
  usados.add(s); v.url = `/resumen/${s}/`;
}
const marcador = v => v.score ? `${v.score[0]}–${v.score[1]}` : "";
const nombrePartido = v => v.home ? `${v.home} ${marcador(v)} ${v.away}` : v.title.split("|")[0].trim();


// ------------------------------------------------------------- plantilla
const CSS = `:root{color-scheme:light dark;--bg:light-dark(#f3f6f1,#07170f);--ink:light-dark(#0b2116,#e8f1ea);--card:light-dark(#fff,#0f2a1c);--line:light-dark(#d6e2d8,#1f4330);--mute:light-dark(#53685b,#9db5a5);--lime:#e4ff3c;--hot:#ff4d2e;--link:light-dark(#0e5a37,#b9f5cf)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif}
h1,h2,h3{font-family:"Barlow Condensed",Impact,sans-serif;line-height:1.05;margin:0}
a{color:var(--link)}:focus-visible{outline:3px solid var(--lime);outline-offset:2px}
.bar{background:#061f14;color:#fff}.bar .in{max-width:1100px;margin:0 auto;padding:10px max(5vw,16px);display:flex;align-items:center;gap:8px 18px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;font:800 26px/1 "Barlow Condensed",Impact,sans-serif;color:#fff;text-decoration:none}.brand svg{width:32px;height:32px}
.ligas{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;max-width:100%}.ligas a{flex:none}.ligas a{display:flex;align-items:center;gap:7px;color:#dcefe3;text-decoration:none;font-weight:600;font-size:15px;padding:8px 10px;border-radius:999px}
.ligas a:hover,.ligas a[aria-current]{background:rgba(255,255,255,.1)}
main{max-width:1100px;margin:0 auto;padding:clamp(18px,3vw,36px) max(5vw,16px) 48px;display:grid;gap:28px}
.migas{font-size:14px;color:var(--mute)}.migas a{color:var(--mute)}
.flag{width:21px;height:14px;border-radius:2px;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.15);vertical-align:-2px}
h1{font-size:clamp(34px,5vw,56px);text-wrap:balance}h1 b{color:var(--hot)}h2{font-size:30px;margin-bottom:12px}
.sub{color:var(--mute);margin:8px 0 0}
.player{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#000}.player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.player a.yt{position:absolute;inset:0;display:grid;place-items:center;text-decoration:none}.player img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.75}
.player a.yt span{position:relative;background:#ff0033;color:#fff;font-weight:700;padding:14px 22px;border-radius:999px}
.acc{display:flex;gap:10px;flex-wrap:wrap}.btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font-weight:600;text-decoration:none}
.lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.p{display:grid;grid-template-columns:110px 1fr;gap:12px;align-items:center;background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:8px;text-decoration:none;color:var(--ink)}
.p:hover{border-color:var(--link)}.p img{width:110px;aspect-ratio:16/9;object-fit:cover;border-radius:9px;background:#0b2116}
.p b{display:block;font-weight:600;line-height:1.3}.p small{color:var(--mute);font-size:13px}
.jornadas{display:flex;flex-wrap:wrap;gap:8px}.jornadas a{min-width:56px;text-align:center;padding:9px 12px;border-radius:10px;background:var(--card);border:1.5px solid var(--line);text-decoration:none;color:var(--ink);font-weight:600}
table{border-collapse:collapse;width:100%;font-size:15px;background:var(--card);border-radius:14px;overflow:hidden}th,td{padding:8px 10px;text-align:center;border-bottom:1px solid var(--line)}th:nth-child(2),td:nth-child(2){text-align:left}
th{font-size:13px;color:var(--mute);font-weight:600}tr.yo td{background:light-dark(#fbffd9,#203a12);font-weight:700}td a{color:var(--ink)}
.cal{display:grid;gap:6px}.cal div{display:grid;grid-template-columns:120px 1fr;gap:10px;background:var(--card);border:1.5px solid var(--line);border-radius:12px;padding:10px 14px}.cal small{color:var(--mute)}.cal span{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.esc{width:20px;height:20px;object-fit:contain;vertical-align:-5px;margin-right:8px}.cal .esc{margin:0}
.dos{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:28px}@media(max-width:850px){.dos{grid-template-columns:1fr}}
.ficha{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:0}.ficha div{background:var(--card);border:1.5px solid var(--line);border-radius:12px;padding:10px 14px}.ficha dt{font-size:13px;color:var(--mute)}.ficha dd{margin:0;font-weight:600}
table.gol th:first-child,table.gol td:first-child{text-align:left}table.gol th:nth-child(2),table.gol td:nth-child(2){text-align:center}
.plantilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.plantilla>div{background:var(--card);border:1.5px solid var(--line);border-radius:12px;padding:12px 16px}
.plantilla h3{font-size:20px;margin-bottom:6px}.plantilla ul{margin:0;padding:0;list-style:none}.plantilla li{padding:4px 0;border-top:1px solid var(--line)}.plantilla li:first-child{border-top:0}.plantilla small{color:var(--mute)}
footer{max-width:1100px;margin:0 auto;padding:24px max(5vw,16px) 40px;color:var(--mute);font-size:14px;border-top:1px solid var(--line)}`;

function pagina({ ruta, titulo, descripcion, imagen, ld = [], liga, cuerpo }) {
  const url = BASE + ruta;
  return `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${url}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#061f14">
<meta property="og:type" content="${ruta.startsWith("/resumen/") ? "video.other" : "website"}"><meta property="og:site_name" content="${esc(MARCA.nombre)}"><meta property="og:locale" content="es_ES">
<meta property="og:url" content="${url}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descripcion)}">
<meta property="og:image" content="${esc(imagen || BASE + "/og.jpg")}"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<script data-goatcounter="https://resumenestv.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
<style>${CSS}</style></head><body>
<header class="bar"><div class="in"><a class="brand" href="/"><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#e4ff3c"/><path d="M14 10.5v15l12.5-7.5z" fill="#0b2116"/></svg>${esc(MARCA.nombre)}</a>
<nav class="ligas" aria-label="Ligas">${d.ligas.map(l => `<a href="${urlLiga(l.id)}"${l.id === liga ? ' aria-current="page"' : ""}>${flag(l.id)}${esc(l.nombre)}</a>`).join("")}</nav></div></header>
<main>${cuerpo}</main>
<footer>${esc(MARCA.nombre)} · ${esc(MARCA.lema)}. Los vídeos son los resúmenes oficiales publicados por cada liga y sus canales en YouTube, y pertenecen a sus dueños.</footer>
</body></html>`;
}
const migas = items => `<nav class="migas" aria-label="Estás en">${items.map(([t, u]) => u ? `<a href="${u}">${esc(t)}</a>` : esc(t)).join(" › ")}</nav>`;
const ldMigas = items => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.filter(([, u]) => u).map(([t, u], i) => ({ "@type": "ListItem", position: i + 1, name: t, item: BASE + u })) });
const tarjeta = (v, extra = "") => `<a class="p" href="${v.url}"><img src="${esc(v.thumb)}" alt="" loading="lazy"><span><b>${esc(nombrePartido(v))}</b><small>${extra || `${flag(v.lg)} ${esc(LG[v.lg].nombre)}${v.round ? " · J" + v.round : ""} · ${fechaCorta(v.date)}`}</small></span></a>`;
const tablaHTML = (lg, resaltar) => { const c = d.clasificaciones?.[lg]; if (!c?.filas?.length) return "";
  return `<table><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>Pts</th></tr></thead><tbody>${c.filas.map((f, i) =>
    `<tr${f[0] === resaltar ? ' class="yo"' : ""}><td>${i + 1}</td><td>${escudo(lg, f[0])}<a href="${urlEquipo(f[0])}">${esc(f[0])}</a></td><td>${f[1]}</td><td>${f[2]}</td><td>${f[3]}</td><td>${f[4]}</td><td><b>${f[5]}</b></td></tr>`).join("")}</tbody></table>`; };
const calHTML = (ps, lg) => `<div class="cal">${ps.map(p => `<div><small>${p.vivo ? "<b>En juego</b>" : `${fechaCorta(p.hora)} · ${hora(p.hora)}`}</small><span>${escudo(lg, p.local)}${esc(p.local)} – ${esc(p.visitante)}${escudo(lg, p.visitante)}</span></div>`).join("")}</div>`;

// ficha del club: datos, goleadores y plantilla (football-data, plan gratuito)
function fichaEquipo(e) {
  const f = FE[e.lg]?.[e.nombre]; if (!f) return "";
  const datos = [f.entrenador && ["Entrenador", f.entrenador], f.estadio && ["Estadio", f.estadio], f.fundado && ["Fundación", f.fundado]].filter(Boolean);
  const gol = (f.goleadores || []).filter(g => g.g > 0).sort((a, b) => b.g - a.g || b.a - a.a).slice(0, 8);
  const grupos = ["Porteros", "Defensas", "Centrocampistas", "Delanteros", "Otros"].map(g => [g, (f.plantilla || []).filter(j => j.g === g)]).filter(([, js]) => js.length);
  return `${datos.length ? `<section><h2>El club</h2><dl class="ficha">${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>` : ""}
${gol.length ? `<section><h2>Goleadores</h2><table class="gol"><thead><tr><th>Jugador</th><th>Goles</th><th>Asist.</th><th>Penaltis</th><th>PJ</th></tr></thead><tbody>${gol.map(g =>
    `<tr><td>${esc(g.n)}</td><td><b>${g.g}</b></td><td>${g.a}</td><td>${g.p}</td><td>${g.pj ?? "–"}</td></tr>`).join("")}</tbody></table></section>` : ""}
${grupos.length ? `<section><h2>Plantilla</h2><div class="plantilla">${grupos.map(([g, js]) => `<div><h3>${g}</h3><ul>${js.map(j => `<li>${esc(j.n)}${j.e ? ` <small>${j.e} años</small>` : ""}</li>`).join("")}</ul></div>`).join("")}</div></section>` : ""}`;
}

// ------------------------------------------------------------- generar
const salida = [];   // [ruta, html, fecha]
const jornadasDe = lg => [...new Set(d.videos.filter(v => v.lg === lg && v.round).map(v => v.round))].sort((a, b) => b - a);

// partidos
for (const v of d.videos) {
  const l = LG[v.lg], nombre = nombrePartido(v);
  const j = v.round ? ` · Jornada ${v.round}` : "";
  const desc = v.home ? `Vídeo oficial con el resumen y los goles del ${v.home} ${v.score[0]}-${v.score[1]} ${v.away}, de la jornada ${v.round} de ${l.nombre} ${TEMPORADA}.`
                      : `Vídeo oficial con el resumen de ${nombre} (${l.nombre} ${TEMPORADA}${j}).`;
  const items = [["Inicio", "/"], [l.nombre, urlLiga(v.lg)], ...(v.round ? [[`Jornada ${v.round}`, urlJornada(v.lg, v.round)]] : []), [nombre]];
  const ld = [ldMigas(items)];
  if (v.embed && !l.soloYouTube) ld.push({ "@context": "https://schema.org", "@type": "VideoObject", name: `Resumen ${nombre}`, description: desc,
    thumbnailUrl: [v.thumb], uploadDate: v.date, ...(isoDur(v.dur) ? { duration: isoDur(v.dur) } : {}), embedUrl: `https://www.youtube.com/embed/${v.id}` });
  const watch = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
  const player = v.embed && !l.soloYouTube
    ? `<div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${esc(v.id)}?rel=0" title="${esc("Resumen " + nombre)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`
    : `<div class="player"><a class="yt" href="${watch}" target="_blank" rel="noopener"><img src="${esc(v.thumb)}" alt=""><span>▶ Ver el resumen en YouTube</span></a></div>`;
  const misma = d.videos.filter(x => x !== v && x.lg === v.lg && x.round && x.round === v.round);
  const delEquipo = n => d.videos.filter(x => x !== v && (x.home === n || x.away === n)).slice(0, 4);
  const conEquipo = v.home ? [v.home, v.away].filter(n => equipos.some(e => e.nombre === n && e.lg === v.lg)) : [];
  const cuerpo = `${migas(items)}
<div><h1>${v.home ? `${esc(v.home)} <b>${marcador(v)}</b> ${esc(v.away)}` : esc(nombre)}</h1>
<p class="sub">${flag(v.lg)} Resumen oficial · ${esc(l.nombre)}${esc(j)} · ${fecha(v.date)}${v.dur ? " · " + esc(v.dur) : ""}</p></div>
${player}
<div class="acc"><a class="btn" href="${watch}" target="_blank" rel="noopener">Ver en YouTube ↗</a>${v.round ? `<a class="btn" href="${urlJornada(v.lg, v.round)}">Toda la jornada ${v.round}</a>` : ""}${conEquipo.map(n => `<a class="btn" href="${urlEquipo(n)}">Más del ${esc(n)}</a>`).join("")}</div>
${misma.length ? `<section><h2>Más resúmenes de la jornada ${v.round}</h2><div class="lista">${misma.map(x => tarjeta(x)).join("")}</div></section>` : ""}
${conEquipo.map(n => { const o = delEquipo(n); return o.length ? `<section><h2>Últimos partidos del ${esc(n)}</h2><div class="lista">${o.map(x => tarjeta(x)).join("")}</div></section>` : ""; }).join("")}`;
  salida.push([v.url, pagina({ ruta: v.url, titulo: `Resumen ${nombre} · ${l.nombre}${j} | ${MARCA.nombre}`, descripcion: desc, imagen: v.thumb, ld, liga: v.lg, cuerpo }), v.date]);
}

// jornadas y ligas
for (const l of d.ligas) {
  const rs = jornadasDe(l.id);
  for (const n of rs) {
    const vs = d.videos.filter(v => v.lg === l.id && v.round === n).sort((a, b) => a.date.localeCompare(b.date));
    const ruta = urlJornada(l.id, n), items = [["Inicio", "/"], [l.nombre, urlLiga(l.id)], [`Jornada ${n}`]];
    const prev = rs.includes(n - 1) ? `<a class="btn" href="${urlJornada(l.id, n - 1)}">← Jornada ${n - 1}</a>` : "", next = rs.includes(n + 1) ? `<a class="btn" href="${urlJornada(l.id, n + 1)}">Jornada ${n + 1} →</a>` : "";
    salida.push([ruta, pagina({ ruta, liga: l.id, titulo: `Resúmenes de la jornada ${n} de ${l.nombre} ${TEMPORADA} | ${MARCA.nombre}`,
      descripcion: `Todos los resúmenes oficiales y goles de la jornada ${n} de ${l.nombre} ${TEMPORADA}: ${vs.slice(0, 4).map(nombrePartido).join(", ")}${vs.length > 4 ? " y más" : ""}.`,
      imagen: vs[0]?.thumb, ld: [ldMigas(items)], cuerpo: `${migas(items)}
<div><h1>${flag(l.id)} ${esc(l.nombre)} · Jornada ${n}</h1><p class="sub">Los resúmenes oficiales de los ${vs.length} partidos de la jornada ${n}, temporada ${TEMPORADA}.</p></div>
<div class="lista">${vs.map(v => tarjeta(v, `${fechaCorta(v.date)}${v.dur ? " · " + v.dur : ""}`)).join("")}</div>
<div class="acc">${prev}${next}<a class="btn" href="${urlLiga(l.id)}">Todas las jornadas de ${esc(l.nombre)}</a></div>` }), vs.map(v => v.date).sort().pop()]);
  }
  const prox = d.proximos?.[l.id] || [];
  const ruta = urlLiga(l.id), items = [["Inicio", "/"], [l.nombre]];
  salida.push([ruta, pagina({ ruta, liga: l.id, titulo: `Resúmenes de ${l.nombre} ${TEMPORADA}: todos los partidos por jornada | ${MARCA.nombre}`,
    descripcion: `Todos los resúmenes oficiales de ${l.nombre} ${TEMPORADA} ordenados por jornada, con la clasificación y los próximos partidos.`,
    ld: [ldMigas(items)], cuerpo: `${migas(items)}
<div><h1>${flag(l.id)} Resúmenes de ${esc(l.nombre)} ${TEMPORADA}</h1><p class="sub">Elige una jornada para ver los resúmenes oficiales de todos sus partidos.</p></div>
<section><h2>Jornadas</h2><div class="jornadas">${rs.map(n => `<a href="${urlJornada(l.id, n)}">J${n}</a>`).join("")}</div></section>
<div class="dos"><section><h2>Clasificación</h2>${tablaHTML(l.id)}</section>
${prox.length ? `<section><h2>Próximos partidos</h2>${calHTML(prox.slice(0, 12), l.id)}</section>` : ""}</div>` }), d.actualizado]);
}

// equipos
for (const e of equipos) {
  const l = LG[e.lg], vs = d.videos.filter(v => v.lg === e.lg && (v.home === e.nombre || v.away === e.nombre));
  if (!vs.length) continue;
  const prox = (d.proximos?.[e.lg] || []).filter(p => p.local === e.nombre || p.visitante === e.nombre);
  const ruta = urlEquipo(e.nombre), items = [["Inicio", "/"], [l.nombre, urlLiga(e.lg)], [e.nombre]];
  salida.push([ruta, pagina({ ruta, liga: e.lg, titulo: `Resúmenes del ${e.nombre} ${TEMPORADA}: todos sus partidos | ${MARCA.nombre}`,
    descripcion: `Todos los resúmenes y goles del ${e.nombre} en ${l.nombre} ${TEMPORADA}. Va ${e.pos}º con ${e.fila[5]} puntos.`,
    imagen: vs[0].thumb, ld: [ldMigas(items)], cuerpo: `${migas(items)}
<div><h1>${d.escudos?.[e.lg]?.[e.nombre] ? `<img src="${esc(d.escudos[e.lg][e.nombre])}" alt="" width="52" height="52" style="width:52px;height:52px;object-fit:contain;vertical-align:-8px;margin-right:12px">` : ""}Resúmenes del ${esc(e.nombre)}</h1><p class="sub">${flag(e.lg)} ${esc(l.nombre)} ${TEMPORADA} · ${e.pos}º con ${e.fila[5]} puntos (${e.fila[2]} G, ${e.fila[3]} E, ${e.fila[4]} P)</p></div>
${prox.length ? `<section><h2>Próximo partido</h2>${calHTML(prox.slice(0, 2), e.lg)}</section>` : ""}
<section><h2>Todos sus partidos</h2><div class="lista">${vs.map(v => tarjeta(v)).join("")}</div></section>
${fichaEquipo(e)}
<section><h2>Clasificación</h2>${tablaHTML(e.lg, e.nombre)}</section>` }), vs[0].date]);
}

// escribir (las carpetas se borran y se crean de nuevo cada vez)
for (const c of ["resumen", "liga", "equipo"]) await rm(new URL(c + "/", RAIZ), { recursive: true, force: true });
for (const [ruta, html] of salida) { const dir = new URL("." + ruta, RAIZ); await mkdir(dir, { recursive: true }); await writeFile(new URL("index.html", dir), html); }
await writeFile(new URL("sitemap.xml", RAIZ), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [["/", d.actualizado], ...salida.map(([r, , f]) => [r, f])].map(([r, f]) => `<url><loc>${BASE}${r}</loc>${f ? `<lastmod>${f.slice(0, 10)}</lastmod>` : ""}</url>`).join("\n") + "\n</urlset>\n");
await writeFile(new URL("robots.txt", RAIZ), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);

// enlaces de la portada: ligas, últimas jornadas y equipos (para que Google llegue a todas las páginas)
const ix = new URL("index.html", RAIZ); let portada = await readFile(ix, "utf8");
const enlaces = `<details class="mapa"><summary>Todas las ligas, jornadas y equipos</summary><nav aria-label="Todas las páginas">${d.ligas.map(l => `<div><a href="${urlLiga(l.id)}"><b>${esc(l.nombre)}</b></a> ${jornadasDe(l.id).slice(0, 3).map(n => `<a href="${urlJornada(l.id, n)}">Jornada ${n}</a>`).join(" ")} · ${equipos.filter(e => e.lg === l.id).map(e => `<a href="${urlEquipo(e.nombre)}">${esc(e.nombre)}</a>`).join(" ")}</div>`).join("")}</nav></details>`;
portada = portada.replace(/<!--ENLACES-->[\s\S]*?<!--\/ENLACES-->/, `<!--ENLACES-->${enlaces}<!--/ENLACES-->`);
await writeFile(ix, portada);
console.log(`${salida.length} páginas creadas (${d.videos.length} partidos) y sitemap.xml`);
