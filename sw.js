/* sw.js — قشرة التطبيق تتخزن، وطلبات سوبابيس مبتتخزنش أبدًا */
var CACHE = "hudoor-shell-v3";
var SCOPE = self.registration.scope;

function abs(p) { return new URL(p, SCOPE).href; }

var SHELL = [
  abs("./"),
  abs("./index.html"),
  abs("./manifest.json"),
  abs("./icon-192.png"),
  abs("./icon-512.png"),
  abs("./icon-maskable-512.png"),
  abs("./apple-touch-icon.png")
];

/* أي طلب بيروح لسوبابيس أو لأي API ميتلمسش خالص */
function isApi(url) {
  if (url.hostname === "supabase.co" || url.hostname.endsWith(".supabase.co")) return true;
  if (url.hostname.endsWith(".supabase.in")) return true;
  if (url.pathname.indexOf("/rest/v1/") >= 0) return true;
  if (url.pathname.indexOf("/auth/v1/") >= 0) return true;
  if (url.pathname.indexOf("/storage/v1/") >= 0) return true;
  if (url.pathname.indexOf("/realtime/v1/") >= 0) return true;
  return false;
}

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return k === CACHE ? null : caches.delete(k);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  /* سوبابيس وواجهات الـ API: نت وخلاص، مفيش كاش */
  if (isApi(url)) return;

  /* خطوط جوجل وأي حاجة بره الموقع: نت وخلاص */
  if (url.origin !== self.location.origin) return;

  /* فتح الصفحة: نجرب النت الأول (عشان التحديثات توصل)، ولو مفيش نت نفتح القشرة */
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(abs("./index.html"), copy); });
          return res;
        })
        .catch(function () {
          return caches.match(abs("./index.html")).then(function (hit) {
            return hit || caches.match(abs("./")) || new Response(
              "<!doctype html><meta charset=utf-8><h1>مفيش نت</h1>",
              { headers: { "Content-Type": "text/html; charset=utf-8" } }
            );
          });
        })
    );
    return;
  }

  /* الأيقونات والـ manifest: من الكاش الأول وبنحدّثه في الخلفية */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (res) {
          if (res && res.ok) caches.open(CACHE).then(function (c) { c.put(req, res); });
        }).catch(function () { });
        return hit;
      }
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
