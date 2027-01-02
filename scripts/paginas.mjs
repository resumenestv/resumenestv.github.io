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
const CONTACTO = "contacto@resumenestv.com";
const BASE = SITIO.replace(/\/$/, "");
const T0 = new Date(TEMPORADA_DESDE).getFullYear(), TEMPORADA = `${T0}/${String(T0 + 1).slice(2)}`;
const LG = Object.fromEntries(d.ligas.map(l => [l.id, l]));
const RUTA_LIGA = { laliga: "laliga", segunda: "laliga-hypermotion", epl: "premier-league", seriea: "serie-a", bund: "bundesliga", l1: "ligue-1", portugal: "liga-portugal" };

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
  fr: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#002654"/><rect x="20" width="10" height="20" fill="#ce1126"/>',
  pt: '<rect width="30" height="20" fill="#da291c"/><rect width="12" height="20" fill="#046a38"/><circle cx="12" cy="10" r="3.6" fill="#ffe900"/><circle cx="12" cy="10" r="2.2" fill="#da291c"/>' };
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
.cronica{margin:14px 0 4px;line-height:1.6;font-size:1.02rem}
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
table.gol th:first-child,table.gol td:first-child{text-align:left}table.gol th:nth-child(2),table.gol td:nth-child(2){text-align:center}
.legal{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:10px}.legal a{color:var(--mute)}.texto{max-width:760px}.texto h2{font-size:26px;margin:26px 0 8px}.texto p,.texto li{margin:0 0 10px}
.ultimo{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px;align-items:center;background:var(--card);border:1.5px solid var(--line);border-radius:16px;padding:12px;text-decoration:none;color:var(--ink)}
.ultimo:hover{border-color:var(--link)}.ultimo img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;background:#0b2116}.ultimo span{display:grid;gap:8px}
.ultimo small{color:var(--mute);font-size:14px}.ultimo b{font:800 clamp(28px,4vw,40px)/1.05 "Barlow Condensed",sans-serif}.ultimo em{font-style:normal;font-weight:600;color:var(--link)}
@media(max-width:640px){.ultimo{grid-template-columns:1fr}}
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
<meta property="og:image" content="${esc(imagen || BASE + "/og.jpg?v=2")}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/fonts/fuentes.css">
<script data-goatcounter="https://resumenestv.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
<style>${CSS}</style></head><body>
<header class="bar"><div class="in"><a class="brand" href="/"><svg viewBox="0 0 36 36" aria-hidden="true"><rect x="3" y="9" width="30" height="22" rx="5" fill="#e4ff3c"/><path d="M12 9 7.5 3.5M24 9l4.5-5.5" stroke="#e4ff3c" stroke-width="2.4" stroke-linecap="round"/><rect x="7" y="13" width="22" height="14" rx="2.2" fill="#0b2116"/><path d="M18 13v14" stroke="#e4ff3c" stroke-width="1.2"/><circle cx="18" cy="20" r="3.4" fill="none" stroke="#e4ff3c" stroke-width="1.2"/></svg>${esc(MARCA.nombre)}</a>
<nav class="ligas" aria-label="Ligas">${d.ligas.map(l => `<a href="${urlLiga(l.id)}"${l.id === liga ? ' aria-current="page"' : ""}>${flag(l.id)}${esc(l.nombre)}</a>`).join("")}</nav></div></header>
<main>${cuerpo}</main>
<footer>${esc(MARCA.nombre)} · ${esc(MARCA.lema)}. Los vídeos son los resúmenes oficiales publicados por cada liga y sus canales en YouTube, y pertenecen a sus dueños.
<nav class="legal"><a href="/aviso-legal/">Aviso legal</a><a href="/privacidad/">Privacidad</a><a href="/cookies/">Cookies</a><a href="mailto:${CONTACTO}">Contacto</a></nav></footer>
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

// goleadores del equipo (football-data, plan gratuito)
function fichaEquipo(e) {
  const gol = (FE[e.lg]?.[e.nombre]?.goleadores || []).filter(g => g.g > 0).sort((a, b) => b.g - a.g || b.a - a.a).slice(0, 8);
  return gol.length ? `<section><h2>Goleadores</h2><table class="gol"><thead><tr><th>Jugador</th><th>Goles</th><th>Asist.</th><th>Penaltis</th><th>PJ</th></tr></thead><tbody>${gol.map(g =>
    `<tr><td>${esc(g.n)}</td><td><b>${g.g}</b></td><td>${g.a}</td><td>${g.p}</td><td>${g.pj ?? "–"}</td></tr>`).join("")}</tbody></table></section>` : "";
}


