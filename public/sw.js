// EClub service worker: aplikasi bisa dipasang, halaman offline, dan notifikasi HP (Web Push).
const CACHE = "eclub-v3";
const OFFLINE_URL = "/offline.html";
// Al-Qur'an tanpa internet: halaman baca, teks, dan hurufnya. Diisi hanya setelah anggota membuka /quran.
const QURAN = "eclub-quran-v1";
const QURAN_DATA = ["/quran/v1/arab.json", "/quran/v1/arti.json", "/quran/v1/kata.json", "/quran/v1/tajwid.json", "/quran/v1/lpmq.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== QURAN).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

/** Simpan halaman baca versi terbaru beserta berkas yang dipakainya. Halamannya tidak memuat data pribadi. */
async function simpanQuran() {
  const cache = await caches.open(QURAN);
  const page = await fetch("/quran", { cache: "no-store", credentials: "same-origin" });
  // Dialihkan = disembunyikan admin atau belum masuk: jangan simpan halaman lain sebagai Al-Qur'an.
  if (!page.ok || page.redirected) return void (await cache.delete("/quran"));
  const html = await page.clone().text();
  const files = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+?\.(?:js|css)/g) || [])];
  for (const f of [...files, ...QURAN_DATA]) if (!(await cache.match(f))) await cache.add(f);
  await cache.put("/quran", page);
  // Berkas versi lama dibuang supaya memori HP tidak penuh.
  for (const r of await cache.keys()) {
    const p = new URL(r.url).pathname;
    if (p !== "/quran" && !files.includes(p) && !QURAN_DATA.includes(p)) await cache.delete(r);
  }
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "quran-offline") event.waitUntil(simpanQuran().catch(() => {}));
});

const dariQuran = (key) => caches.open(QURAN).then((c) => c.match(key));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(async () => (url.origin === self.location.origin && url.pathname === "/quran" && (await dariQuran("/quran"))) || caches.match(OFFLINE_URL)),
    );
    return;
  }
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/quran/v1/")) {
    event.respondWith(dariQuran(url.pathname).then((r) => r || fetch(req)));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(fetch(req).catch(async (e) => (await dariQuran(url.pathname)) || Promise.reject(e)));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "EClub";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "eclub",
      // Tanpa ini, kabar baru dengan tag sama (semangat pagi, pengingat malam, tantangan) menggantikan yang kemarin
      // tanpa bunyi dan tanpa muncul di layar, selama yang lama belum dihapus dari HP.
      renotify: true,
      data: { url: data.url || "/dashboard" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/dashboard", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
