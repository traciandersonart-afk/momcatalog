/* Only public app files are cached here. Personal data stays in local storage. */
const CACHE="momcatalog-pocket-v4";
const ASSETS=[
  "/pocket/",
  "/pocket/pocket.css",
  "/pocket/app.js",
  "/pocket/movies.js",
  "/pocket/manifest.webmanifest",
  "/pocket/fonts/Arvo-700.woff2",
  "/pocket/fonts/Nunito.woff2",
  "/pocket/ranger.webp",
  "/pocket/mom-phone.webp",
  "/pocket/mom-wave.webp",
  "/pocket/fonts/Poppins-Regular.woff",
  "/pocket/fonts/Poppins-Medium.woff",
  "/pocket/fonts/Poppins-SemiBold.woff",
  "/pocket/fonts/Poppins-Bold.woff",
  "/pocket/icon-192.png",
  "/pocket/icon-512.png",
  "/pocket/icon-maskable-512.png",
  "/pocket/apple-touch-icon.png"
];
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("momcatalog-pocket-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||!url.pathname.startsWith("/pocket/"))return;
 if(req.mode==="navigate"){
  if(url.pathname==="/pocket/"||url.pathname==="/pocket/index.html")
   event.respondWith(caches.open(CACHE).then(c=>c.match("/pocket/")).then(hit=>hit||fetch(req)));
  return;
 }
 if(ASSETS.includes(url.pathname))
  event.respondWith(caches.open(CACHE).then(c=>c.match(url.pathname)).then(hit=>hit||fetch(req)));
});