// texto propio de cada partido: resultado con matiz y próximo partido de liga
const NUM = ["cero", "uno", "dos", "tres", "cuatro", "cinco"];
const diaHora = iso => { const o = { timeZone: "Europe/Madrid" }, f = new Date(iso);
  return `${f.toLocaleDateString("es-ES", { ...o, weekday: "long" })} ${f.toLocaleDateString("es-ES", { ...o, day: "numeric", month: "long" })} a las ${hora(iso)}`; };
function cronica(v, l) {
  if (!v.home || !v.score) return "";
  const [a, b] = v.score, dif = Math.abs(a - b), j = v.round ? ` en la jornada ${v.round}` : "";
  let frase;
  if (a === b) frase = a === 0 ? `${v.home} y ${v.away} empataron sin goles` : `${v.home} y ${v.away} empataron a ${NUM[a] || a}`;
  else {
    const casa = a > b, w = casa ? v.home : v.away, p = casa ? v.away : v.home, r = `${Math.max(a, b)}-${Math.min(a, b)}`, donde = casa ? "en casa" : "a domicilio";
    frase = dif >= 3 ? `${w} goleó ${r} ${donde} frente a ${p}` : dif === 2 ? `${w} se impuso ${r} ${donde} frente a ${p}` : `${w} ganó por la mínima (${r}) ${donde} frente a ${p}`;
  }
  const textos = [`${frase}${j} de ${l.nombre}.`];
  const sigs = [...new Set([v.home, v.away].map(n => (d.proximos?.[v.lg] || []).find(x => x.local === n || x.visitante === n)).filter(Boolean))];
  if (sigs.length) textos.push(`${sigs.length > 1 ? "Próximos partidos" : "Próximo partido"} de liga: ${sigs.map(x => `${x.local} – ${x.visitante}, el ${diaHora(x.hora)}`).join("; ")} (hora peninsular española).`);
  return `<p class="cronica">${textos.map(esc).join(" ")}</p>`;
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
${cronica(v, l)}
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
${prox.length ? `<section><h2>Próximos partidos</h2>${calHTML(prox.filter(p => new Date(p.hora) - new Date(prox[0].hora) < 4.5 * 864e5), l.id)}</section>` : ""}</div>` }), d.actualizado]);
}

// equipos: pensadas para «resumen del <equipo> hoy» y «cuándo juega el <equipo>»
for (const e of equipos) {
  const l = LG[e.lg], vs = d.videos.filter(v => v.lg === e.lg && (v.home === e.nombre || v.away === e.nombre)).sort((a, b) => b.date.localeCompare(a.date));
  if (!vs.length) continue;
  const ult = vs[0], prox = (d.proximos?.[e.lg] || []).filter(p => p.local === e.nombre || p.visitante === e.nombre);
  const p0 = prox[0], cuando = p0 && (p0.vivo ? "en juego ahora" : `el ${fecha(p0.hora).replace(/ de \d{4}$/, "").replace(", ", " ")} a las ${hora(p0.hora)}`);
  const ruta = urlEquipo(e.nombre), items = [["Inicio", "/"], [l.nombre, urlLiga(e.lg)], [e.nombre]];
  const escudoG = d.escudos?.[e.lg]?.[e.nombre] ? `<img src="${esc(d.escudos[e.lg][e.nombre])}" alt="" width="52" height="52" style="width:52px;height:52px;object-fit:contain;vertical-align:-8px;margin-right:12px">` : "";
  salida.push([ruta, pagina({ ruta, liga: e.lg, titulo: `Resumen del ${e.nombre} hoy: goles y próximo partido | ${MARCA.nombre}`,
    descripcion: `Último partido: ${nombrePartido(ult)} (${l.nombre}${ult.round ? ", jornada " + ult.round : ""}, ${fechaCorta(ult.date)}), con el resumen oficial y los goles.${p0 ? ` Próximo: ${p0.local} – ${p0.visitante}, ${cuando}.` : ""} Va ${e.pos}º con ${e.fila[5]} puntos.`,
    imagen: ult.thumb, ld: [ldMigas(items)], cuerpo: `${migas(items)}
<div><h1>${escudoG}Resumen del ${esc(e.nombre)}</h1><p class="sub">${flag(e.lg)} ${esc(l.nombre)} ${TEMPORADA} · ${e.pos}º con ${e.fila[5]} puntos (${e.fila[2]} G, ${e.fila[3]} E, ${e.fila[4]} P)</p></div>
<section><h2>Último partido</h2><a class="ultimo" href="${ult.url}"><img src="${esc(ult.thumb)}" alt=""><span><small>${flag(ult.lg)} ${esc(l.nombre)}${ult.round ? " · Jornada " + ult.round : ""} · ${fecha(ult.date)}</small><b>${esc(nombrePartido(ult))}</b><em>▶ Ver el resumen y los goles</em></span></a></section>
${prox.length ? `<section><h2>¿Cuándo juega el ${esc(e.nombre)}?</h2><p class="sub" style="margin:0 0 10px">Su próximo partido es ${esc(p0.local)} – ${esc(p0.visitante)}, ${cuando} (hora peninsular española).</p>${calHTML(prox.slice(0, 2), e.lg)}</section>` : ""}
${vs.length > 1 ? `<section><h2>Todos sus partidos</h2><div class="lista">${vs.slice(1).map(v => tarjeta(v)).join("")}</div></section>` : ""}
${fichaEquipo(e)}
<section><h2>Clasificación</h2>${tablaHTML(e.lg, e.nombre)}</section>` }), ult.date]);
}

// páginas legales
const ACTUALIZADO = "2 de enero de 2027";
const legal = (ruta, titulo, cuerpo) => salida.push([ruta, pagina({ ruta, titulo: `${titulo} | ${MARCA.nombre}`, descripcion: `${titulo} de ${MARCA.nombre}.`,
  cuerpo: `${migas([["Inicio", "/"], [titulo]])}<article class="texto"><h1>${titulo}</h1><p class="sub">Última actualización: ${ACTUALIZADO}</p>${cuerpo}</article>` }), null]);
const correo = `<a href="mailto:${CONTACTO}">${CONTACTO}</a>`;
legal("/aviso-legal/", "Aviso legal", `
<h2>Quiénes somos</h2><p>${MARCA.nombre} (${BASE.replace("https://", "")}) es un proyecto personal sin ánimo de lucro que reúne en un mismo sitio los resúmenes oficiales de fútbol que las ligas publican en YouTube, ordenados por liga y jornada. Contacto: ${correo}.</p>
<h2>Contenidos de terceros</h2><p>Los vídeos no están alojados en esta web: se muestran con el reproductor oficial de YouTube o se enlazan a YouTube, y pertenecen a las ligas y canales que los publican. Los nombres, escudos y marcas de ligas y clubes pertenecen a sus titulares y se usan solo para identificar a cada equipo. ${MARCA.nombre} no está afiliada ni patrocinada por ninguna liga ni club.</p>
<p>Los calendarios, resultados, clasificaciones y goleadores proceden de football-data.org y de ESPN, y pueden contener errores o retrasos. Si eres titular de algún contenido y quieres que lo retiremos, escríbenos a ${correo} y lo haremos lo antes posible.</p>
<h2>Uso de la web</h2><p>El acceso es gratuito y no requiere registro. Hacemos lo posible para que la información sea correcta y esté al día, pero no podemos garantizarlo ni respondemos de los contenidos de las webs a las que enlazamos.</p>
<h2>Ley aplicable</h2><p>Esta web se rige por la legislación española.</p>`);
legal("/privacidad/", "Política de privacidad", `
<h2>Resumen</h2><p>No pedimos ni guardamos datos personales como nombre, correo o teléfono: no hay registro, ni formularios, ni boletín.</p>
<h2>Estadísticas de visitas</h2><p>Contamos las visitas con GoatCounter, que no usa cookies, no guarda nada en tu navegador y no identifica a las personas: solo nos dice cuántas visitas tiene cada página, desde qué tipo de dispositivo y país, y desde qué web llegan.</p>
<h2>Lo que se guarda en tu navegador</h2><p>Si eliges equipos en «Mis equipos», esa lista se guarda solo en tu propio navegador (almacenamiento local) para recordarla la próxima vez. También se recuerda qué vídeos no se pueden ver dentro de la web, para abrirlos directamente en YouTube. Esa información nunca sale de tu dispositivo y puedes borrarla cuando quieras desde los ajustes de tu navegador.</p>
<h2>Avisos de resúmenes</h2><p>Si activas «Avísame» en «Mis equipos», tu navegador crea una dirección técnica de avisos (la da el propio navegador: Google, Mozilla, Apple o Microsoft) que guardamos en nuestro servidor de avisos (Cloudflare) junto con la lista de equipos que sigues, solo para mandarte un aviso cuando salga un resumen de esos equipos. No va asociada a tu nombre, correo ni teléfono. Puedes desactivarlo cuando quieras con «Desactivar avisos» o quitando el permiso de notificaciones en tu navegador; entonces la borramos.</p>
<h2>Sorteo de enero de 2027</h2><p>Mientras dure el sorteo (hasta el 10 de enero de 2027), al guardar equipos en «Mis equipos» tu navegador recibe un código (por ejemplo RTV-7K3Q) que guardamos en nuestro servidor de avisos junto con un identificador aleatorio de tu dispositivo, los equipos elegidos, si tienes los avisos activados y la fecha. Sirve solo para comprobar que los códigos que se comentan en el sorteo son reales. No va asociado a tu nombre, correo, teléfono ni cuenta de redes sociales. Lo borraremos cuando termine el sorteo.</p>
<h2>Servicios de terceros</h2><ul>
<li><b>YouTube</b>: los vídeos se reproducen con su reproductor en modo de privacidad mejorada (youtube-nocookie.com) o se abren en YouTube. Al reproducirlos se aplica la política de privacidad de Google.</li>
<li><b>Imágenes</b>: las miniaturas de los vídeos se cargan desde YouTube, y los escudos desde football-data.org y ESPN. Como cualquier imagen en internet, esos servidores reciben la dirección IP de tu dispositivo.</li>
<li><b>Alojamiento</b>: la web está alojada en GitHub Pages y su dominio está gestionado en Cloudflare, que pueden registrar datos técnicos de las conexiones (como la IP) por seguridad.</li></ul>
<h2>Si nos escribes</h2><p>Si nos escribes a ${correo}, usaremos tu correo solo para responderte y no lo cederemos a nadie.</p>
<h2>Tus derechos</h2><p>Puedes ejercer tus derechos de acceso, rectificación o supresión escribiendo a ${correo}, y reclamar ante la Agencia Española de Protección de Datos (aepd.es) si lo consideras necesario.</p>`);
legal("/sorteo/", "Bases del sorteo de enero de 2027", `
<h2>1. Organizador</h2><p>Organiza ${MARCA.nombre} (${BASE.replace("https://", "")}), un proyecto personal sin ánimo de lucro. Contacto: ${correo}. Los premios los paga el organizador de su bolsillo.</p>
<h2>2. Premios</h2><p>Se sortean <b>dos tarjetas regalo de Uber de 20 € cada una</b>: una entre quienes participen en Instagram y otra entre quienes participen en TikTok. El premio no se puede cambiar por dinero. Uber no patrocina, avala ni organiza este sorteo, ni tiene relación con él.</p>
<h2>3. Fechas</h2><p>Se puede participar desde que se publica el sorteo hasta el <b>domingo 10 de enero de 2027 a las 23:59</b> (hora peninsular española). Los ganadores se eligen y se anuncian el <b>lunes 11 de enero de 2027</b> en las publicaciones del sorteo.</p>
<h2>4. Quién puede participar</h2><p>Personas mayores de 18 años que vivan en España. Es gratis y no hace falta comprar nada. Se puede participar en las dos redes, con el mismo código; en cada una, una participación por persona: si alguien comenta varias veces o con varias cuentas, cuenta solo su primer comentario válido.</p>
<h2>5. Cómo participar</h2><ol>
<li>Entra en ${BASE.replace("https://", "")}, pulsa <b>★ Mis equipos</b> y guarda al menos un equipo. Te aparecerá tu código del sorteo (por ejemplo, RTV-7K3Q).</li>
<li>Comenta en la publicación del sorteo <b>tu código y tu equipo o equipos favoritos</b>, y <b>menciona a un amigo</b> al que le vendría bien la web.</li>
<li>En TikTok, además, sigue a la cuenta y dale «me gusta» a la publicación del sorteo.</li>
</ol><p><b>Doble participación:</b> si además activas los avisos («Avísame» en Mis equipos), tu código aparece con una ★ (por ejemplo, RTV-7K3Q★) y cuenta dos veces. Para que cuente, los avisos tienen que seguir activados al cerrar el sorteo.</p>
<h2>6. Cómo se elige al ganador</h2><p>Se comprueba que cada código comentado existe de verdad en nuestro servidor; los códigos inventados, repetidos o copiados de otro comentario no cuentan (si un código aparece varias veces, vale solo el primer comentario que lo publicó). Entre los comentarios válidos de cada red se elige un ganador al azar con una herramienta de sorteos, y también dos suplentes. Antes de darle el premio, le pediremos al ganador una captura de su sección Mis equipos donde se vea su código, para comprobar que es suyo, y en TikTok comprobaremos que sigue la cuenta.</p>
<h2>7. Entrega del premio</h2><p>Escribiremos al ganador por mensaje privado desde la cuenta del sorteo. Si en 7 días no responde o no cumple estas bases, el premio pasa al primer suplente. La tarjeta se entrega por mensaje o por correo electrónico. ${MARCA.nombre} nunca te pedirá contraseñas, datos bancarios ni pagos para darte el premio.</p>
<h2>8. Datos personales</h2><p>Para el sorteo solo usamos lo que tú publicas en el comentario (tu usuario, tu código y tus equipos) y, si ganas, el medio de contacto que nos des para enviarte la tarjeta, que borraremos una vez entregada. El código del sorteo se explica en la <a href="/privacidad/">política de privacidad</a>.</p>
<h2>9. Instagram y TikTok</h2><p>Este sorteo no está patrocinado, avalado ni administrado por Instagram (Meta) ni por TikTok, ni está asociado a ellos. Al participar, cada participante exonera a Instagram y a TikTok de cualquier responsabilidad relacionada con el sorteo.</p>
<h2>10. Aceptación</h2><p>Participar supone aceptar estas bases. Si hay dudas o problemas, escríbenos a ${correo}. El organizador puede dejar fuera participaciones fraudulentas o que no cumplan estas bases.</p>`);
legal("/cookies/", "Política de cookies", `
<h2>¿Usa cookies esta web?</h2><p>${MARCA.nombre} no instala cookies propias, ni de análisis, ni de publicidad. Por eso no verás ningún aviso de cookies.</p>
<h2>Almacenamiento local</h2><table><thead><tr><th>Nombre</th><th>Para qué sirve</th><th>Duración</th></tr></thead><tbody>
<tr><td>vt-mis</td><td>Recordar los equipos que eliges en «Mis equipos»</td><td>Hasta que lo borres</td></tr>
<tr><td>vt-fails</td><td>Recordar qué vídeos no se pueden ver dentro de la web, para abrirlos directamente en YouTube</td><td>Hasta que lo borres</td></tr></tbody></table>
<p>Son datos técnicos, necesarios para funciones que tú eliges, que se quedan en tu navegador y no se envían a ningún sitio.</p>
<h2>YouTube</h2><p>Los vídeos que se ven dentro de la web usan el modo de privacidad mejorada de YouTube (youtube-nocookie.com). Al pulsar reproducir, YouTube puede guardar datos en tu navegador según su propia política de cookies.</p>
<h2>Cómo borrar estos datos</h2><p>Desde los ajustes de tu navegador (privacidad o datos de sitios) puedes borrar en cualquier momento lo que esta web haya guardado.</p>
<p>Si algún día añadimos publicidad o herramientas que usen cookies, te pediremos permiso antes con un aviso.</p>`);

// resúmenes de los últimos 4 días, para los avisos (los lee el servidor de avisos y el sw.js de cada navegador)
const hace4 = Date.now() - 4 * 864e5;
await writeFile(new URL("data/ultimos.json", RAIZ), JSON.stringify({ generado: new Date().toISOString(), videos: d.videos
  .filter(v => new Date(v.date) >= hace4).sort((a, b) => b.date.localeCompare(a.date))
  .map(v => ({ id: v.id, lg: v.lg, liga: LG[v.lg].nombre, home: v.home, away: v.away, score: v.score || null, round: v.round || null, date: v.date, url: v.url, thumb: v.thumb })) }));

// escribir (las carpetas se borran y se crean de nuevo cada vez)
for (const c of ["resumen", "liga", "equipo", "aviso-legal", "privacidad", "cookies", "sorteo"]) await rm(new URL(c + "/", RAIZ), { recursive: true, force: true });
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
