// Keeps the whole game on the device, so it opens with no internet. The version is a fingerprint of index.html,
// written by `node tools/stamp.js`; a new one makes installed copies fetch the new game.
const VERSION = "415f7dd1c152e8a5";
const CACHE = `box-shift-${VERSION}`, FILES = ["./", "manifest.webmanifest", "icon-180.png", "icon-270.png", "icon-540.png"];

async function install() {
  // Read each file as it arrives: a browser opens only a few connections at once, and an unread file holds on to one.
  const got = await Promise.all(FILES.map(async f => {
    const r = await fetch(f, { cache: "reload" });
    if (!r.ok || r.redirected) throw new Error("A file is missing");
    return { type: r.headers.get("Content-Type") || "", body: await r.arrayBuffer() };
  }));
  // Never keep a stale copy, or a Wi-Fi sign-in page, in place of the game.
  const hash = await crypto.subtle.digest("SHA-256", got[0].body);
  if ([...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16) !== VERSION) throw new Error("Not the expected game");
  const cache = await caches.open(CACHE);
  await Promise.all(got.map(({ type, body }, i) => cache.put(FILES[i], new Response(body, { headers: { "Content-Type": type } }))));
  await self.skipWaiting();
}
async function activate() {
  for (const name of await caches.keys()) if (name.startsWith("box-shift-") && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
}
async function answer(request) {
  const cache = await caches.open(CACHE);
  return await cache.match(request.mode === "navigate" ? "./" : request, { ignoreSearch: true }) || fetch(request);
}
addEventListener("install", e => e.waitUntil(install()));
addEventListener("activate", e => e.waitUntil(activate()));
addEventListener("fetch", e => { if (e.request.method === "GET" && e.request.url.startsWith(self.registration.scope)) e.respondWith(answer(e.request)); });
