// Laver img/icon-*.png, apple-touch-icon.png og og.jpg ud fra logoet i js/ui.js. Kør: node tools/make_icons.mjs
import { chromium } from 'playwright'; import fs from 'node:fs';
const LOGO = fs.readFileSync('js/ui.js', 'utf8').match(/export const LOGO = '(.+?)';/)[1];
const n = JSON.parse(fs.readFileSync('data/meta.json')), f = x => x.toLocaleString('da-DK');
const b = await chromium.launch(), p = await b.newPage();
const shot = async (w, h, html, path, o = {}) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden}</style>` + html); await p.waitForTimeout(400); await p.screenshot({ path, ...o }); };
for (const [s, file] of [[192, 'icon-192.png'], [512, 'icon-512.png'], [180, 'apple-touch-icon.png']])
  await shot(s, s, `<div style="width:100%;height:100%;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#4a2f16,#1c120a)"><div style="width:68%;height:68%">${LOGO}</div></div>`, 'img/' + file);
await shot(1200, 630, `<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@500&display=swap" rel="stylesheet"><div style="width:1200px;height:630px;background:radial-gradient(circle at 82% 45%,#7a4a17,#24170c 62%);color:#fbeed6;font-family:Inter,sans-serif;display:flex;align-items:center;padding:0 80px;gap:40px"><div style="flex:1"><div style="font:600 112px Fraunces,Georgia,serif;letter-spacing:-2px">Ølish</div><div style="font:600 44px/1.2 Fraunces,Georgia,serif;margin-top:14px;color:#f7bf63">Specialøl, forklaret –<br>og hvor den er billigst</div><div style="font-size:27px;margin-top:34px;color:#d8c4a0">${f(n.in_stock)} øl · ${n.shops} danske butikker · ${f(n.producers)} bryggerier</div></div><div style="width:360px;height:360px">${LOGO}</div></div>`, 'img/og.jpg', { type: 'jpeg', quality: 88 });
await b.close(); console.log('ikoner lavet');
