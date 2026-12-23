// Resúmenes TV · service worker de los avisos.
// El servidor de avisos manda un aviso vacío; aquí se mira qué resúmenes nuevos hay de tus equipos
// (data/ultimos.json) y se enseña la notificación. Tus equipos solo se guardan en este navegador.
const C = "avisos-v1";
const leer = async (k, d) => { const r = await (await caches.open(C)).match("/__" + k); return r ? r.json() : d; };
const poner = async (k, v) => (await caches.open(C)).put("/__" + k, new Response(JSON.stringify(v)));
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("message", e => {
  const m = e.data || {};
  if (m.tipo === "prueba") e.waitUntil(poner("prueba", 1));
  if (m.tipo === "equipos") e.waitUntil((async () => {
    await poner("equipos", m.equipos || []);
    if (m.vistos) await poner("vistos", [...new Set([...m.vistos, ...(await leer("vistos", []))])].slice(0, 600));
  })());
});
self.addEventListener("push", e => e.waitUntil((async () => {
  if (await leer("prueba", 0)) {   // el aviso de prueba que se manda al activar
    await (await caches.open(C)).delete("/__prueba");
    return self.registration.showNotification("✅ Avisos activados", { icon: "/icono-192.png", badge: "/insignia-96.png", body: "Así te avisaremos cuando salga el resumen de tus equipos ⚽", tag: "rtv-prueba", data: { url: "/" } });
  }
  const eq = new Set(await leer("equipos", [])), vistos = new Set(await leer("vistos", []));
  let nuevos = [];
  try {
    const d = await (await fetch("/data/ultimos.json?t=" + Date.now(), { cache: "no-store" })).json();
    nuevos = (d.videos || []).filter(v => !vistos.has(v.id) && (eq.has(v.lg + "|" + v.home) || eq.has(v.lg + "|" + v.away)));
  } catch (err) {}
  await poner("vistos", [...new Set([...nuevos.map(v => v.id), ...vistos])].slice(0, 600));
  const base = { icon: "/icono-192.png", badge: "/insignia-96.png" };
  if (!nuevos.length) return self.registration.showNotification("Resúmenes TV", { ...base, body: "Hay resúmenes nuevos de tus equipos ⚽", tag: "rtv", data: { url: "/" } });
  for (const v of nuevos.slice(0, 3))
    await self.registration.showNotification(`⚽ ${v.home} ${v.score ? v.score[0] + "–" + v.score[1] : "–"} ${v.away}`, {
      ...base, body: `Ya está el resumen oficial · ${v.liga}${v.round ? " · Jornada " + v.round : ""}`, image: v.thumb, tag: v.id, data: { url: v.url } });
})()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data?.url || "/"));
});
