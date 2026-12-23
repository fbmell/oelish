// D3 og topojson hentes først, når en side skal tegne et kort eller en graf (de fylder ca. 100 kB, og de fleste sider bruger dem ikke).
const URLS = ['https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js', 'https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js'];
let P = null;
// → true, når begge er klar; false uden forbindelse (offline, blokeret CDN) eller efter 8 s, så siden ikke hænger
export function needD3(ms = 8000) {
  if (window.d3 && window.topojson) return Promise.resolve(true);
  if (!P) P = Promise.all(URLS.map(u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }))).then(() => true).catch(() => { P = null; return false; });
  return Promise.race([P, new Promise(ok => setTimeout(() => ok(false), ms))]);
}
