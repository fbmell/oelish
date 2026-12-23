// QR-kode som SVG (qrcode-generator fra CDN, hentes først ved brug). Bruges af synkoden og "Smag sammen".
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
let qrLoad = null;
export const qrSvg = text => (qrLoad = qrLoad || new Promise((ok, no) => { if (window.qrcode) return ok(); const s = document.createElement('script'); s.src = QR_LIB; s.onload = ok; s.onerror = () => { qrLoad = null; no(new Error('QR')); }; document.head.append(s); }))
  .then(() => { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); });
