import { rbFocus } from './rulesb.js';
import * as Rb from './rulebook.js';
import { lordsModel } from './src/lords.js';
import * as WM from './src/wome.js';
import CHARS from './src/characters.js';
import { KNAME } from './src/wome_act.js';
import { CTB_ES } from './src/wome_ctb.js';
import { newMatch, legalActions, apply, actorOf } from './src/game.js';
import { chooseAction, chooseAssign, chooseCommunity } from './src/ai.js';
import { REG, NATIONS, side } from './src/engine1.js';
import { CARD_TEXT, cardKey } from './src/cards.js';
import { Board3D } from './gl3d.js';
import * as Learn from './src/learn.js';
import * as Net from './src/net.js';

const W = 5690, H = 3921, BW = 2800;
const $ = (s) => document.querySelector(s);
const NC = { E: '#3f9b5a', D: '#8b5a2b', N: '#5aa7d6', R: '#d9b43c', G: '#e6e2d6', I: '#5b3a7a', S: '#b8322a', H: '#e07a2b' };
const FACE = { char: ['⚔', 'Personaje'], army: ['🏰', 'Ejército'], muster: ['✦', 'Alistar'], muster_army: ['✦🏰', 'Alis./Ejér.'], event: ['❖', 'Evento'], will: ['☀', 'Voluntad'], eye: ['👁', 'Ojo'], card: ['🂠', 'Robar carta'], balrog: ['🔥', 'Usar Balrog'], 'faction:recruit': ['⚑', 'Facción: reclutar'], 'faction:play': ['⚑', 'Facción: carta'], 'faction:recruit_play': ['⚑', 'Facción: reclutar/carta'], 'faction:recruit_draw': ['⚑', 'Facción: reclutar/robar'], 'faction:eye': ['👁', 'Facción: Ojo'], 'faction:wild': ['⚑', 'Facción: comodín'] };
const solo = () => cfg.vs !== 'hot';
const SET = { confirm: false, follow: true, speed: 1 }; try { Object.assign(SET, JSON.parse(localStorage.getItem('wotr_set') || '{}')); } catch (e) {}
const saveSet = () => { try { localStorage.setItem('wotr_set', JSON.stringify(SET)); } catch (e) {} };
const REPL = { cur: [], last: [] };
let UNDO = [], lastLabel = '', afterModal = null;
const SN = { FP: 'Pueblos Libres', SH: 'La Sombra' };
let G = null, cfg = { vs: 'ai', human: 'FP', level: 'medium' }, sel = { die: null, from: null, act: null }, oppMark = 0, busy = false, view = { x: 0, y: 0, w: W, h: H };

// ---------- menú ----------
function seg(id, key) { document.querySelectorAll(`#${id} button`).forEach((b) => b.onclick = () => { document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.remove('on')); b.classList.add('on'); cfg[key] = b.dataset.v; if (key === 'vs') $('#aiOpts').style.display = cfg.vs === 'ai' ? '' : 'none'; }); }
$('#rivStrBtn').onclick = (e) => { cfg.rivStr = !cfg.rivStr; e.currentTarget.classList.toggle('on', cfg.rivStr); };
seg('modeSeg', 'vs'); seg('sideSeg', 'human'); seg('lvlSeg', 'level'); $('#altBtn').onclick = () => { const p = $('#altPanel'); p.hidden = !p.hidden; $('#altBtn').textContent = 'Jugar con reglas alternativas ' + (p.hidden ? '▾' : '▴'); }; $('#altEvBtn').onclick = (e) => { cfg.altEvents = !cfg.altEvents; e.currentTarget.classList.toggle('on', cfg.altEvents); }; $('#huntBtn').onclick = (e) => { cfg.huntCards = !cfg.huntCards; e.currentTarget.classList.toggle('on', cfg.huntCards); }; $('#womeBtn').onclick = (e) => { cfg.wome = !cfg.wome; e.currentTarget.classList.toggle('on', cfg.wome); }; $('#siegeBtn').onclick = (e) => { cfg.sieges = !cfg.sieges; e.currentTarget.classList.toggle('on', cfg.sieges); }; $('#komeBtn').onclick = (e) => { cfg.kome = !cfg.kome; e.currentTarget.classList.toggle('on', cfg.kome); }; $('#toiBtn').onclick = (e) => { cfg.toi = !cfg.toi; e.currentTarget.classList.toggle('on', cfg.toi); }; $('#ereborBtn').onclick = (e) => { cfg.erebor = !cfg.erebor; e.currentTarget.classList.toggle('on', cfg.erebor); }; $('#lomeBtn').onclick = (e) => { cfg.lome2 = !cfg.lome2; e.currentTarget.classList.toggle('on', cfg.lome2); }; $('#rivBtn').onclick = (e) => { cfg.riv = !cfg.riv; e.currentTarget.classList.toggle('on', cfg.riv); }; $('#naryaBtn').onclick = (e) => { cfg.narya = !cfg.narya; e.currentTarget.classList.toggle('on', cfg.narya); }; $('#lordsBtn').onclick = (e) => { cfg.lords = !cfg.lords; e.currentTarget.classList.toggle('on', cfg.lords); };
function makeMatch() { return newMatch({ lords: !!cfg.lords, wome: !!cfg.wome, lome: !!cfg.lome2, sieges: !!cfg.sieges, erebor: !!cfg.erebor, kome: !!cfg.kome, toi: !!cfg.toi, naryaGuide: !!cfg.narya, rivendell: cfg.riv ? { alt: { Boromir: 1, Gimli: 1, Legolas: 1, Merry: 1, Pippin: 1 }, out: { Boromir: 1, Gimli: 1, Legolas: 1, Merry: 1, Pippin: 1 }, strider: cfg.rivStr ? 'dunadan' : 'ranger' } : null, huntCards: !!cfg.huntCards, altEvents: !!cfg.altEvents, humans: cfg.vs === 'ai' ? [cfg.human] : ['FP', 'SH'] }); }
$('#startBtn').onclick = () => { if (cfg.vs === 'net') return openLobby(); Learn.setLevel(cfg.level); G = makeMatch(); oppMark = 0; UNDO = []; REPL.cur = []; REPL.last = []; save(); startGame(); };
function save() { try { localStorage.setItem('wotr', JSON.stringify({ G, cfg })); } catch (e) {} }
try { if (localStorage.getItem('wotr')) $('#resumeBtn').hidden = false; } catch (e) {}
$('#resumeBtn').onclick = () => { try { const d = JSON.parse(localStorage.getItem('wotr')); G = d.G; cfg = d.cfg; oppMark = resumeMark(); UNDO = []; REPL.cur = []; REPL.last = []; startGame(); } catch (e) { alert('No se pudo cargar'); } };
$('#btnMenu').onclick = () => gameMenu(); $('#btnLayers').onclick = () => layersModal(); $('#btnTok').onclick = () => { LAY.units = !LAY.units; $('#btnTok').classList.toggle('on', !LAY.units); if (G) render(); };
function homeSlots() { const el = $('#homeSlots'); if (!el) return; let sl = []; try { sl = JSON.parse(localStorage.getItem('wotr_slots') || '[]'); } catch (e) {}
  const cur = (() => { try { const d = JSON.parse(localStorage.getItem('wotr')); return d && d.G ? { name: `Autoguardado · ${SN[d.cfg.vs === 'ai' ? d.cfg.human : actorOf(d.G)]} · turno ${d.G.turn} · PV ${d.G.vp.FP}-${d.G.vp.SH}`, d } : null; } catch (e) { return null; } })();
  const list = [cur, ...sl.map((x) => x && { name: x.name, d: x.d, t: x.t })].filter(Boolean);
  el.innerHTML = list.length ? '<h4 style="margin:10px 0 4px">Tus partidas</h4>' + list.map((x, i) => `<button class="ghost" data-i="${i}" style="width:100%;text-align:left">▶ ${x.name}${x.t ? `<br><small>${new Date(x.t).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>` : ''}</button>`).join('') : '';
  el.querySelectorAll('button').forEach((b) => b.onclick = () => { try { loadData(list[+b.dataset.i].d); } catch (e) { alert('No se pudo cargar'); } }); }
homeSlots();
$('#slotsBtn').onclick = () => slotsModal(); $('#rulesMenuBtn').onclick = () => openRules(null);

const upTog = () => { const b = $('#btnTog'); if (b) b.textContent = V3.on ? '2D' : '3D'; };
$('#btnTog').onclick = () => { V3.on = !V3.on; saveV3(); if (V3.on && GLok && !B3) fitView(); render(); upTog(); };
function startGame() { if (cfg.level === 'auto') cfg.level = 'medium'; if (cfg.vs === 'ai') Learn.setLevel(cfg.level); if (cfg.vs === 'ai') Learn.begin(cfg.human === 'FP' ? 'SH' : 'FP'); upTog(); $('#menu').hidden = true; $('#game').hidden = false; requestAnimationFrame(() => { fitView(); render(); advance(); }); }

// ---------- vista (zoom / pan) ----------
const stage = $('#stage'), wrap = $('#stageWrap'), tiltEl = $('#tilt'), u3 = $('#units3d');
let V3 = { on: false, tilt: 55, yaw: 0 }; try { Object.assign(V3, JSON.parse(localStorage.getItem('wotr_view') || '{}')); } catch (e) {}
try { if (localStorage.getItem('wotr_view') === null) V3.on = Board3D.supported(); } catch (e) {}
const saveV3 = () => { try { localStorage.setItem('wotr_view', JSON.stringify(V3)); } catch (e) {} };
const box = () => ({ w: wrap.clientWidth || 1, h: wrap.clientHeight || 1 });
let S3 = [];
const GLok = Board3D.supported(), FOV = 34; let B3 = null; const lb3 = document.createElement('div'); lb3.id = 'lbl3d'; wrap.appendChild(lb3);
const useGL = () => V3.on && GLok;
const elOf = () => Math.max(12, Math.min(80, 90 - V3.tilt));
let TRY = null; fetch('models/trays.json').then((r) => r.json()).then((j) => { TRY = j; try { render(); } catch (e) {} }).catch(() => {});
let MTN = null; fetch('models/mountains.json').then((r) => r.json()).then((j) => { MTN = j; if (typeof render === 'function') try { render(); } catch (e) {} }).catch(() => {});
function ensureGL() { if (B3) return B3; B3 = new Board3D(wrap, { W, H, fov: FOV, ovW: 2845, board: 'board.jpg', models: 'models/', yaw: { C_Gandalf_el_Gris: -45 } }); B3.onFrame = placeLabels; return B3; }
function killGL() { if (B3) { B3.destroy(); B3 = null; } lb3.innerHTML = ''; }
function placeLabels() { if (!B3) return; lb3.querySelectorAll('.lb').forEach((el) => { const p = B3.project(+el.dataset.x, 0, +el.dataset.z + 26); if (!p) { el.style.display = 'none'; return; } el.style.display = ''; el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,0)`; }); }
function setView() { stage.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`); stage.style.setProperty('--zs', Math.max(0.8, Math.min(1.8, view.w / (W * 0.5))).toFixed(2)); place3d(); }
function place3d() {
  wrap.classList.toggle('v3', V3.on && !GLok); wrap.classList.toggle('gl', useGL());
  if (useGL()) { u3.style.display = 'none'; tiltEl.style.transform = 'none'; ensureGL().setCamera({ x: view.x + view.w / 2, z: view.y + view.h / 2, dist: (view.h / 2) / Math.tan(FOV * Math.PI / 360), yaw: V3.yaw, el: elOf() }); return; }
  killGL(); hand3.innerHTML = '';
  tiltEl.style.transform = V3.on ? `rotateX(${V3.tilt}deg) rotateZ(${V3.yaw}deg) scale(1.12)` : 'none';
  u3.style.display = V3.on ? '' : 'none'; if (!V3.on) return;
  const { w: cw, h: ch } = box(); const k = Math.min(cw / view.w, ch / view.h), ox = (cw - view.w * k) / 2, oy = (ch - view.h * k) / 2;
  u3.querySelectorAll('.sp').forEach((el) => { const x = (+el.dataset.x - view.x) * k + ox, y = (+el.dataset.y - view.y) * k + oy, w = +el.dataset.w * k;
    el.style.width = w + 'px'; el.style.setProperty('--cf', Math.max(9, Math.min(22, w * 0.16)) + 'px');
    el.style.transform = `translate(${x}px,${y}px) rotateZ(${-V3.yaw}deg) rotateX(${-V3.tilt}deg) translate(-50%,-92%)`; });
}
function fitView() { const r = box(); const ar = r.w && r.h ? r.w / r.h : 1; let h = H, w = H * ar; if (w > W) { w = W; h = W / ar; }
  if (useGL()) { const ar2 = w / h; h = 5200; w = h * ar2; if (w < 6300) { w = 6300; h = w / ar2; } view = { x: W / 2 - w / 2, y: (H + 900) / 2 - h / 2, w, h }; setView(); return; } view = { x: Math.max(0, Math.min(W - w, 2500 - w / 2)), y: Math.max(0, Math.min(H - h, 1900 - h / 2)), w, h }; setView(); }
function pt(e) { const r = box(); const s = Math.max(view.w / r.w, view.h / r.h); return { s, r }; }
const ptrs = new Map(); let last = null, moved = 0;
wrap.addEventListener('pointerdown', (e) => { wrap.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); moved = 0; });
wrap.addEventListener('contextmenu', (e) => e.preventDefault());
wrap.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId); const { s } = pt();
  if (ptrs.size === 1 && useGL() && (p.b === 2 || e.shiftKey)) { V3.yaw = Math.max(-180, Math.min(180, V3.yaw + (e.clientX - p.x) * 0.4)); V3.tilt = Math.max(10, Math.min(78, V3.tilt + (e.clientY - p.y) * 0.3)); moved += 20; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: p.b }); place3d(); return; }
  if (ptrs.size === 1 && useGL()) { const dx = e.clientX - p.x, dy = e.clientY - p.y, ya = V3.yaw * Math.PI / 180, k = 1 / Math.sin(elOf() * Math.PI / 180), sc = view.h / box().h;
    view.x -= (dx * Math.cos(ya) + dy * k * Math.sin(ya)) * sc; view.y -= (-dx * Math.sin(ya) + dy * k * Math.cos(ya)) * sc; view.x = Math.max(-view.w / 2, Math.min(W - view.w / 2, view.x)); view.y = Math.max(-view.h / 2, Math.min(H + 700 - view.h / 2, view.y));
    moved += Math.abs(dx) + Math.abs(dy); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: p.b }); setView(); return; }
  if (ptrs.size === 1) { let dx = e.clientX - p.x, dy = e.clientY - p.y; if (V3.on) { const t = Math.cos(V3.tilt * Math.PI / 180) * 1.1 + 0.15, a = V3.yaw * Math.PI / 180; dy /= Math.max(0.3, t); const bx = dx * Math.cos(a) + dy * Math.sin(a), by = -dx * Math.sin(a) + dy * Math.cos(a); dx = bx; dy = by; } view.x -= dx * s; view.y -= dy * s; moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); setView(); }
  else if (ptrs.size === 2) {
    const o = [...ptrs.entries()].find(([k]) => k !== e.pointerId)[1]; const d0 = Math.hypot(p.x - o.x, p.y - o.y); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); const d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
    if (d0 > 0) zoom(d0 / d1, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2); moved += 10;
  }
});
const up = (e) => { const had = ptrs.has(e.pointerId); const wasOne = ptrs.size === 1; ptrs.delete(e.pointerId); if (e.type === 'pointerup' && had && wasOne && useGL() && B3 && moved < 12) tap3d(e); };
function tap3d(e) { const g = B3.pick(e.clientX, e.clientY, 40); if (!g) return; const dh = diceHit.find((d) => Math.hypot(d.x - g.x, d.z - g.z) < 60); if (dh) { const who = actorOf(G), d = G.dice[dh.s][dh.i]; if (isHumanTurn() && !d.used && dh.s === who) { sel = { die: dh.i, from: null, act: null, sep: null }; render(); } return; } let best = null, bd = 135; for (const r of Object.values(REG)) { const d = Math.hypot(r.anchor[0] - g.x, r.anchor[1] - g.z); if (d < bd) { bd = d; best = r.name; } } if (best) onRegion(best); }
wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
wrap.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
function zoom(f, cx, cy) {
  if (useGL() && B3) { const g = B3.pick(cx, cy, 0); const nw = Math.min(W * 2.2, Math.max(W / 14, view.w * f)); const k = nw / view.w;
    if (g && (f < 1 || view.h * k <= H * 2.2)) { const c = { x: view.x + view.w / 2, y: view.y + view.h / 2 }; view.w = nw; view.h *= k; const n = { x: g.x + (c.x - g.x) * k, y: g.z + (c.y - g.z) * k }; view.x = n.x - view.w / 2; view.y = n.y - view.h / 2; setView(); return; } }
  const r = wrap.getBoundingClientRect(); const s = Math.max(view.w / r.width, view.h / r.height);
  const px = V3.on ? view.x + view.w / 2 : view.x + (cx - r.left) * s, py = V3.on ? view.y + view.h / 2 : view.y + (cy - r.top) * s;
  let nw = Math.min(W, Math.max(W / 8, view.w * f)); const k = nw / view.w; if (view.h * k > H) { return; } view.w = nw; view.h *= k;
  view.x = px - (px - view.x) * k; view.y = py - (py - view.y) * k; setView();
}


// ---------- capas: mapa / unidades / sombreado ----------
const LAY = { map: true, units: true, hl: null };   // hl: null | {k:'nat',v:'E'} | {k:'fort'} | {k:'set'}
const TOKC = { fort: [255, 160, 40], V: [90, 200, 90], C: [70, 150, 255], B: [200, 80, 220] };
let MASK = null, OVC = {}, OVBUSY = false;
function loadMask() { if (MASK || OVBUSY) return; OVBUSY = true; const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); MASK = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; OVBUSY = false; render(); }; im.onerror = () => { OVBUSY = false; }; im.src = 'regmask.png'; }
function hlKey() { const h = LAY.hl; return h ? h.k + (h.v || '') : ''; }
function hlColor(rg) { const h = LAY.hl; if (!h) return null; if (h.k === 'nat') return rg.nation === h.v ? [...(hexRGB(NC[h.v]))] : null; if (h.k === 'fort') return ['B', 'C', 'fort'].includes(rg.settlement) ? TOKC.fort : null; if (h.k === 'set') return rg.settlement ? TOKC[rg.settlement] : null; return null; }
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function shadeURL() { const k = hlKey(); if (!k) return null; if (OVC[k]) return OVC[k]; if (!MASK) { loadMask(); return null; }
  const pal = new Array(256).fill(null); for (const rg of Object.values(REG)) if (rg.id != null && !rg.pseudo) pal[rg.id + 1] = hlColor(rg);
  const c = document.createElement('canvas'); c.width = MASK.w; c.height = MASK.h; const x = c.getContext('2d'), im = x.createImageData(MASK.w, MASK.h);
  for (let i = 0; i < MASK.w * MASK.h; i++) { const p = pal[MASK.d[i * 4]]; if (p) { im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = 150; } }
  x.putImageData(im, 0, 0); return (OVC[k] = c.toDataURL('image/png')); }
function layersModal() {
  const nat = Object.keys(NATIONS).filter((n) => 'EDGNRISH'.includes(n));
  const row = (id, t, on) => `<button data-l="${id}" class="${on ? 'on' : ''}">${t}</button>`;
  const h = LAY.hl, legend = h && h.k === 'set' ? '<p class="fine">Verde: Aldea · Azul: Ciudad · Violeta: Baluarte · Naranja: Fortificación</p>' : h && h.k === 'fort' ? '<p class="fine">Fortificaciones: Ciudades, Baluartes y Fortificaciones.</p>' : '';
  modal('👁 Capas del tablero', `<div class="stack"><div class="seg">${row('map', '🗺 Mapa', LAY.map)}${row('units', '♟ Unidades', LAY.units)}</div>
    <div style="color:#a99a7c;font-size:13px;margin:8px 0 2px">Sombrear en el mapa</div>
    <div class="seg alt">${row('hl:', 'Nada', !h)}${row('hl:fort', '🏰 Fortificaciones', h?.k === 'fort')}${row('hl:set', '🏘 Asentamientos', h?.k === 'set')}</div>
    <div class="seg alt" style="flex-wrap:wrap">${nat.map((n) => `<button data-l="hl:nat:${n}" class="${h?.k === 'nat' && h.v === n ? 'on' : ''}" style="flex:1 1 30%;border-left:6px solid ${NC[n]}">${NATIONS[n][0]}</button>`).join('')}</div>${legend}</div>`);
  document.querySelectorAll('#modalB [data-l]').forEach((b) => b.onclick = () => { const l = b.dataset.l;
    if (l === 'map') LAY.map = !LAY.map; else if (l === 'units') LAY.units = !LAY.units; else { const [, k, v] = l.split(':'); LAY.hl = k ? (k === 'nat' ? { k, v } : { k }) : null; }
    if (B3) B3.hideMap = !LAY.map; render(); layersModal(); });
}
const PORTR = {};
function portrait(nm, cb) { const k = 'units/C_' + nm.replace(/ /g, '_') + '.png'; if (PORTR[k]) return PORTR[k].complete && PORTR[k].naturalWidth ? PORTR[k] : null; const im = PORTR[k] = new Image(); im.onload = cb; im.src = k; return null; }
// ---------- render ----------
const A = (r) => REG[r].anchor;
function perspective() { return solo() ? cfg.human : (G.phase === 'assign' ? 'SH' : G.toAct); }
function render() {
  if (!G) return; const me = perspective();
  const tgt = targets(); const opp = oppEvents();
  S3 = []; const GL = useGL();
  let g = GL ? '' : `<image href="board.jpg" x="0" y="0" width="${W}" height="${H}"/>`;
  // sombreado de acciones del rival
  let oi = 0;
  for (const e of opp) { oi++;
    if (e.from && e.to) { const [x1, y1] = A(e.from), [x2, y2] = A(e.to); const c = e.side === 'FP' ? '#4aa3c7' : '#e0603f';
      if (GL) S3.push({ kind: 'opp', x1, y1, x2, y2, c, atk: e.kind === 'attack' }); else {
      g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="26" stroke-linecap="round" stroke-dasharray="${e.kind === 'attack' ? '10 36' : '60 28'}" opacity=".9"/>`;
      g += `<circle cx="${x1}" cy="${y1}" r="95" fill="${c}" opacity=".25"/><circle class="glow" cx="${x2}" cy="${y2}" r="120" fill="${c}" opacity=".45" stroke="${c}" stroke-width="12"/>`;
      if (e.kind === 'attack') g += `<text x="${x2}" y="${y2 - 140}" font-size="120" text-anchor="middle">⚔</text>`;
      g += `<circle cx="${x2 + 70}" cy="${y2 - 70}" r="34" fill="#000" stroke="${c}" stroke-width="8"/><text x="${x2 + 70}" y="${y2 - 56}" font-size="40" font-weight="bold" fill="#fff" text-anchor="middle">${oi}</text>`; } }
    else if (e.region) { const [x, y] = A(e.region); if (GL) S3.push({ kind: 'hl', x, y, c: '#ffd34d', r: 130 }); else g += `<circle class="glow" cx="${x}" cy="${y}" r="130" fill="#ffd34d" opacity=".4"/>`; }
  }
  // fichas de unidades
  const regs = LAY.units ? new Set([...Object.keys(G.units), ...Object.keys(G.leaders), ...Object.keys(G.nazgul)]) : new Set();
  for (const r of regs) {
    const u = G.units[r] || {}; const l = G.leaders[r] || {}; const nz = G.nazgul[r] || 0; const [x, y] = A(r);
    const items = []; for (const n of new Set([...Object.keys(u), ...Object.keys(l)])) { const uu = u[n] || { r: 0, e: 0 }; if (uu.r + uu.e + (l[n] || 0) > 0) items.push({ n, r: uu.r, e: uu.e, l: l[n] || 0 }); }
    if (nz) items.push({ n: 'NZ', r: 0, e: 0, l: nz });
    items.forEach((it, i) => { const ox = x - items.length * 62 + i * 124 + 62, oy = y + 40; const col = it.n === 'NZ' ? '#201020' : NC[it.n];
      const fp = 'EDNRG'.includes(it.n); const key = it.n === 'NZ' ? 'SH_NZ' : (fp ? 'FP_' : 'SH_') + it.n + '_' + (it.e > 0 ? 'e' : it.r > 0 ? 'r' : 'l');
      g += `<g data-tk="${it.n}" transform="translate(${ox},${oy})"><g class="tkin">${GL ? '' : `<ellipse cx="0" cy="46" rx="52" ry="16" fill="${col}" stroke="#fff" stroke-width="5" opacity=".95"/>`}`;
      let chips = it.n === 'NZ' ? `☠${it.l}` : `${it.r ? '●' + it.r : ''}${it.r && it.e ? ' ' : ''}${it.e ? '◆' + it.e : ''}${it.l ? ' ⚑' + it.l : ''}`;
      if (V3.on) { S3.push({ x: ox, y: oy + 30, w: 150, key, chips: chips.trim(), kind: it.n === 'NZ' ? 'nz' : 'unit', rg: r, n: it.n, r: it.r, e: it.e, l: it.l, col, gi: i, gn: items.length, ax: x, ay: y }); g += `</g></g>`; return; }
      g += `<image href="units/${key}.png" x="-75" y="-108" width="150" height="150"/>`;
      if (!chips) chips = ' ';
      g += `<rect x="-${chips.length * 15 + 12}" y="40" width="${chips.length * 30 + 24}" height="44" rx="14" fill="#000" opacity=".72"/><text y="74" text-anchor="middle" font-size="38" font-weight="bold" fill="#fff" stroke="#000" stroke-width="1">${chips}</text></g></g>`; });
  }
  for (const r of Object.keys(G.besieged || {})) { const [x, y] = A(r); if (G.sg?.on) { const e = G.sg.eng?.[r], d = G.sg.desp?.[r] || 0; if ((e || d) && V3.on && GL) S3.push({ kind: 'sgmodel', x, y, T: e?.T || 0, C: e?.C || 0, d }); if ((e || d) && !(V3.on && GL)) g += `<text x="${x}" y="${y + 230}" font-size="70" text-anchor="middle" fill="#ffd9a0" stroke="#000" stroke-width="8" paint-order="stroke">${e?.T ? '🗼' + e.T : ''}${e?.C ? '🪨' + e.C : ''}${d ? ' 😱' + d : ''}</text>`; } if (GL) { S3.push({ kind: 'siege', x, y }); continue; } g += `<circle cx="${x}" cy="${y}" r="150" fill="none" stroke="#ff4d3a" stroke-width="16" stroke-dasharray="30 14"/>`; }
  // Siervos de la Sombra en el mapa (miniaturas del mod)
  if (LAY.units && V3.on && G.lome?.on && G.lome.inPlay.elrond && REG['Rivendel']) { const [ex, ey] = A('Rivendel'); S3.push({ x: ex - 70, y: ey + 40, w: 120, key: 'C_Elrond', chips: '', kind: 'comp' }); }
  if (LAY.units && V3.on && G.lome?.on && G.lome.inPlay.galadriel && REG['Lórien']) { const [gx, gy] = A('Lórien'); S3.push({ x: gx - 70, y: gy + 40, w: 120, key: 'C_Galadriel', chips: '', kind: 'comp' }); }
  if (LAY.units && V3.on) { const byM = {}; for (const [k, r] of Object.entries({ ...(G.minions || {}), ...(G.lome?.on ? { ...(G.lome.inPlay.balrog && G.lome.pos?.balrog ? { balrog: G.lome.pos.balrog } : {}), ...(G.lome.inPlay.gothmog && G.lome.pos?.gothmog ? { gothmog: G.lome.pos.gothmog } : {}) } : {}) })) if (r && REG[r]) (byM[r] = byM[r] || []).push(k); for (const [r, ks] of Object.entries(byM)) { const [x, y] = A(r); ks.forEach((k, i) => S3.push({ kind: 'minion', key: 'M_' + ({ jefe: 'witch2', bocaN: 'mouthBN', gothmog: 'gothmog' }[k] || k), x: x + 112 + i * 92, y: y - 30, chips: '' })); } }
  // Figuras de facción (WoME)
  if (G.wome?.on && LAY.units) { const FM = { eagles: 'F_eagle', spiders: 'F_spider', dunl: 'F_dunl', corsairs: 'F_corsair', deadmen: 'F_deadmen', ents: 'F_ents' }, FC = { deadmen: '#9ad7b5', ents: '#6fb36a' };
    for (const k of WM.KINDS) for (const [r, n] of Object.entries(G.wome.fig[k])) { if (!REG[r] || !n) continue; const [x, y] = A(r); const i = WM.KINDS.indexOf(k);
      if (FM[k] && V3.on) S3.push({ kind: 'minion', key: FM[k], x: x - 112 + (i % 3) * 70, y: y + 70, chips: n > 1 ? '×' + n : '', col: WM.KSIDE[k] === 'FP' ? [.16, .38, .55] : [.55, .13, .12] });
      else { const cx = x - 80 + (i % 3) * 56, cy = y + 90; if (GL) S3.push({ kind: 'hl', x: cx, y: cy, c: FC[k] || '#c9a0ff', r: 30 + n * 6 }); else g += `<circle cx="${cx}" cy="${cy}" r="${30 + n * 6}" fill="${FC[k] || '#c9a0ff'}88" stroke="#fff" stroke-width="5"/><text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="36" font-weight="bold" fill="#000">${n}</text>`; } } }
  // asentamientos capturados
  for (const [r, s] of Object.entries(G.control || {})) { const [x, y] = A(r); if (GL) { S3.push({ kind: 'ctrl', x, y, side: s }); continue; } g += `<circle cx="${x}" cy="${y}" r="46" fill="none" stroke="${s === 'FP' ? '#4aa3c7' : '#e0603f'}" stroke-width="14" stroke-dasharray="14 10"/>`; }
  // Compañeros separados de la Comunidad (miniaturas del mod)
  { const byR = {}; if (LAY.units) for (const [nm, c] of Object.entries(G.comp || {})) (byR[c.region] = byR[c.region] || []).push(nm);
    for (const [r, names] of Object.entries(byR)) { const [x, y] = A(r);
      names.forEach((nm, i) => { const ox = x + (i - (names.length - 1) / 2) * 92, oy = y - 96;
        g += `<g transform="translate(${ox},${oy})">${GL ? '' : '<ellipse cx="0" cy="40" rx="38" ry="12" fill="#4aa3c7" stroke="#fff" stroke-width="4"/>'}`;
        if (V3.on) S3.push({ x: ox, y: oy + 36, w: 120, key: lordsModel(nm) || ('C_' + nm.replace(/ /g, '_')), chips: '', kind: 'comp' }); else g += `<image href="units/${(lordsModel(nm) || 'C_' + nm.replace(/ /g, '_'))}.png" x="-60" y="-84" width="120" height="120"/>`; g += `</g>`; }); } }
  // Comunidad: sólo se muestra al bando PL (o última posición conocida)
  const f = G.fellowship; const showReal = me === 'FP' || !f.hidden; const fr = showReal ? f.region : f.known; const [fx, fy] = A(fr);
  if (!GL && LAY.units) g += `<g transform="translate(${fx},${fy - 70})"><circle r="52" fill="#d9a93f" stroke="#fff" stroke-width="8"/>${V3.on ? '' : '<image href="units/C_Portadores.png" x="-64" y="-72" width="128" height="128"/>'}<text x="40" y="44" text-anchor="middle" font-size="40">💍</text>${f.hidden ? '' : '<circle r="70" fill="none" stroke="#e0603f" stroke-width="10"/>'}</g>`;
  if (V3.on && LAY.units) S3.push({ x: fx, y: fy - 20, w: 128, key: 'C_Portadores', chips: '', kind: 'fell', rev: !f.hidden });
  if (GL) { S3.push({ kind: 'trk', vp: G.vp, prog: G.fellowship.progress, mord: G.fellowship.mordorStep, hid: G.fellowship.hidden, corr: me === 'FP' ? G.fellowship.corruption : null });
    for (const sd of ['FP', 'SH']) (G.dice?.[sd] || []).forEach((d, i) => S3.push({ kind: 'die', s: sd, i, f: d.f, used: !!d.used, sel: sel.die === i && actorOf(G) === sd })); }
  // marcador político (casillas del tablero: III, II, I, En Guerra)
  { const BX = [2697, 2697, 2697, 2697], BY = [1210, 1081, 949, 812], KS = W / 2800, grp = {}; for (const [n, p] of Object.entries(G.pol)) (grp[p.step] = grp[p.step] || []).push(n);
    for (const [stp, ns] of Object.entries(grp)) { const st = Math.min(3, +stp); ns.forEach((n, i) => { const cols = 2, row = Math.floor(i / cols), rows = Math.ceil(ns.length / cols), cn = Math.min(cols, ns.length - row * cols), x = (BX[st] + (i % cols - (cn - 1) / 2) * 34) * KS, y = (BY[st] + (row - (rows - 1) / 2) * 31) * KS, p = G.pol[n];
      { const url = `tokens/pol_${n}_${p.active ? 'act' : 'pas'}.jpg`; if (GL) S3.push({ kind: 'tok', url, x, y, s: 62, h: 5, ring: p.step === 0 ? [1, .3, .22] : null }); else g += `<image href="${url}" x="${x - 31}" y="${y - 31}" width="62" height="62"/>${p.step === 0 ? `<circle cx="${x}" cy="${y}" r="38" fill="none" stroke="#ff4d3a" stroke-width="6"/>` : ''}`; } }); } }

  // fichas de la pista de la Comunidad, anillos élficos y casillas de Guía / Comunidad
  { const K = 2.032, px = (n) => (803 + 29.75 * n) * 4.064, T = [];
    T.push({ url: G.fellowship.hidden ? 'tokens/prog_hid.jpg' : 'tokens/prog_rev.jpg', x: px(Math.min(12, G.fellowship.progress)), y: 135, s: 84 });
    if (me === 'FP') T.push({ url: 'tokens/corr.jpg', x: px(Math.min(12, G.fellowship.corruption)), y: 218, s: 84 });
    const RN = ['vilya', 'nenya', 'narya'], own = {}; if (G.lome?.rings) for (const k of RN) own[k] = G.lome.rings[k]; else { let f = G.rings.FP, h = G.rings.SH; for (const k of RN) { own[k] = f > 0 ? (f--, 'FP') : h > 0 ? (h--, 'SH') : 'out'; } }
    RN.forEach((k, i) => { const o = own[k]; if (o === 'FP') T.push({ url: `tokens/ring_${k}.jpg`, x: (630 + 62 * i) * K, y: 88 * K, s: 96 }); else if (o === 'SH') T.push({ url: `tokens/eye_${k}.jpg`, x: (630 + 62 * i) * K, y: 175 * K, s: 96, ring: [.88, .38, .25] }); });
    for (const t of T) { if (GL) S3.push({ kind: 'tok', ...t, h: 5 }); else g += `<image href="${t.url}" x="${t.x - t.s / 2}" y="${t.y - t.s / 2}" width="${t.s}" height="${t.s}"/>`; }
    // casilla de la Comunidad del Anillo (figuras de los Compañeros) y casilla del Guía (carta)
    if (LAY.units) { const mem = G.fellowship.members, cx = 2449 * K;
      mem.forEach((nm, i) => { const col = i % 2, row = Math.floor(i / 2), x = cx + (col - .5) * 105, y = (86 + 62 * row) * K + 40; const key = lordsModel(nm) || ('C_' + nm.replace(/ /g, '_'));
        if (V3.on) S3.push({ x, y: y + 36, w: 120, key, chips: '', kind: 'comp' }); else g += `<image href="units/${key}.png" x="${x - 52}" y="${y - 60}" width="104" height="104"/>`; }); }
    const gd = G.fellowship.guide; if (gd) { const gx = 2647 * K, gz = 217 * K, gw = 410, gh = 660; if (GL) S3.push({ kind: 'guide', name: gd, x: gx, y: gz, w: gw, h: gh }); else g += guideSVG(gd, gx - gw / 2, gz - gh / 2, gw, gh); } }
  // objetivos seleccionables
  for (const r of tgt.pick) { const [x, y] = A(r); if (GL) { S3.push({ kind: 'hl', x, y, c: '#7fb069', r: 125 }); continue; } g += `<circle class="glow" cx="${x}" cy="${y}" r="125" fill="#7fb06944" stroke="#7fb069" stroke-width="14"/>`; }
  for (const r of tgt.to) { const [x, y] = A(r); const atk = tgt.atk.has(r); if (GL) { S3.push({ kind: 'hl', x, y, c: atk ? '#ff6a4d' : '#ffd34d', r: 125 }); continue; } g += `<circle class="glow" cx="${x}" cy="${y}" r="125" fill="${atk ? '#c4452f55' : '#d9a93f55'}" stroke="${atk ? '#ff6a4d' : '#ffd34d'}" stroke-width="14"/>`; }
  // zonas táctiles de todas las regiones
  if (G.wome?.on && G.wome.table.FP.some((i) => WM.card('FP', i).title === 'The Western Way')) { const [wx, wy] = REG['Camino del Oeste'].anchor, [px, py] = REG['Puertos Grises'].anchor; g += `<line x1="${wx}" y1="${wy}" x2="${px}" y2="${py}" stroke="#7fd4ff" stroke-width="10" stroke-dasharray="30 18"/><circle cx="${wx}" cy="${wy}" r="95" fill="#12384f" stroke="#7fd4ff" stroke-width="8" opacity=".9"/><text x="${wx}" y="${wy - 12}" font-size="40" text-anchor="middle" fill="#fff">⛵ Camino</text><text x="${wx}" y="${wy + 34}" font-size="40" text-anchor="middle" fill="#fff">del Oeste</text>`; }
  for (const r of Object.values(REG)) { if (r.pseudo && !(G.wome?.on && G.wome.table.FP.some((i) => WM.card('FP', i).title === 'The Western Way'))) continue; const [x, y] = r.anchor; g += `<circle data-r="${r.name}" cx="${x}" cy="${y}" r="105" fill="transparent"/>`; }
  { const u = shadeURL(); if (GL) { stage.innerHTML = ''; sceneGL(g); B3.hideMap = !LAY.map; B3.setOverlay(u ? `<svg xmlns="http://www.w3.org/2000/svg" width="1423" height="980" viewBox="0 0 1423 980"><image href="${u}" width="1423" height="980"/></svg>` : '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'); } else { lb3.innerHTML = ''; if (u) g = g.replace(/^(<image href="board.jpg"[^>]*\/>)/, `$1<image href="${u}" x="0" y="0" width="${W}" height="${H}"/>`); if (!LAY.map) g = g.replace(/^<image href="board.jpg"[^>]*\/>/, `<rect width="${W}" height="${H}" fill="#1c1812"/>`); } }
  const oldTk = GL ? [] : [...stage.querySelectorAll('g[data-tk]')].map((e) => { const m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(e.getAttribute('transform') || ''); return m ? { n: e.dataset.tk, x: +m[1], y: +m[2], u: 0 } : null; }).filter(Boolean);
  stage.innerHTML = GL ? '' : g; u3.innerHTML = GL ? '' : S3.map((o) => `<div class="sp" data-x="${o.x}" data-y="${o.y}" data-w="${o.w}"><img src="units/${o.key}.png" alt="">${o.chips ? '<b>' + o.chips + '</b>' : ''}</div>`).join(''); setView();
  if (oldTk.length && !GL && !document.hidden) { stage.querySelectorAll('g[data-tk]').forEach((e) => { const m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(e.getAttribute('transform') || ''); if (!m) return; const x = +m[1], y = +m[2];
    if (oldTk.some((o) => !o.u && o.n === e.dataset.tk && Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 3 && (o.u = 1))) return;
    let best = null, bd = 1e9; for (const o of oldTk) if (!o.u && o.n === e.dataset.tk) { const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } }
    if (best && bd > 3 && bd < 1500 && e.animate) { best.u = 1; e.animate([{ transform: `translate(${best.x}px,${best.y}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: 650 / (SET.speed || 1), easing: 'ease-in-out' }); } }); }
  stage.querySelectorAll('circle[data-r]').forEach((c) => c.addEventListener('click', () => { if (moved < 12) onRegion(c.dataset.r); }));
  renderTop(); renderDock(); syncActSel();
}
// ---------- escena 3D (WebGL) ----------
const POLAB = { E: 'El', D: 'En', N: 'No', R: 'Ro', G: 'Go', I: 'Is', S: 'Sa', H: 'SE' };
const MN_NAME = { rey: 'Rey Brujo', jefe: 'Rey Brujo, Jefe de los Espectros', boca: 'Boca de Sauron', bocaN: 'Boca de Sauron, Númenóreo', gothmog: 'Gothmog' };
const TROLLR = new Set(['Bosque de los Trolls', 'Moria', 'Puerta de los Trasgos', 'Monte Gundabad']); // regiones de las cartas de Trolls (Cave/Hill Trolls, Bosque de los Trolls)
const ELK = { S: 'SH_S_e', I: 'SH_I_e', H: 'SH_H_r' }, DISC = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const keyFile = (k) => `cards/${CARD_TEXT[k]?.fe ? 'fe_' : CARD_TEXT[k]?.kome && !/^a/.test(k) ? 'km_' : ''}${k.replace(/(\D+)(\d+)/, (m, a, b) => a + '_' + b.padStart(2, '0'))}.jpg`;
const cardFile = (s, d, i) => keyFile(cardKey(s, d, i));
const hand3 = document.createElement('div'); hand3.id = 'hand3d'; wrap.appendChild(hand3);
function cardsGL(items) {
  const me = perspective(), CW = 150, CH = 270;
  for (const s of ['FP', 'SH']) { const own = s === me, z0 = own ? H + 760 : -620, yaw = own ? 0 : Math.PI, dir = own ? 1 : -1, c = G.cards[s], X = (k) => W / 2 + dir * k;
    const pile = (k, n, url, top) => { const hg = Math.max(3, n * 1.4); items.push({ t: 'blk', x: X(k), y: -34, z: z0, w: CW, h: hg, d: CH, col: [.14, .1, .07], yaw }); if (url) items.push({ t: 'card', x: X(k), y: -34 + hg, z: z0, w: CW, h: 1.6, d: CH, url, yaw }); };
    pile(-700, c.strat.length, `cards/back_${s}_strat.jpg`); pile(-500, c.char.length, `cards/back_${s}_char.jpg`);
    ['strat', 'char'].forEach((d, j) => { const arr = c.discard.filter((x) => x.d === d); if (arr.length) { const t = arr[arr.length - 1]; pile(-250 + j * 200, arr.length, cardFile(s, t.d, t.i)); } });
    (G.table?.[s] || []).forEach((cd, i) => items.push({ t: 'card', x: X(120 + i * 190), y: -34, z: z0, w: CW, h: 2, d: CH, url: cardFile(s, cd.d, cd.i), yaw }));
    (G.fdTable?.[s] || []).forEach((cd, i) => items.push({ t: 'card', x: X(120 + ((G.table?.[s] || []).length + i) * 190), y: -34, z: z0, w: CW, h: 2, d: CH, url: own ? cardFile(s, cd.d, cd.i) : `cards/back_${s}_${cd.d}.jpg`, yaw: yaw + (own ? 0 : 0) }));
    if (!own) for (let i = 0; i < c.hand.length; i++) items.push({ t: 'card', x: X(700 + i * 46), y: -34 + i * .3, z: z0, w: CW, h: 1.6, d: CH, url: `cards/back_${s}_strat.jpg`, yaw });
  }
}
function renderHand3d() {
  if (!useGL() || !G || G.winner) { hand3.innerHTML = ''; return; }
  const me = perspective(), h = G.cards[me].hand, n = h.length;
  hand3.innerHTML = h.map((c, i) => `<img src="${cardFile(me, c.d, c.i)}" data-i="${i}" style="--r:${((i - (n - 1) / 2) * Math.min(8, 36 / Math.max(1, n))).toFixed(1)}deg;--y:${Math.abs(i - (n - 1) / 2) * 3}px" alt="">`).join('');
  hand3.querySelectorAll('img').forEach((im) => im.onclick = () => { const c = h[+im.dataset.i], t = CARD_TEXT[cardKey(me, c.d, c.i)]; modal(t ? t.title : 'Carta', `<img src="${im.src}" style="width:100%;max-width:340px;border-radius:8px">${t ? `<p style="font-size:13px;color:#cdbf9f">${t.meta || ''}</p>` : ''}`); });
}
let diceHit = [], rollSig = {}, rollT0 = 0;

function guideData(nm) { const c = CHARS.companions?.[nm] || {}; return { lvl: c.level ?? '?', lead: c.lead ?? '?', guide: c.guide || 'Sin habilidad de Guía', after: c.after || '' }; }
function wrapT(c, t, x, y, mw, lh) { const ws = String(t).split(' '); let l = ''; for (const w of ws) { const tt = l ? l + ' ' + w : w; if (c.measureText(tt).width > mw && l) { c.fillText(l, x, y); y += lh; l = w; } else l = tt; } if (l) { c.fillText(l, x, y); y += lh; } return y; }
function drawGuide(c, w, h, nm, pt) { const d = guideData(nm);
  c.fillStyle = '#d9c89a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2014'; c.fillRect(10, 10, w - 20, h - 20); c.fillStyle = '#efe2bd'; c.fillRect(18, 18, w - 36, h - 36);
  c.textAlign = 'center'; c.fillStyle = '#3a2a12'; c.font = 'bold 34px Georgia,serif'; c.fillText(nm, w / 2, 62);
  c.strokeStyle = '#8a6a2a'; c.lineWidth = 3; c.strokeRect(80, 80, w - 160, 250); if (pt) c.drawImage(pt, 90, 86, w - 180, 238); else { c.fillStyle = '#6b5a3a'; c.font = '20px system-ui'; c.fillText('…', w / 2, 200); }
  c.fillStyle = '#3a2a12'; c.font = 'bold 24px system-ui'; c.fillText(`Nivel ${d.lvl}   ·   Liderazgo ${d.lead}`, w / 2, 372);
  c.textAlign = 'left'; c.font = 'bold 20px system-ui'; c.fillStyle = '#7a4a10'; c.fillText('Habilidad de Guía', 36, 420); c.font = '19px system-ui'; c.fillStyle = '#2a2014'; let y = wrapT(c, d.guide, 36, 448, w - 72, 25);
  if (d.after) { c.font = 'bold 20px system-ui'; c.fillStyle = '#7a4a10'; c.fillText('Tras separarse', 36, y + 20); c.font = '19px system-ui'; c.fillStyle = '#2a2014'; wrapT(c, d.after, 36, y + 48, w - 72, 25); } }
function guideSVG(nm, x, y, w, h) { const d = guideData(nm), esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); const k = 'units/C_' + nm.replace(/ /g, '_') + '.png';
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#efe2bd" stroke="#2a2014" stroke-width="10"/><text x="${x + w / 2}" y="${y + 60}" font-size="34" font-weight="bold" text-anchor="middle" fill="#3a2a12">${esc(nm)}</text><image href="${k}" x="${x + 90}" y="${y + 86}" width="${w - 180}" height="238"/><text x="${x + w / 2}" y="${y + 372}" font-size="24" font-weight="bold" text-anchor="middle" fill="#3a2a12">Nivel ${d.lvl} · Liderazgo ${d.lead}</text><foreignObject x="${x + 30}" y="${y + 395}" width="${w - 60}" height="${h - 410}"><div xmlns="http://www.w3.org/1999/xhtml" style="font:19px system-ui;color:#2a2014"><b style="color:#7a4a10">Habilidad de Guía</b><br>${esc(d.guide)}${d.after ? `<br><b style="color:#7a4a10">Tras separarse</b><br>${esc(d.after)}` : ''}</div></foreignObject></g>`; }
let UPREV = [], UNOW = [], glTw = 0;
function sceneGL(overlay) {
  const items = []; diceHit = []; UPREV = UNOW; UNOW = [];
  for (const sd of ['FP', 'SH']) { const sg = (G.dice?.[sd] || []).map((d) => d.f).join(',') + '|' + G.turn; if (sg !== rollSig[sd]) { if (rollSig[sd] !== undefined || (G.dice?.[sd] || []).length) rollT0 = performance.now(); rollSig[sd] = sg; } } const SC = 1.5; const hex = (c) => DISC(c);
  for (const o of S3) {
    let x = o.x, z = o.y + 10;
    if (o.gn) { const C = 3, row = Math.floor(o.gi / C), rows = Math.ceil(o.gn / C), cols = Math.min(C, o.gn - row * C); x = o.ax + (o.gi % C - (cols - 1) / 2) * 140; z = o.ay + 30 + (row - (rows - 1) / 2) * 135; }
    const plate = (px, pz, segs, extra = {}) => items.push({ t: 'plate', x: px, z: pz, h: 44, c: { k: segs.map((g) => g.i + g.n).join(',') + (extra.bg || ''), segs, bg: extra.bg }, face: true, ...extra });
    if (o.kind === 'trk') {
      const px = (n) => (803 + 29.75 * n) * 4.064, vx = (n) => (270 + 29.5 * n) * 4.064;
      items.push({ t: 'post', x: vx(o.vp.FP), z: 3731 - 22, r: 30, h: 22, col: [.29, .64, .78] }); items.push({ t: 'post', x: vx(o.vp.SH), z: 3731 + 22, r: 30, h: 22, col: [.8, .22, .16] });
      if (o.mord >= 0) { const MC = [[378, 298], [437, 402], [565, 438], [688, 418], [655, 290], [545, 290]][Math.min(5, o.mord)], mx = (2072 + MC[0] / 2) * 2.032, mz = (1157 + MC[1] / 2) * 2.032;
        items.push({ t: 'post', x: mx, z: mz, r: 36, h: 30, col: [.85, .66, .25] }); items.push({ t: 'ring', x: mx, z: mz, r: 52, col: [1, .8, .3], a: 1, pulse: true }); }
      continue; }
    if (o.kind === 'die') { const base = o.s === 'FP' ? W * 0.12 : (TRY ? W * 0.66 : W * 0.60), x = base + o.i * 125, z = TRY ? (o.s === 'FP' ? H + 326 : H + 476) : H + 120, yaw = (((o.i * 37 + (o.s === 'FP' ? 11 : 53)) % 90) - 45) * Math.PI / 180, [ic, nm] = FACE[o.f];
      items.push({ t: 'die', x, z, y: TRY ? -34 + (TRY.T_uboat_DiceArea_Uboat.ymin - TRY.T_uboat_Tray_Uboat.ymin) * (o.s === 'FP' ? 55 : 82) : -34, w: 78, h: 78, d: 78, yaw, roll: performance.now() - rollT0 < (window.__rollDur || 1100) + 600 ? { t0: rollT0, delay: o.i * 90 + (o.s === 'SH' ? 250 : 0), dur: window.__rollDur || 1100, fx: W / 2 + (o.i - 2) * 80, fz: H + 900, sx: 9 + o.i * 2.3, sz: -7 - o.i } : null, c: { k: `die${o.s}${o.f}${o.used ? 'u' : ''}`, cw: 128, ch: 128, draw: (c, w, h) => { const fp = o.s === 'FP'; c.fillStyle = o.used ? (fp ? '#27414b' : '#4b2727') : (fp ? '#2f86a8' : '#a83232'); c.fillRect(0, 0, w, h); c.strokeStyle = o.used ? '#7a6a45' : '#f0d58a'; c.lineWidth = 8; c.strokeRect(5, 5, w - 10, h - 10); c.font = '60px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = o.used ? .5 : 1; c.fillText(ic, w / 2, h / 2 - 8); c.font = 'bold 15px system-ui'; c.fillStyle = '#fff'; c.fillText(nm, w / 2, h - 16); } } });
      diceHit.push({ x, z, s: o.s, i: o.i }); if (o.sel) items.push({ t: 'ring', x, z, y: -32, r: 74, col: [1, .85, .3], a: .95, pulse: true }); continue; }
    if (o.kind === 'tok') { items.push({ t: 'card', x: o.x, y: 1, z: o.y, w: o.s, h: o.h, d: o.s, url: o.url, yaw: 0 }); if (o.ring) items.push({ t: 'ring', x: o.x, z: o.y, r: o.s * .62, col: o.ring, a: .9 }); continue; }
    if (o.kind === 'guide') { const pt = portrait(o.name, () => render()); items.push({ t: 'slab', x: o.x, y: 1, z: o.y, w: o.w, h: 4, d: o.h, c: { k: 'guide' + o.name + (pt ? 1 : 0), cw: 410, ch: 660, draw: (c, w, h) => drawGuide(c, w, h, o.name, pt) } }); continue; }
    if (o.kind === 'sgmodel') { // miniaturas procedurales de Ingenios (no hay modelos oficiales): Torre de asedio y Catapulta, y fichas de Desesperación
      const pieces = [...Array(o.T).fill('T'), ...Array(o.C).fill('C')];
      pieces.forEach((k, i) => { const a = (-0.9 + i * 0.9) * 1 - Math.PI / 2 + 0.2, cx = o.x + 215 * Math.cos(a) * 0.9 + (i - 1) * 6, cz = o.y + 215 * Math.sin(a), yw = -a + Math.PI / 2, wd = [.42, .26, .14], st2 = [.3, .2, .12];
        if (k === 'T') { items.push({ t: 'blk', x: cx, y: -34, z: cz, w: 44, h: 10, d: 34, col: wd, yaw: yw }); items.push({ t: 'blk', x: cx, y: -24, z: cz, w: 36, h: 62, d: 26, col: st2, yaw: yw }); items.push({ t: 'blk', x: cx, y: 38, z: cz, w: 46, h: 5, d: 34, col: wd, yaw: yw });
          for (const [dx, dz] of [[-20, -14], [20, -14], [-20, 14], [20, 14]]) items.push({ t: 'blk', x: cx + dx * Math.cos(yw) + dz * Math.sin(yw), y: 43, z: cz - dx * Math.sin(yw) + dz * Math.cos(yw), w: 7, h: 9, d: 7, col: st2, yaw: yw });
          for (const dz of [-16, 16]) for (const dx of [-14, 14]) items.push({ t: 'post', x: cx + dx * Math.cos(yw) + dz * Math.sin(yw), z: cz - dx * Math.sin(yw) + dz * Math.cos(yw), r: 6, h: 14, col: [.12, .09, .06] }); }
        else { items.push({ t: 'blk', x: cx, y: -34, z: cz, w: 52, h: 8, d: 26, col: wd, yaw: yw }); items.push({ t: 'blk', x: cx - 6 * Math.cos(yw), y: -26, z: cz + 6 * Math.sin(yw), w: 8, h: 34, d: 30, col: st2, yaw: yw }); items.push({ t: 'blk', x: cx + 10 * Math.cos(yw), y: -4, z: cz - 10 * Math.sin(yw), w: 58, h: 5, d: 7, col: wd, yaw: yw - 0.0 }); items.push({ t: 'blk', x: cx + 36 * Math.cos(yw), y: -2, z: cz - 36 * Math.sin(yw), w: 14, h: 10, d: 14, col: [.2, .13, .08], yaw: yw });
          for (const dz of [-15, 15]) items.push({ t: 'post', x: cx + dz * Math.sin(yw), z: cz + dz * Math.cos(yw), r: 8, h: 10, col: [.12, .09, .06] }); } });
      for (let i = 0; i < o.d; i++) { const a = Math.PI / 2 + (i - (o.d - 1) / 2) * .35; items.push({ t: 'post', x: o.x + 190 * Math.cos(a), z: o.y + 190 * Math.sin(a), r: 11, h: 7, col: [.45, .02, .05] }); items.push({ t: 'post', x: o.x + 190 * Math.cos(a), z: o.y + 190 * Math.sin(a), r: 6, h: 9, col: [.1, .02, .02] }); }
      continue; }
    if (o.kind === 'siege') { for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI; items.push({ t: 'post', x: o.x + 155 * Math.cos(a), z: o.y + 155 * Math.sin(a), r: 4, h: 42, col: [.35, .2, .1] }); items.push({ t: 'post', x: o.x + 155 * Math.cos(a), z: o.y + 155 * Math.sin(a), r: 5, h: 46, col: [.8, .12, .08] }); } continue; }
    if (o.kind === 'ctrl') { const c = o.side === 'FP' ? [.29, .64, .78] : [.88, .38, .25]; items.push({ t: 'disc', x: o.x + 78, z: o.y + 50, r: 18, hh: 6, col: c }); items.push({ t: 'pole', x: o.x + 78, z: o.y + 50, h: 80 }); items.push({ t: 'flag', x: o.x + 78, y: 46, z: o.y + 50, w: 46, h: 32, col: c, face: true }); continue; }
    if (o.kind === 'hl') { items.push({ t: 'ring', x: o.x, z: o.y, r: o.r, col: hex(o.c), a: .95, pulse: true }); continue; }
    if (o.kind === 'opp') { const c = hex(o.c), dx = o.x2 - o.x1, dz = o.y2 - o.y1, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx), dl = o.atk ? 16 : 62, gap = o.atk ? 44 : 30;
      for (let d = 30; d + dl < len - 90; d += dl + gap) items.push({ t: 'bar', x: o.x1 + dx / len * (d + dl / 2), z: o.y1 + dz / len * (d + dl / 2), yaw, l: dl, w: 24, h: 5, col: c, a: .92 });
      items.push({ t: 'ring', x: o.x1, z: o.y1, r: 95, col: c, a: .55 }); items.push({ t: 'ring', x: o.x2, z: o.y2, r: 120, col: c, a: .95, pulse: true });
      if (o.atk) items.push({ t: 'plate', x: o.x2, y: 90, z: o.y2, h: 90, c: { k: 'sw', segs: [], bare: '⚔' }, face: true, lean: 0 }); continue; }
    if (o.kind === 'unit' || o.kind === 'nz') { const i0 = items.length; UNOW.push({ n: o.n || 'NZ', x, z, i0 });
      const nz = o.kind === 'nz', fp = !nz && 'EDNRG'.includes(o.n), col = nz ? [.1, .06, .12] : DISC(NC[o.n]);
      items.push({ t: 'disc', x, z, r: 62, hh: 7, col });
      // una sola figura por grupo: líder > élite > regular; debajo, el recuento
      let key, h;
      if (nz) { key = 'SH_NZ'; h = 118 * SC; } else if (o.l > 0) { key = fp ? `FP_${o.n}_l` : ELK[o.n]; h = (fp ? 92 : 88) * SC; } else if (o.e > 0) { key = o.n === 'S' && TROLLR.has(o.rg) ? 'M_troll' : `${fp ? 'FP_' : 'SH_'}${o.n}_e`; h = (key === 'M_troll' ? 96 : 80) * SC; } else { key = `${fp ? 'FP_' : 'SH_'}${o.n}_r`; h = 64 * SC; }
      items.push({ t: 'mesh', key, x, z, h, face: true });
      if (o.l > 0 && !fp && !nz) { const px = x + 46; items.push({ t: 'pole', x: px, z: z - 10, h: 190 }); items.push({ t: 'flag', x: px, y: 96, z: z - 10, w: 62, h: 80, art: `models/banner_${o.n}.jpg`, face: true }); }
      const segs = nz ? [{ i: 'z', n: o.l }] : [o.r && { i: 'r', n: o.r }, o.e && { i: 'e', n: o.e }, o.l && { i: 'l', n: o.l }].filter(Boolean);
      if (segs.length) plate(x, z + 78, segs, { bg: fp ? '#1d4a85' : '#8a1d18' });
      UNOW[UNOW.length - 1].i1 = items.length;
    } else if (o.kind === 'minion') { items.push({ t: 'disc', x, z: o.y + 4, r: 54, hh: 8, col: o.col || [.55, .13, .12] }); items.push({ t: 'mesh', key: o.key, x, z: o.y + 4, h: 132 * SC, face: true });
    } else if (o.kind === 'comp') { items.push({ t: 'disc', x, z: o.y + 4, r: 44, hh: 7, col: [.29, .64, .78] }); items.push({ t: 'mesh', key: o.key, x, z: o.y + 4, h: 86 * SC, face: true }); }
    else if (o.kind === 'fell') { items.push({ t: 'disc', x, z: o.y - 34, r: 66, hh: 8, col: [.85, .66, .25] }); items.push({ t: 'mesh', key: 'C_Portadores', x, z: o.y - 34, h: 96 * SC, face: true }); if (o.rev) items.push({ t: 'ring', x, z: o.y - 34, r: 92, col: [.88, .38, .25], a: .95, pulse: true }); }
  }
  cardsGL(items); renderHand3d();
  lb3.innerHTML = '';
  if (TRY) { const tr = TRY.T_uboat_Tray_Uboat, ar = TRY.T_uboat_DiceArea_Uboat; for (const [sd, cx, cz, s] of [['FP', W * 0.12 + 1.5 * 125, H + 326, 55], ['SH', W * 0.66 + 3 * 125, H + 476, 82]]) { items.push({ t: 'mesh', key: 'T_uboat_Tray_Uboat', x: cx, z: cz, y: -34, h: tr.H * s, yaw: 0, mt: 1 }); items.push({ t: 'mesh', key: 'T_uboat_DiceArea_Uboat', x: cx, z: cz, y: -34 + (ar.ymin - tr.ymin) * s, h: ar.H * s, yaw: 0, mt: 1 }); } } // bandejas de dados del mod (Das Boot)
  if (MTN) for (const m of MTN.items) items.push({ t: 'mesh', key: m.k, x: (.5 + m.x / 151) * W, z: (.5 - m.z / 104) * H, h: .5 * MTN.h[m.k] * m.s * W / 151, yaw: -m.yaw * Math.PI / 180, mt: 1, tint: [2.1, 1.95, 1.75] }); // montañas del mod (decorado)
  ensureGL().setScene(items, ''); placeLabels();
  { const mv = []; for (const u of UNOW) { if (u.i1 == null) continue; if (UPREV.some((p) => !p.u && p.n === u.n && Math.abs(p.x - u.x) < 3 && Math.abs(p.z - u.z) < 3 && (p.u = 1))) continue; let b = null, bd = 1e9; for (const p of UPREV) if (!p.u && p.n === u.n) { const d = Math.hypot(p.x - u.x, p.z - u.z); if (d < bd) { bd = d; b = p; } } if (b && bd > 3 && bd < 1500) { b.u = 1; mv.push({ u, dx: b.x - u.x, dz: b.z - u.z, o: items.slice(u.i0, u.i1).filter((it) => it.x !== undefined && it.z !== undefined).map((it) => [it, it.x, it.z]) }); } }
    cancelAnimationFrame(glTw); if (mv.length) { const t0 = performance.now(), D = 650 / (SET.speed || 1), B = ensureGL(); const f = (now) => { const k = Math.min(1, (now - t0) / D), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; for (const m of mv) for (const [it, ox, oz] of m.o) { it.x = ox + m.dx * (1 - e); it.z = oz + m.dz * (1 - e); } B.dirty = true; if (k < 1) glTw = requestAnimationFrame(f); }; f(t0); } }
}
// al reanudar, resalta lo que hizo el rival desde tu última acción
function resumeMark() { try { if (cfg.vs === 'hot') return G.events.length; for (let i = G.events.length - 1; i >= 0; i--) if (G.events[i].side === cfg.human) return i + 1; } catch (e) {} return G.events.length; }
function oppEvents() { if (!G) return []; const me = cfg.vs === 'hot' ? actorOf(G) : cfg.human; return G.events.slice(oppMark).filter((e) => e.side !== me && !e.secret); }

function renderOppBar() { let b = document.getElementById('oppBar'); if (!b) { b = document.createElement('div'); b.id = 'oppBar'; b.style.cssText = 'position:absolute;left:6px;top:44px;z-index:4;max-width:62%;background:#000b;color:#f1e6cf;border-radius:8px;padding:4px 8px;font-size:12px;line-height:1.35;pointer-events:none'; const w = document.getElementById('stageWrap'); (w || document.body).appendChild(b); }
  const ev = oppEvents().filter((e) => e.text).slice(-4); b.style.display = ev.length ? '' : 'none'; b.innerHTML = ev.map((e, i, arr) => `<div style="color:${e.side === 'FP' ? '#7fc6e6' : '#ee866b'}">▸ ${e.text}</div>`).join(''); }
function renderTop() { try { renderOppBar(); } catch (e) {}
  $('#turnInfo').textContent = G.winner ? `Fin: ${SN[G.winner.side]} (${G.winner.how})` : `Turno ${G.turn} · ${phaseName()}`;
  $('#vpInfo').textContent = `PV  PL ${G.vp.FP} · S ${G.vp.SH} · Corr ${G.fellowship.corruption}/12`;
}
function phaseName() { return { community: '2 · Comunidad', assign: '3 · Asignación de búsqueda', actions: '5 · Resolución de acciones' }[G.phase]; }
const isHumanTurn = () => !G.winner && (cfg.vs === 'hot' || actorOf(G) === cfg.human);

function syncActSel() { const sel = $('#actSel'); if (!sel) return; const bs = [...document.querySelectorAll('#actions button')].filter((b) => !b.disabled);
  sel.innerHTML = '<option value="">Acción…</option>' + bs.map((b, i) => `<option value="${i}">${b.textContent.trim().slice(0, 60)}</option>`).join('');
  sel.onchange = () => { const b = bs[+sel.value]; sel.value = ''; if (b) b.click(); }; }
$('#dockTog').onclick = () => $('#game').classList.toggle('dockOpen');
function renderDock() {
  const dice = $('#dice'), act = $('#actions'), msg = $('#phaseMsg'); dice.innerHTML = ''; act.innerHTML = '';
  if (G.winner) { msg.textContent = `¡Victoria de ${SN[G.winner.side]}!`; act.innerHTML = '<button onclick="location.reload()">Nueva partida</button>'; return; }
  const who = actorOf(G);
  { const ub = document.createElement('button'); ub.id = 'undoBtn'; ub.textContent = '↶ Deshacer'; ub.onclick = undo; ub.hidden = !(isHumanTurn() && undoOK()); msg.before(ub); const old = document.querySelectorAll('#undoBtn'); old.forEach((x) => { if (x !== ub) x.remove(); }); }
  { document.querySelectorAll('#rpBtn,#spBtn').forEach((x) => x.remove()); const rb = document.createElement('button'); rb.id = 'rpBtn'; rb.textContent = '🎬 Repetir rival'; rb.onclick = replayMenu; rb.hidden = !REPL.last.length || busy || cfg.vs === 'hot'; msg.before(rb); const sb = document.createElement('button'); sb.id = 'spBtn'; sb.textContent = SET.speed === 0.5 ? '🐢 ×½' : '▶ ×1'; sb.title = 'Velocidad de la cámara y de las acciones de la IA'; sb.onclick = () => { SET.speed = SET.speed === 0.5 ? 1 : 0.5; saveSet(); sb.textContent = SET.speed === 0.5 ? '🐢 ×½' : '▶ ×1'; }; msg.before(sb); }
  msg.textContent = isHumanTurn() ? `Tu turno — ${SN[who]}` : `Piensa la IA (${SN[who]})…`;
  for (const s of ['FP', 'SH']) { if (!G.dice?.[s]) continue; if (cfg.vs === 'ai' && s !== cfg.human && false) continue;
    G.dice[s].forEach((d, i) => { const [ic, nm] = FACE[d.f] || ['⚑', String(d.f)]; const b = document.createElement('button'); b.className = `die ${s === 'FP' ? 'fp' : 'sh'}${d.used ? ' used' : ''}${sel.die === i && who === s ? ' sel' : ''}`; b.innerHTML = `${ic}<small>${nm}${d.sp ? ' ★' : ''}</small>`; if (d.sp) b.title = d.sp;
      b.onclick = () => { if (!isHumanTurn() || d.used || s !== who) return; sel = { die: i, from: null, act: null, sep: null }; render(); }; dice.appendChild(b); }); }
  if (G.wome?.on) { const me = solo() ? cfg.human : who; const st = (k) => G.wome.play[k] ? `${KNAME[k]} ${Object.values(G.wome.fig[k]).reduce((a, b) => a + b, 0)}/8` : null; const act2 = WM.KINDS.filter((k) => WM.KSIDE[k] === me).map(st).filter(Boolean);
    const hd = document.createElement('div'); hd.style.cssText = 'width:100%;color:#cdbf9d;font-size:12px'; hd.textContent = `⚑ Facciones: ${act2.join(' · ') || 'ninguna en juego'} · mano ${G.wome.hand[me].map((ci) => WM.card(me, ci).title).join(', ') || 'vacía'}`; act.appendChild(hd); }
  if (!isHumanTurn() || busy) return;
  const la = legalActions(G, who);
  if (la.some((a) => a.t === 'huntChoice')) { const t = G.huntPending.tile; msg.textContent = `Búsqueda: se ha robado una loseta (${t.v === 'eye' ? 'Ojo' : 'daño ' + t.v}${t.reveal ? ', Revelar' : ''}). ¿La cancelas o sufres una baja? (si no eliges nada, el daño va a la Corrupción)`; if (G.huntPending.stage === 'wsgi') msg.textContent = `Búsqueda: se ha robado una loseta (${t.v === 'eye' ? 'Ojo' : 'daño ' + t.v}${t.reveal ? ', Revelar' : ''}). Gollum es el Guía: ¿descartas «We Shall Get It» para robar otra loseta?`;
    for (const a of la) add(act, a.v === 'cGuide' ? 'Sufrir una baja: eliminar al Guía (en vez de Corrupción)' : a.v === 'cGimli' ? 'Sufrir una baja: Gimli (Baruk Khazâd, en vez de Corrupción)' : a.v === 'cRand' ? 'Sufrir una baja: un Compañero al azar (en vez de Corrupción)' : a.v === 'c22' ? 'Cancelar con la carta de la mesa' : a.v === 'nenya' ? 'Cancelar con el Anillo Nenya (se roba otra loseta)' : a.v === 'hobbits' ? 'Hobbits Guía: eliminar a Meriadoc y Peregrin para cancelar la loseta' : a.v === 'wsgi' ? 'Descartar «We Shall Get It» y robar otra loseta' : a.v === 'gollum' ? 'Gollum Guía: revelar la Comunidad para reducir el daño en 1' : a.v === 'sepGuide' ? 'Guía hobbit: separarse de la Comunidad para reducir el daño en 1' : G.huntPending?.stage === 'wsgi' ? 'Resolver esta loseta' : 'No cancelar', () => step(a)); return; }
  if (la.some((a) => a.t === 'pick')) { msg.textContent = la[0].title; for (const a of la) add(act, a.label, () => step(a)); return; }
  if (la.some((a) => a.t === 'chooseSpecial')) { msg.textContent = 'Has tirado varios dados especiales: elige UNO (los demás se descartan este turno; si hay Ojo debe ser Ojo)'; for (const a of la) add(act, `${FACE[a.f]?.[1] || a.f} (${a.name})`, () => step(a)); return; }
  if (G.battle) return battlePanel(la, msg, act);
  if (G.second && G.second.side === who) { sel.die = G.second.die; msg.textContent += ' · puedes mover un 2.º ejército'; add(act, 'Terminar movimiento (usar el dado)', () => step({ t: 'endMove', die: G.second.die })); }
  if (G.rec && G.rec.side === who) { sel.die = G.rec.die; msg.textContent += ' · puedes reclutar una 2.ª pieza (Regular o Caudillo) en OTRO asentamiento'; add(act, 'Terminar reclutamiento (usar el dado)', () => step({ t: 'endRec', die: G.rec.die })); }
  if (G.phase === 'community') { add(act, 'Terminar fase de Comunidad', () => step({ t: 'endCommunity' })); if (la.some((a) => a.t === 'declare')) add(act, 'Declarar Comunidad (revelar posición)', () => step({ t: 'declare' })); if (la.some((a) => a.t === 'enterMordor')) add(act, 'Entrar en Mordor', () => step({ t: 'enterMordor' })); return; }
  if (G.phase === 'assign') { msg.textContent = 'Sombra: ¿cuántos dados a la Casilla de Búsqueda?'; for (const a of la) add(act, `${a.n} dado${a.n === 1 ? '' : 's'}`, () => step(a)); return; }
  for (const a of la.filter((x) => x.t === 'vilya')) add(act, '💍 Anillo Vilya: conservar el dado que acabas de usar', () => step(a));
  for (const a of la.filter((x) => x.t === 'ftokSep')) add(act, `🪙 Ficha Comunidad: separar a ${a.name} → ${a.to} (la ficha pasa a la Sombra como Palantír)`, () => step(a));
  if (la.some((x) => x.t === 'ftokPass')) add(act, 'No usar la ficha Comunidad', () => step({ t: 'ftokPass' }));
  for (const a of la.filter((x) => x.t === 'catapult2')) add(act, `🪨 Repetir el ataque de Catapulta en ${a.region}`, () => step(a));
  if (la.some((x) => x.t === 'endCat')) add(act, 'Terminar los ataques de Catapulta', () => step({ t: 'endCat' }));
  if (sel.die == null) { msg.textContent += ' · elige un dado'; if (la.some((a) => a.t === 'pass')) add(act, 'Pasar', () => step({ t: 'pass' })); return; }
  const mine = la.filter((a) => a.die === sel.die);
  const simple = mine.filter((a) => ['fhide', 'discard'].includes(a.t) || (a.t === 'fmove' && a.to == null)); const lab = { fmove: 'Mover Comunidad', fhide: 'Ocultar Comunidad', drawCard: 'Robar carta', discard: 'Descartar dado' };
  for (const a of simple) add(act, lab[a.t], () => step(a));
  for (const a of mine.filter((x) => x.t === 'drawCard')) add(act, a.deck === 'strat' ? 'Robar carta de Evento' : 'Robar carta de Personaje', () => step(a));
  for (const a of mine.filter((x) => x.t === 'engine')) add(act, `${a.kind === 'T' ? '🗼 Torre' : '🪨 Catapulta'} de asedio en ${a.region}${a.from ? ` (retirada de ${a.from})` : ''}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'catapult')) add(act, `🪨 Ataque de Catapulta en ${a.region}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'playCard')) add(act, 'Jugar: ' + (CARD_TEXT[cardKey(who, a.card.d, a.card.i)]?.title || '?'), () => step(a));
  for (const nm of [...new Set(mine.filter((x) => x.t === 'separate').map((x) => x.name))]) add(act, `Separar a ${nm}`, () => { sel.sep = nm; render(); hint(`Elige destino para ${nm}`); });
  const rg = mine.filter((x) => x.t === 'ring'); if (rg.length) { const nm = { char: 'Personaje', muster_army: 'Alistar/Ejército', event: 'Evento', eye: 'Ojo' }; for (const a of rg) add(act, `💍 Anillo Élfico → ${nm[a.to]}`, () => step(a)); }
  for (const a of mine.filter((x) => x.t === 'wEnter')) add(act, `⚑ ${KNAME[a.kind]} entran en juego`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'wRecruit')) add(act, `⚑ Reclutar: ${KNAME[a.kind]}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'balrogUse')) add(act, a.what === 'activate' ? '🔥 USE BALROG: activar al Balrog (nivel 2)' : `🔥 Mover al Balrog a ${a.to}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'balrogOff')) add(act, '☀ Hacer inactivo al Balrog', () => step(a));
  for (const a of mine.filter((x) => x.t === 'gothRecruit')) add(act, a.kind === 'r' ? `⚔ Gothmog: reclutar 1 unidad regular de Sauron en ${a.region}` : `⚔ Gothmog: mejorar 1 regular de Sauron a Élite en ${a.region}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'wsPeek')) add(act, '🔮 Báculo de Mago: mirar la carta superior del mazo de Caza', () => { step(a); dialog(`<b>Báculo de Mago</b><br>La carta superior del mazo de Caza es: «${G.peek}»`, [{ t: 'OK' }]); });
  for (const a of mine.filter((x) => x.t === 'corsairNew')) add(act, `⚓ Corsairs of Umbar: nuevo barco Corsario en ${a.region}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'celeDiscard')) add(act, `🌿 Celeborn: descartar ${a.side === 'FP' ? 'tu' : 'la'} carta persistente «${(CARD_TEXT[cardKey(a.side, a.d, a.i)] || {}).title || ''}»`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'sarVoice')) add(act, a.kind === 'rec' ? '🏯 Voz de Saruman: reclutar 1 regular de Isengard en cada asentamiento' : '🏯 Voz de Saruman: 2 regulares de Orthanc pasan a Élite', () => step(a));
  for (const a of mine.filter((x) => x.t === 'forgoil')) add(act, `⚔ Atacar ${a.to} desde ${a.from}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'gatesUse')) add(act, '🚪 Las Puertas están Cerradas: descartar y robar una loseta de Caza adicional', () => step(a));
  for (const a of mine.filter((x) => x.t === 'wForce')) add(act, a.card === 'Majesty and Glory' ? '✋ Forzar el descarte de «Majestad y gloria» (usa este dado y descarta dos cartas de Evento)' : `✋ Forzar el descarte de «${a.card}» (usa este dado)`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'forceDiscard')) add(act, `✋ Forzar el descarte de «${a.card}» (usa este dado${a.ring ? ' y un Anillo Élfico' : ''})`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'skipImm')) add(act, 'Renunciar a la acción gratuita del Evento', () => step(a));
  for (const a of mine.filter((x) => x.t === 'compAdv')) add(act, `${a.who}: hacer avanzar a ${NATIONS[a.nation][0]} 1 paso (usa este dado)`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'lEnter')) add(act, a.who === 'gothmog' ? '👁 Hacer entrar a Gothmog en Minas Morgul (dado de Reclutamiento)' : a.who === 'balrog' ? '🔥 Hacer entrar al Balrog en Moria (Elfos y Enanos avanzan 1)' + (a.rec ? ' + reclutar 1 ' + (a.rec === 'r' ? 'regular' : 'élite') + ' de Sauron' : '') : a.who === 'elrond' ? '🧝 Hacer entrar a Lord Elrond en Rivendel (dado de Reclutamiento)' : '🧝‍♀️ Hacer entrar a la Dama Galadriel en Lórien (dado de Reclutamiento)', () => step(a));
  for (const a of mine.filter((x) => x.t === 'narya')) add(act, `💍 Anillo Narya: ${NATIONS[a.nation][0]} pasa a En Guerra (gasta este dado)`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'wTok')) add(act, a.card === 'stone' ? '⚑ Piedra de Erech: reclutar una figura de los Muertos' : '⚑ Saruman es un vecino: reclutar un Ent en Fangorn', () => step(a));
  for (const a of mine.filter((x) => x.t === 'wBlack')) add(act, `⚑ Velas negras: ${a.mode === 'recruit' ? 'reclutar Corsario en Umbar' : 'mover Corsarios 4 regiones'}${a.hit ? ' + 1 daño de Caza (descartar Corsario)' : ''}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'fmv')) add(act, `➜ ${KNAME[a.k] || a.k}: de ${a.from} a ${a.to}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'fmvEnd')) add(act, '✔ Terminar el movimiento de Facción', () => step(a));
  for (const a of mine.filter((x) => x.t === 'wDraw')) add(act, '⚑ Robar carta de facción', () => step(a));
  for (const a of mine.filter((x) => x.t === 'wPlay')) add(act, '⚑ Jugar: ' + WM.card(who, G.wome.hand[who][a.idx]).title, () => step(a));
  for (const a of mine.filter((x) => x.t === 'tblForce')) add(act, `Forzar el descarte de «${(CARD_TEXT[(a.cs === 'FP' ? (a.d === 'strat' ? 'eSH' : 'cSH') : (a.d === 'strat' ? 'ePL' : 'cPL')) + a.i] || {}).title || 'carta persistente'}»${a.ring ? ' (gastando un Anillo Élfico)' : ''}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kAwaken')) add(act, `👑 Despertar a ${a.who} en ${a.to}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kCorrupt')) add(act, `🕯 Intentar corromper a ${a.who} (retira un Ojo de la Caza)`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'toiEnter')) add(act, '🛡️ ' + a.who + ' entra en ' + a.region, () => step(a));
  for (const a of mine.filter((x) => x.t === 'toiHennethJoin')) add(act, '🏕️ Henneth Annûn: Faramir se une a la Comunidad', () => step(a));
  for (const a of mine.filter((x) => x.t === 'toiHenneth')) add(act, '🏕️ Henneth Annûn: curar 1 de Corrupción', () => step(a));
  for (const a of mine.filter((x) => x.t === 'toiGrima')) add(act, '🐍 Gríma susurra desde ' + a.loc, () => step(a));
  for (const a of mine.filter((x) => x.t === 'toiWolves')) add(act, '🐺 Grandes Lobos: Regular → Élite en ' + a.region, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kElven')) add(act, '👑 Thranduil, Rey Elfo: Regular → Élite en el Reino del Bosque', () => step(a));
  for (const a of mine.filter((x) => x.t === 'kRemoveCorrupted')) add(act, `✖ Retirar del juego a ${a.who} corrupto (dado de Personaje)`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kPower')) add(act, `👑 Habilidad de ${a.who} con el dado de Gobernante${a.token ? ' (gastando su ficha Ruler)' : ''}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kRec')) add(act, `Reclutar ${a.kind === 'e' ? 'una Élite' : a.kind === 'l' ? 'un Líder' : 'un Regular'} en ${a.region}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kPowerEnd')) add(act, '✔ Terminar la habilidad', () => step(a));
  for (const a of mine.filter((x) => x.t === 'kRemoveTile')) add(act, `🕯 Descartar al azar una loseta de Corrupción de ${a.who}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kKeepTiles')) add(act, `No quitar corrupción a ${a.who}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'kDraw')) add(act, a.deck ? `Robar otra carta de Evento (${a.deck === 'strat' ? 'Estrategia' : 'Personaje'})` : 'No robar más', () => step(a));
  for (const a of mine.filter((x) => x.t === 'kdiscard')) add(act, `Descartar el dado ${G.dice[who][a.die].ruler ? 'de Gobernante' : ''} (${G.dice[who][a.die].f})`, () => step(a));
  mine.filter((x) => x.t === 'kPick').forEach((a, i) => add(act, `Colocar la loseta ${i + 1} en el Soberano`, () => step(a)));
  for (const a of mine.filter((x) => x.t === 'minion')) add(act, `Invocar a ${MINION_NAME[a.minion]} en ${a.region}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'lordEnter')) add(act, `${a.who} entra en ${a.region}`, () => step(a));
  for (const a of mine.filter((x) => x.t === 'enterFP')) add(act, `Voluntad del Oeste: ${a.who} entra en ${a.region}`, () => step(a));
  const pol = mine.filter((a) => a.t === 'pol'); for (const a of pol) add(act, `Avanzar ${NATIONS[a.nation][0]}`, () => step(a));
  const rec = mine.filter((a) => a.t === 'recruit'); if (rec.length) { const regs = [...new Set(rec.map((a) => a.region))]; add(act, `Reclutar… (${regs.length} lugares)`, () => recruitMenu(rec)); }
  if (mine.some((a) => a.t === 'move' || a.t === 'attack' || a.t === 'cmove' || a.t === 'siege' || a.t === 'sally')) addMode(act, 'army', '⚔ Mover / atacar / asediar un ejército');
  for (const a of mine.filter((x) => x.t === 'siege' || x.t === 'sally')) add(act, `${a.t === 'siege' ? 'Asediar' : 'Salida desde'} ${a.region}`, () => step(a));
  if (mine.some((a) => a.t === 'nazgul' || a.t === 'mmove')) addMode(act, 'nz', '👁 Mover Nazgûl y Siervos');
  for (const a of mine.filter((x) => x.t === 'endNM')) add(act, '✔ Terminar el movimiento de Nazgûl y Siervos', () => step(a));
  if (mine.some((a) => a.t === 'fmove' && a.to)) addMode(act, 'fm', '🧝 Mover la Comunidad');
  if (mine.some((a) => a.t === 'fmove' && a.far)) add(act, sel.far ? '🔭 Far-sighted: SÍ (−1 dado de Caza)' : '🔭 Far-sighted: no', () => { sel.far = !sel.far; render(); });
}
function openRules(focus) { modal('📖 Libro de reglas', '<p class="fine">Cargando…</p>'); Rb.mount($('#modalB'), focus).catch(() => { $('#modalB').innerHTML = '<p>No se pudo cargar el libro de reglas (¿sin conexión y sin descargar?).</p>'; }); }
function rulesB() { const B = G.battle; if (!B) return; openRules(rbFocus(B)); }
function battlePanel(la, msg, act) {
  const B = G.battle, w = B.wait; const last = B.log.filter((x) => x.attHits !== undefined).slice(-1)[0];
  msg.innerHTML = `<b>⚔ Batalla en ${B.r}</b>` + (last ? ` · ronda ${last.round}: tus impactos ${B.att === w.side ? last.attHits : last.defHits}, del rival ${B.att === w.side ? last.defHits : last.attHits}` : '') + (last?.hf ? ` · 🎲 dados de Hazaña: ${last.hf.dice.map((f) => ({ hit: '⭐ Impacto', hitmiss: '⚔ Impacto/Fallo', moral: '🛡️✨ Moral', sac: '☠ Sacrificio', shield: '🛡 Escudo' }[f])).join(', ')}` : '');
  const q = w.kind === 'kome' ? `${w.name}. ¿Usar la habilidad?` : w.kind === 'target' ? `${w.name}: elige el objetivo` : w.kind === 'selfN' && w.key ? `${w.name}` : w.kind === 'selfN' ? `${w.name}: ¿cuántos impactos te infliges a ti mismo? (hasta ${w.max})` : w.kind === 'retreatField' ? `¿Retirar tu ejército a ${w.dest} o seguir combatiendo?` : w.kind === 'retreat' ? '¿Retirarte al Baluarte (asedio) o combatir en campo?' : w.kind === 'cease' ? '¿Continúas el ataque o cesas?' : w.kind === 'siegeExt' ? 'Asedio: ¿prolongas la batalla otra ronda?' : w.kind === 'ctb' ? 'Llamada a la batalla de una facción:' : w.kind === 'ctbEnd' ? '¿Terminas la batalla ahora con tu carta de facción?' : w.kind === 'majesty' ? '¿Descartas «Majestad y gloria» para impedir cartas de combate y facciones de la Sombra?' : 'Carta de combate (secreta) para esta ronda:';
  const p = document.createElement('div'); p.style.cssText = 'width:100%;margin:6px 0;color:#f1e6cf'; p.textContent = q; act.appendChild(p);
  add(act, '📖 Reglas de esta fase', () => rulesB());
  for (const a of la) { const t = w.kind === 'target' ? a.label : w.kind === 'selfN' && w.key ? (a.v === 0 ? 'Ninguno' : `${a.v}`) : w.kind === 'selfN' ? (a.v === 0 ? 'Ninguno' : `Infligirme ${a.v} impacto${a.v > 1 ? 's' : ''}`) : w.kind === 'siegeExt' ? (a.v < 0 ? 'Terminar la ronda de asedio' : a.name === 'evil' ? 'Conocimiento maligno (Boca Númenóreo): prolongar 1 ronda sin reducir Élite' : a.name === 'tower' ? 'Retirar una Torre de asedio y prolongar la batalla una ronda' : a.name === 'elite' ? 'Reducir una unidad de Élite a Regular y seguir' : 'Descartar un Corsario («El último golpe del destino») y seguir') : w.kind === 'ctb' ? (a.v < 0 ? 'No llamar' : `Llamar: ${CTB_ES[a.name] || a.name}`) : w.kind === 'ctbEnd' ? (a.v ? 'Terminar la batalla' : 'Continuar') : w.kind === 'majesty' ? (a.v ? 'Descartar y prohibir' : 'Mantener') : w.kind === 'card' ? (a.v < 0 ? 'No jugar carta' : `Jugar: ${a.name}`) : w.kind === 'retreatField' ? (a.v ? `Retirarse a ${w.dest}` : 'Seguir combatiendo') : w.kind === 'retreat' ? (a.v ? 'Retirarse al asedio' : 'Combatir en campo') : (a.v ? 'Cesar el ataque' : 'Continuar el ataque'); add(act, t, () => step(a)); }
}
function addMode(p, m, t) { const b = document.createElement('button'); b.textContent = t; b.className = sel.mode === m ? 'on' : ''; b.onclick = () => { sel.mode = sel.mode === m ? null : m; sel.from = null; render(); hint(sel.mode === 'army' ? 'Toca el ejército que quieres mover o atacar' : sel.mode ? 'Toca la región de destino' : ''); }; p.appendChild(b); }
function add(p, t, f) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { lastLabel = t; f(); }; p.appendChild(b); }

function targets() {
  if (G?.nm && G.nm.side === G.toAct) { sel.die = G.nm.die; sel.mode = 'nz'; } else if (G?.second && G.second.side === G.toAct) { sel.die = G.second.die; sel.mode = 'army'; }
  const t = { pick: [], to: [], atk: new Set() }; if (!G || G.battle || !isHumanTurn() || G.phase !== 'actions' || sel.die == null) return t;
  const la = legalActions(G, G.toAct).filter((a) => a.die === sel.die);
  if (sel.sep) { t.to = [...new Set(la.filter((a) => a.t === 'separate' && a.name === sel.sep).map((a) => a.to))]; return t; }
  const mv = la.filter((a) => a.t === 'move' || a.t === 'attack' || a.t === 'cmove'); const nz = la.filter((a) => a.t === 'nazgul' || a.t === 'mmove');
  const sg = la.filter((a) => a.t === 'siege' || a.t === 'sally'); if (!sel.mode) return t; if (sel.from == null) { if (sel.mode === 'army') t.pick = [...new Set([...mv.map((a) => a.from), ...sg.map((a) => a.region)])]; if (sel.mode === 'nz' && nz.length) t.to = [...new Set(nz.map((a) => a.to))]; const fm = la.filter((a) => a.t === 'fmove' && a.to); if (sel.mode === 'fm' && fm.length) t.to = [...new Set(fm.map((a) => a.to))]; }
  else for (const a of mv.filter((a) => a.from === sel.from)) { t.to.push(a.to); if (a.t === 'attack') t.atk.add(a.to); }
  return t;
}
// Por qué no se puede mover/atacar desde una región con el dado elegido (reglas del libro, sin suposiciones)
function whyNoArmy(r) {
  const me = actorOf(G); const mine = Object.entries(G.units[r] || {}).filter(([n, u]) => side(n) === me && (u.r + u.e) > 0);
  const leads = Object.entries(G.leaders[r] || {}).filter(([n, c]) => side(n) === me && c > 0).length + (me === 'SH' ? (G.nazgul[r] || 0) : 0);
  if (!mine.length && !leads) return `No tienes ningún ejército en ${r}.`;
  if (G.besieged?.[r]) return `${r} está asediado: tu ejército no puede moverse ni atacar desde allí (solo puede intentar una salida).`;
  if (mine.length && mine.every(([n]) => G.pol?.[n]?.step !== 0)) return `Las Naciones de ${r} aún no están En guerra: sus unidades no pueden moverse ni atacar.`;
  if (!mine.length) return `En ${r} solo hay Líderes: un ejército necesita al menos una unidad.`;
  return `Con este dado ningún ejército de ${r} puede moverse ni atacar: no hay destino legal (límite de apilamiento, fronteras o paso bloqueado).`;
}
function onRegion(r) {
  if (G?.nm && G.nm.side === G.toAct) { sel.die = G.nm.die; sel.mode = 'nz'; } else if (G?.second && G.second.side === G.toAct) { sel.die = G.second.die; sel.mode = 'army'; }
  if (!isHumanTurn() || G.phase !== 'actions' || sel.die == null || busy) return; const la = legalActions(G, G.toAct).filter((a) => a.die === sel.die);
  if (sel.sep) { const a = la.find((x) => x.t === 'separate' && x.name === sel.sep && x.to === r); if (a) return step(a); sel.sep = null; render(); return; }
  if (!sel.mode) return;
  if (sel.from == null) {
    if (sel.mode === 'army') {
      const sg = la.find((a) => (a.t === 'siege' || a.t === 'sally') && a.region === r); if (sg && !la.some((a) => (a.t === 'move' || a.t === 'attack' || a.t === 'cmove') && a.from === r)) return sg.t === 'sally' ? armyPick(sg) : step(sg);
      if (la.some((a) => (a.t === 'move' || a.t === 'attack' || a.t === 'cmove') && a.from === r)) { sel.from = r; render(); hint(`Elige destino desde ${r}`); return; }
      return hint(whyNoArmy(r));
    }
    if (sel.mode === 'nz') {
      const ns = la.filter((a) => (a.t === 'nazgul' || a.t === 'mmove') && a.to === r);
      if (ns.length > 1) { modal('Mover a ' + r, '<div class="seg" style="flex-direction:column">' + ns.map((a, i) => `<button data-i="${i}">${a.t === 'nazgul' ? (a.n || 1) + ' Nazgûl desde ' + a.from : (MN_NAME[a.minion] || a.minion) + ' (desde ' + a.from + ')'}</button>`).join('') + '</div>'); document.querySelectorAll('#modalB [data-i]').forEach((b) => (b.onclick = () => { closeModal(); step(ns[+b.dataset.i]); })); return; }
      if (ns.length === 1) return step(ns[0]);
    }
    if (sel.mode === 'fm') { const n = la.find((a) => a.t === 'fmove' && a.to === r && !!a.far === !!sel.far); if (n) return step(n); }
  } else {
    const a = la.find((x) => (x.t === 'move' || x.t === 'attack' || x.t === 'cmove') && x.from === sel.from && x.to === r); if (a) return (a.t === 'cmove' ? step(a) : armyPick(a));
    const from0 = sel.from; sel.from = null; render(); hint(`${r} no es un destino legal desde ${from0} con este dado (debe ser una región adyacente que permita el apilamiento y el movimiento del ejército).`);
  }
}
// Elegir qué parte del ejército se mueve/ataca (el resto queda como retaguardia)
function armyPick(a) {
  const me = actorOf(G), from = a.from ?? a.region; const units = Object.entries(G.units[from] || {}).filter(([n, u]) => side(n) === me && (u.r + u.e) > 0 && (a.t !== 'attack' || true));
  const leads = Object.entries(G.leaders[from] || {}).filter(([n, c]) => side(n) === me && c > 0); const naz = me === 'SH' ? (G.nazgul[from] || 0) : 0;
  const total = units.reduce((t, [, u]) => t + u.r + u.e, 0) + leads.reduce((t, [, c]) => t + c, 0) + naz;
  if (total <= 1) return step(a);
  const sel2 = {}; for (const [n, u] of units) sel2['u' + n] = { r: u.r, e: u.e }; for (const [n, c] of leads) sel2['l' + n] = c; sel2.z = naz;
  const draw = () => { const rows = [];
    for (const [n, u] of units) for (const k of ['r', 'e']) if (u[k] > 0) rows.push(`<div class="stp"><span>${NATIONS[n][0]} · ${k === 'e' ? 'Élite' : 'Regular'}</span><button data-k="u${n}.${k}" data-d="-1">−</button><b>${sel2['u' + n][k]}/${u[k]}</b><button data-k="u${n}.${k}" data-d="1">+</button></div>`);
    for (const [n, c] of leads) rows.push(`<div class="stp"><span>Líder ${NATIONS[n][0]}</span><button data-k="l${n}" data-d="-1">−</button><b>${sel2['l' + n]}/${c}</b><button data-k="l${n}" data-d="1">+</button></div>`);
    if (naz) rows.push(`<div class="stp"><span>Nazgûl</span><button data-k="z" data-d="-1">−</button><b>${sel2.z}/${naz}</b><button data-k="z" data-d="1">+</button></div>`);
    modal(a.t === 'sally' ? `Salida desde ${from}` : `${a.t === 'attack' ? 'Atacar' : 'Mover'} ${from} → ${a.to}`, rows.join('') + '<button id="pkAll" style="width:100%;margin-top:8px">Todo el ejército</button><button id="pkSel" style="width:100%;margin-top:6px">Usar la selección (el resto queda de retaguardia)</button>');
    document.querySelectorAll('#modalB [data-k]').forEach((b) => b.onclick = () => { const [k, f] = b.dataset.k.split('.'), d = +b.dataset.d; if (k === 'z') sel2.z = Math.max(0, Math.min(naz, sel2.z + d)); else if (k[0] === 'u') { const n = k.slice(1), mx = G.units[from][n][f]; sel2[k.split('.')[0]][f] = Math.max(0, Math.min(mx, sel2['u' + n][f] + d)); } else { const n = k.slice(1); sel2[k] = Math.max(0, Math.min(G.leaders[from][n], sel2[k] + d)); } draw(); });
    $('#pkAll').onclick = () => { closeModal(); step(a); };
    $('#pkSel').onclick = () => { const part = {}, lead = {}; let any = 0, ldr = 0; for (const [n] of units) { const x = sel2['u' + n]; if (x.r + x.e) { part[n] = { ...x }; any += x.r + x.e; } } for (const [n] of leads) { lead[n] = sel2['l' + n]; ldr += lead[n]; } ldr += sel2.z;
      const die = G.dice[me][a.die]; if (die && (die.f === 'char') && !ldr) return hint('El dado de Personaje exige al menos un líder en el grupo');
      if (!any) return hint('Elige al menos una unidad'); closeModal(); step({ ...a, part, lead, naz: sel2.z }); };
  };
  draw();
}
const MINION_NAME = { serp: 'la Serpiente Negra', mirk: 'la Sombra de Mirkwood', ugl: 'Uglúk', saruman: 'Saruman', rey: 'el Rey Brujo', boca: 'la Boca de Sauron', jefe: 'el Rey Brujo, Jefe de los Espectros', bocaN: 'la Boca de Sauron Númenóreo' };
function recruitMenu(rec) {
  const rows = rec.map((a, i) => `<button data-i="${i}" style="width:100%;margin:4px 0;text-align:left">${a.kind === 'e' ? 'Élite' : a.kind === 'l' ? 'Caudillo' : 'Regular'} de ${NATIONS[a.nation][0]} en ${a.region}</button>`).join('');
  modal('Reclutar', rows); document.querySelectorAll('#modalB button').forEach((b) => b.onclick = () => { closeModal(); step(rec[+b.dataset.i]); });
}
function hint(t) { const h = $('#hint'); h.textContent = t; h.style.display = 'block'; clearTimeout(hint.t); hint.t = setTimeout(() => (h.style.display = 'none'), 2500); }

// ---------- modales ----------
function modal(t, html) { $('#modalT').textContent = t; $('#modalB').innerHTML = html; $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; const f = afterModal; afterModal = null; if (f) f(); }
$('#modalX').onclick = closeModal; $('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
$('#btnRules').onclick = () => { if (G && G.battle) rulesB(); else openRules(null); };
$('#btnLog').onclick = () => { const me = solo() ? cfg.human : null; modal('Registro de la partida', G.events.slice(-60).reverse().filter((e) => !(e.secret && e.side !== me && cfg.vs === 'ai' && me === 'FP' ? false : false)).map((e, i) => `<div class="logrow ${e.side} ${G.events.length - 1 - i >= oppMark && e.side !== me ? 'new' : ''}">T${e.turn} · ${e.side === 'FP' ? 'PL' : 'Sombra'}: ${e.secret && me === 'FP' ? 'Búsqueda (resultado oculto)' : e.text}</div>`).join('') || '<p>Sin acciones aún.</p>'); };
$('#btnHand').onclick = () => { const me = solo() ? cfg.human : (G.phase === 'assign' ? 'SH' : G.toAct); const h = G.cards[me].hand;
  modal(`Tu mano (${h.length}/6)`, h.map((c) => { const t = CARD_TEXT[cardKey(me, c.d, c.i)]; return t ? `<div class="logrow ${me}"><b>${t.title}</b> <small>(${c.d === 'strat' ? 'Evento' : 'Personaje'} · ${t.meta})</small><br><span style="font-size:13px;color:#cdbf9f">${t.text}</span></div>` : ''; }).join('') || '<p>Sin cartas.</p>'); };
$('#btnState').onclick = () => {
  const f = G.fellowship; const pol = Object.entries(G.pol).map(([n, p]) => `<div class="row"><span>${NATIONS[n][0]}${p.active ? '' : ' (pasiva)'}</span><b>${p.step === 0 ? 'En guerra' : 'Casilla ' + p.step}</b></div>`).join('');
  modal('Estado', `<h3>Comunidad</h3><div class="row"><span>Corrupción</span><b>${f.corruption} / 12</b></div><div class="bar"><i style="width:${f.corruption / 12 * 100}%"></i></div><div class="row"><span>Avance oculto</span><b>${f.progress}</b></div><div class="row"><span>Guía</span><b>${f.guide}</b></div><div class="row"><span>Compañeros</span><b>${f.members.length}</b></div><div class="row"><span>Dados en Búsqueda</span><b>${G.huntBox.SH}</b></div><h3>Marcador político</h3>${pol}<h3>Puntos de victoria</h3><div class="row"><span>Pueblos Libres</span><b>${G.vp.FP} / 4</b></div><div class="row"><span>Sombra</span><b>${G.vp.SH} / 10</b></div>`); };

// ---------- menú de partida, ajustes y partidas guardadas ----------
function gameMenu() {
  modal('Menú de partida', `<div class="stack"><button id="gmSave">💾 Guardar partida / cargar / exportar</button><button id="gmUndo" ${undoOK() ? '' : 'disabled'}>↶ Deshacer la última acción${undoOK() ? ': ' + UNDO[UNDO.length - 1].label : ' (no disponible)'}</button><button id="gmSet">⚙ Ajustes: confirmación, cámara y velocidad</button><button id="gmRules">📖 Libro de reglas</button><button id="gmHome">🏠 Volver al menú principal (la partida queda guardada)</button></div>`);
  $('#gmSave').onclick = slotsModal; $('#gmUndo').onclick = () => { closeModal(); undo(); }; $('#gmSet').onclick = settingsModal; $('#gmRules').onclick = () => openRules(G?.battle ? rbFocus(G.battle) : null);
  $('#gmHome').onclick = () => { closeModal(); save(); $('#game').hidden = true; $('#menu').hidden = false; homeSlots(); try { if (localStorage.getItem('wotr')) $('#resumeBtn').hidden = false; } catch (e) {} };
}
function settingsModal() {
  const row = (k, label, opts) => `<div style="margin:10px 0"><div style="color:#a99a7c;font-size:13px;margin-bottom:4px">${label}</div><div class="seg" data-k="${k}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(SET[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  modal('Ajustes', row('confirm', 'Confirmar mis acciones (resumen con Confirmar / Cancelar antes de ejecutar; también en 2 jugadores)', [[true, 'Sí'], [false, 'No']]) + row('follow', 'Cámara que sigue los movimientos del rival y las acciones automáticas', [[true, 'Sí'], [false, 'No']]) + row('speed', 'Velocidad de esos movimientos', [[0.5, 'x1/2'], [1, 'Normal'], [2, 'x2']]));
  document.querySelectorAll('#modalB .seg[data-k] button').forEach((b) => b.onclick = () => { const k = b.parentElement.dataset.k; SET[k] = k === 'speed' ? +b.dataset.v : b.dataset.v === 'true'; saveSet(); b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); });
}
const SLOTS = 5, getSlots = () => { try { return JSON.parse(localStorage.getItem('wotr_slots') || '[]'); } catch (e) { return []; } };
const putSlots = (a) => { try { localStorage.setItem('wotr_slots', JSON.stringify(a)); return true; } catch (e) { return false; } };
function loadData(d) { if (!d || !d.G || !d.cfg || !d.G.fellowship) throw new Error('formato'); G = d.G; cfg = d.cfg; oppMark = resumeMark(); UNDO = []; REPL.cur = []; REPL.last = []; busy = false; closeModal(); save(); startGame(); }
function slotsModal(msg) {
  const inGame = !!G && !$('#game').hidden, sl = getSlots(), fmt = (t) => new Date(t).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  const rows = Array.from({ length: SLOTS }, (_, i) => { const x = sl[i]; return `<div class="logrow ${x ? (x.d.cfg.human || 'FP') : ''}"><b>Ranura ${i + 1}</b>${x ? ` · ${x.name}<br><small>${fmt(x.t)}</small>` : ' · vacía'}<div class="dlgrow" style="margin-top:6px">${x ? `<button data-a="load" data-i="${i}">Cargar</button>` : ''}${inGame ? `<button data-a="save" data-i="${i}">${x ? 'Sobrescribir' : 'Guardar aquí'}</button>` : ''}${x ? `<button data-a="del" data-i="${i}">Borrar</button>` : ''}</div></div>`; }).join('');
  modal('Partidas guardadas', rows + `<div class="stack" style="margin-top:10px">${inGame ? '<button id="slExp">⬇ Exportar la partida actual a un archivo</button>' : ''}<button id="slImp">⬆ Importar partida desde un archivo</button></div><input id="slFile" type="file" accept=".json,application/json" hidden><p class="fine" style="color:#d9a93f">${msg || ''}</p><p class="fine">Además hay guardado automático tras cada acción («Continuar partida guardada»).</p>`);
  document.querySelectorAll('#modalB [data-a]').forEach((b) => b.onclick = () => { const i = +b.dataset.i, a = b.dataset.a, arr = getSlots();
    if (a === 'save') { arr[i] = { t: Date.now(), name: `${SN[cfg.vs === 'ai' ? cfg.human : actorOf(G)]} · turno ${G.turn} · PV ${G.vp.FP}-${G.vp.SH}`, d: { G, cfg } }; slotsModal(putSlots(arr) ? 'Partida guardada en la ranura ' + (i + 1) : 'No hay espacio: borra otra ranura o exporta a archivo'); }
    else if (a === 'del') { arr[i] = null; putSlots(arr); slotsModal(); }
    else { try { loadData(arr[i].d); } catch (e) { slotsModal('No se pudo cargar'); } } });
  if ($('#slExp')) $('#slExp').onclick = () => { try { const u = URL.createObjectURL(new Blob([JSON.stringify({ G, cfg })], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `guerra-del-anillo-turno${G.turn}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); } catch (e) { slotsModal('No se pudo exportar'); } };
  $('#slImp').onclick = () => $('#slFile').click(); $('#slFile').onchange = (e) => { const f = e.target.files[0]; if (!f) return; f.text().then((t) => loadData(JSON.parse(t))).catch(() => slotsModal('Archivo no válido')); };
}

// ---------- bucle de juego ----------
// Ventana informativa ANTES de las acciones cuyo efecto se resuelve automáticamente (y tabla antes de tiradas)
const DICE_TBL = '<table style="margin:6px auto;border-collapse:collapse"><tr><th style="border:1px solid #d9a93f;padding:2px 8px">Dado</th><th style="border:1px solid #d9a93f;padding:2px 8px">Resultado</th></tr>' + [1, 2, 3, 4].map((n) => `<tr><td style="border:1px solid #d9a93f;text-align:center">${n}</td><td style="border:1px solid #d9a93f;padding:2px 8px">fallo</td></tr>`).join('') + '<tr><td style="border:1px solid #d9a93f;text-align:center">5-6</td><td style="border:1px solid #d9a93f;padding:2px 8px"><b>impacto</b></td></tr></table>';
function preInfo(a) {
  const who = actorOf(G);
  switch (a.t) {
    case 'attack': case 'sally': case 'siege': return a.t === 'attack' ? `Vas a atacar ${a.to}. Se resolverá la batalla automáticamente ronda a ronda; los dados de combate se resuelven así:${DICE_TBL}Tus impactos sólo se anotan con 5 o 6 (los Líderes permiten repetir fallos).` : null;
    case 'playCard': { const c = G.cards?.[who]?.hand?.find((h) => h.d === a.card.d && h.i === a.card.i) || a.card; const t = CARD_TEXT?.[cardKey(who, a.card.d, a.card.i)]; return t ? `<img src="${cardFile(who, a.card.d, a.card.i)}" alt="" style="display:block;margin:0 auto 10px;width:min(56vw,250px);border-radius:8px">Vas a jugar «${t.title}»; su efecto se aplicará automáticamente.<br><small>${t.meta || ''}</small>` : null; }
    case 'wPlay': { const c = WM.card(who, G.wome.hand[who][a.idx]); return `Vas a jugar «${c.title}»; su efecto se aplicará automáticamente salvo las elecciones que te pregunte el juego.`; }
    case 'lEnter': return a.who === 'balrog' ? 'El Balrog entra en Moria: Elfos y Enanos avanzan 1 paso y, si procede, se recluta 1 unidad de Sauron. Todo ocurre automáticamente.' : a.who === 'gothmog' ? 'Gothmog entra en Minas Morgul; el motor lo coloca automáticamente.' : null;
    case 'narya': return 'El Anillo Narya hará pasar a la Nación elegida a «En Guerra» automáticamente.';
    case 'wTok': return a.card === 'stone' ? 'Piedra de Erech: se recluta una figura de los Muertos en el Ejército de los Muertos.' : 'Saruman es un vecino: se recluta un Ent en Fangorn.';
    case 'wBlack': return 'Velas Negras: el efecto elegido se aplicará automáticamente.' ;
    case 'forgoil': return 'Los Montañeses se unen al ejército de Isengard para atacar; al terminar la batalla los supervivientes vuelven a ser figuras.';
    default: return null;
  }
}
function dieName(a) { const d = a.die != null && G.dice?.[actorOf(G)]?.[a.die]; return d ? (FACE[d.f]?.[1] || '') : ''; }
function describeAct(a) {
  const nm = (n) => NATIONS[n]?.[0] || n;
  try { switch (a.t) {
    case 'move': case 'cmove': return `Mover ${a.from} → ${a.to}${a.part ? ' (parte del ejército)' : ''}`;
    case 'attack': return `Atacar ${a.from} → ${a.to}${a.part ? ' (parte del ejército)' : ''}`;
    case 'fmove': return a.to ? `Mover la Comunidad a ${a.to}` : 'Mover la Comunidad';
    case 'fhide': return 'Ocultar la Comunidad';
    case 'siege': return `Asediar ${a.region}`;
    case 'sally': return `Salida desde ${a.region}`;
    case 'nazgul': return `Mover ${a.n > 1 || (G.nazgul[a.from] || 0) > 1 ? a.n + ' Nazgûl' : 'Nazgûl'} ${a.from} → ${a.to}`;
    case 'mmove': return `Mover ${MN_NAME[a.minion] || a.minion} ${a.from} → ${a.to}`;
    case 'toiEnter': return a.who + ' entra en ' + a.region;
    case 'toiHennethJoin': return 'Henneth Annûn: Faramir se une a la Comunidad';
    case 'toiHenneth': return 'Henneth Annûn: curar 1 de Corrupción';
    case 'toiGrima': return 'Gríma susurra desde ' + a.loc;
    case 'toiWolves': return 'Grandes Lobos en ' + a.region;
    case 'kElven': return 'Thranduil: Regular élfico → Élite';
    case 'separate': return `Separar a ${a.name} → ${a.to}${a.far ? ' (Far-sighted)' : ''}`;
    case 'recruit': return `Reclutar ${a.kind === 'e' ? 'una Élite' : a.kind === 'l' ? 'un Caudillo' : 'un Regular'} de ${nm(a.nation)} en ${a.region}`;
    case 'pol': return `Avanzar ${nm(a.nation)} en el marcador político`;
    case 'pass': return 'Pasar el turno';
    case 'discard': return 'Descartar el dado';
    case 'drawCard': return a.deck === 'strat' ? 'Robar una carta de Evento' : 'Robar una carta de Personaje';
    case 'playCard': return `Jugar «${CARD_TEXT[cardKey(actorOf(G), a.card.d, a.card.i)]?.title || 'carta'}»`;
    case 'assign': return `Asignar ${a.n} dado${a.n === 1 ? '' : 's'} a la Casilla de Búsqueda`;
    case 'endCommunity': return 'Terminar la fase de Comunidad';
    case 'declare': return 'Declarar la Comunidad (revelar su posición)';
    case 'endMove': return 'Terminar el movimiento (usar el dado)';
    case 'endRec': return 'Terminar el reclutamiento (usar el dado)';
    case 'engine': return `Colocar ${a.kind === 'T' ? 'una Torre' : 'una Catapulta'} de asedio en ${a.region}`;
    case 'catapult': case 'catapult2': return `Ataque de Catapulta en ${a.region}`;
    case 'endCat': return 'Terminar los ataques de Catapulta';
    case 'ftokSep': return `Ficha Comunidad: separar a ${a.name} → ${a.to}`;
    case 'ftokPass': return 'No usar la ficha Comunidad';
  } } catch (e) {}
  return lastLabel || a.t;
}
function dialog(html, btns) { let d = document.getElementById('autoPop'); if (!d) { d = document.createElement('div'); d.id = 'autoPop'; d.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:#0008'; document.body.appendChild(d); }
  d.style.display = 'flex'; d.hidden = false; d.innerHTML = `<div style="background:#2a2118;color:#f1e6cf;border:2px solid #d9a93f;border-radius:14px;padding:18px 22px;max-width:min(440px,90vw);max-height:92vh;overflow:auto;font-size:15px"><div style="margin:0 0 14px">${html}</div><div class="dlgrow">${btns.map((b, i) => `<button data-i="${i}">${b.t}</button>`).join('')}</div></div>`;
  d.querySelectorAll('button').forEach((b) => b.onclick = () => { d.hidden = true; d.style.display = 'none'; d.innerHTML = ''; const f = btns[+b.dataset.i].f; if (f) f(); }); }
function announce(text, ok) { dialog(`<p style="margin:0">⚙ ${text}</p>`, [{ t: 'OK', f: ok }]); }
function step(a, remote) {
  if (!remote && !(cfg.vs === 'net' && actorOf(G) !== cfg.human) && !a._pre) {
    const t = preInfo(a);
    if (SET.confirm) { const d = dieName(a); return void dialog(`<b>${describeAct(a)}</b>${d ? `<br><small style="color:#a99a7c">Usas el dado de ${d}</small>` : ''}${t ? `<div style="margin-top:10px;font-size:14px">${t}</div>` : ''}<p style="margin:10px 0 0;color:#a99a7c;font-size:13px">¿Confirmas esta acción?</p>`, [{ t: 'Confirmar', f: () => step({ ...a, _pre: 1 }, remote) }, { t: 'Cancelar', f: () => render() }]); }
    if (t) return void announce(t, () => step({ ...a, _pre: 1 }, remote)); }
  if (a._pre) { a = { ...a }; delete a._pre; }
  return step0(a, remote); }
// ---- deshacer: vuelve a antes de cualquier acción tuya de este turno de juego (incluye lo que respondió el rival).
// Si hubo azar de por medio (dados, cartas, losetas), al deshacer se reinicia el generador: el rival puede obtener un resultado distinto.
const undoOK = () => { if (!G || G.winner || busy || cfg.vs !== 'ai') return false; UNDO = UNDO.filter((u) => u.turn === G.turn); return UNDO.length > 0; };
function undoTo(i) { const u = UNDO[i]; UNDO = UNDO.slice(0, i); G = JSON.parse(u.j); G.rngState = (Math.random() * 4294967296) >>> 0; oppMark = Math.min(oppMark, G.events.length); REPL.cur = []; sel = { die: null, from: null, act: null, sep: null }; busy = false; closeModal(); save(); render(); hint('Deshecho hasta antes de: ' + u.label); advance(); }
function undo() { if (!undoOK()) return hint('No hay acciones tuyas que deshacer en este turno');
  const rows = UNDO.map((u, i) => `<button data-i="${i}" style="display:block;width:100%;text-align:left;margin:4px 0">${i === UNDO.length - 1 ? '↶ ' : '⏪ '}Antes de: ${u.label}${u.rnd ? ' <small style="color:#c9a24a">· el rival obtuvo un beneficio por azar; puede cambiar</small>' : ''}</button>`).reverse().join('');
  modal('Deshacer acciones de tu turno', `<p style="font-size:14px">Elige hasta qué punto volver. Lo que hizo el rival después se deshace también; si dependía del azar, al repetirlo el resultado puede ser distinto.</p>${rows}`);
  document.querySelectorAll('#modalB button[data-i]').forEach((b) => b.onclick = () => undoTo(+b.dataset.i)); }
// ---- cámara que sigue los movimientos
const posSnap = () => JSON.stringify([G.units, G.leaders, G.nazgul, G.minions || {}, G.control || {}, G.besieged || {}]);
function diffRegs(prej) { const a = JSON.parse(prej), now = [G.units, G.leaders, G.nazgul, G.minions || {}, G.control || {}, G.besieged || {}], set = [];
  [0, 1, 2, 4, 5].forEach((i) => { const A = a[i] || {}, B = now[i] || {}; for (const r of new Set([...Object.keys(A), ...Object.keys(B)])) if (JSON.stringify(A[r]) !== JSON.stringify(B[r]) && !set.includes(r)) set.push(r); });
  { const A = a[3] || {}, B = now[3]; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (A[k] !== B[k]) for (const r of [A[k], B[k]]) if (r && !set.includes(r)) set.push(r); }
  return set.filter((r) => REG[r]); }
function focusOf(evs, pre, skipRegs) { const mine = cfg.vs === 'ai' ? cfg.human : null, list = [], push = (r) => { if (r && REG[r] && !list.includes(r) && !(skipRegs || []).includes(r)) list.push(r); };
  for (const e of evs) { if (e.secret || e.hidden) continue; if (mine && e.side === mine && !e.auto) continue; push(e.from); push(e.to); push(e.region); }
  for (const r of diffRegs(pre)) push(r); return list.slice(0, 6); }
function camTo(cx, cy, dur) { return new Promise((res) => { const x0 = view.x + view.w / 2, y0 = view.y + view.h / 2, w0 = view.w, tw = Math.min(w0, useGL() ? 4800 : 3400), t0 = performance.now(), ar = view.h / view.w;
  const fr = (t) => { const p = Math.min(1, (t - t0) / dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, w = w0 + (tw - w0) * e; view.w = w; view.h = w * ar; view.x = x0 + (cx - x0) * e - w / 2; view.y = y0 + (cy - y0) * e - view.h / 2; setView(); if (p < 1) requestAnimationFrame(fr); else res(); }; requestAnimationFrame(fr); }); }
async function follow(list, evs, spd, force) { if ((!force && (!SET.follow || cfg.vs === 'hot')) || !list.length || $('#game').hidden) return; const f = 1 / (spd || SET.speed);
  for (const e of evs || []) if (e.card && !e.secret && !(cfg.vs === 'ai' && e.side === cfg.human && !e.auto)) cardToast(e.card, e.text, 2600 * f);
  for (const r of list) { const [x, y] = A(r); await camTo(x, y, 800 * f); await new Promise((r2) => setTimeout(r2, 900 * f)); } }
function cardToast(key, text, ms) { try { let d = document.getElementById('cardToast'); if (!d) { d = document.createElement('div'); d.id = 'cardToast'; document.body.appendChild(d); } d.innerHTML = `<img src="${keyFile(key)}" alt="">${text || ''}`; d.style.display = ''; clearTimeout(cardToast.t); cardToast.t = setTimeout(() => (d.style.display = 'none'), ms); } catch (e) {} }
function step0(a, remote) { const mineBefore = cfg.vs === 'ai' && actorOf(G) === cfg.human && !remote;
  if (mineBefore) { UNDO.push({ j: JSON.stringify(G), turn: G.turn, label: describeAct(a) }); if (UNDO.length > 60) UNDO.shift(); if (REPL.cur.length) { REPL.last = REPL.cur; REPL.cur = []; } }
  const pre = posSnap(); const rs0 = G.rngState; sel = { die: null, from: null, act: null, sep: null }; const before = actorOf(G), evN = G.events.length; if (cfg.vs === 'ai' && before === cfg.human) Learn.noteOpp(a); apply(G, a); if (mineBefore && G.rngState !== rs0 && UNDO.length) UNDO[UNDO.length - 1].rnd = 1; G.seq = (G.seq || 0) + 1; if (cfg.vs === 'net' && !remote && LINK) LINK.send({ t: 'act', a, seq: G.seq }); save();
  const newEv = G.events.slice(evN); { const au = newEv.filter((e) => e.auto); if (au.length) { modal('Acción automática del motor', au.map((e) => `<p>${e.text}</p>`).join('') + '<button id="autoOk" style="width:100%">OK</button>'); $('#autoOk').onclick = closeModal; } }
  if (cfg.vs === 'hot' && G.phase === 'actions' && actorOf(G) !== before && !G.winner) { oppMark = hotStart; hotStart = G.events.length; return handoff(actorOf(G)); }
  const fl = SET.follow && cfg.vs !== 'hot' ? focusOf(newEv, pre, [a.from, a.to, a.region]) : [];
  render(); if (!fl.length) return advance();
  busy = true; render(); follow(fl, newEv).then(() => { busy = false; render(); advance(); }); }
async function replayRival(spd) { if (!REPL.last.length || busy) return; busy = true; render(); hint('Repetición del turno del rival (' + (spd === 0.5 ? '½ velocidad' : 'velocidad normal') + ')'); const keep = { ...view };
  for (const fr of REPL.last) { for (const e of fr.ev) { if (!e.card) hint(e.text); } await follow(fr.fl, fr.ev, spd, true); await new Promise((r) => setTimeout(r, 500 / spd)); }
  Object.assign(view, keep); setView(); busy = false; render(); }
function replayMenu() { if (!REPL.last.length) return hint('Aún no hay un turno del rival que repetir');
  modal('Repetir lo que hizo el rival', `<p style="font-size:14px">Vuelve a mostrar con la cámara las acciones del rival en su último turno (${REPL.last.reduce((n, f) => n + f.ev.length, 0)} sucesos).</p><div class="stack"><button id="rpH">🐢 A ½ de velocidad</button><button id="rpN">▶ A velocidad normal</button></div>`);
  $('#rpH').onclick = () => { closeModal(); replayRival(0.5); }; $('#rpN').onclick = () => { closeModal(); replayRival(1); }; }
function handoff(s) { $('#handT').textContent = `Turno de ${SN[s]}`; $('#handoff').hidden = false; render(); $('#handBtn').onclick = () => { $('#handoff').hidden = true; oppMark = G.events.length - 0; render(); advance(); }; }
// Acciones sin decisión del jugador humano: las ejecuta el motor automáticamente
function forcedAction() {
  if (!G || G.winner || busy || !isHumanTurn()) return null; const who = actorOf(G), la = legalActions(G, who);
  if (!la.length) return null; if (la.length === 1) return la[0];
  if (G.battle || G.phase !== 'actions') return null;
  if (la.every((a) => a.t === 'discard' || a.t === 'pass')) return la.find((a) => a.t === 'pass') || la[0];
  return null;
}
function describeAuto(a) {
  const T = { pass: 'No puedes hacer nada útil: el motor pasa tu turno.', discard: 'Solo puedes descartar un dado: el motor lo descarta.', endCommunity: 'Fin de la fase de Comunidad: no hay nada que decidir.', assign: 'Asignación de dados a la Caza: única opción posible.', fhide: 'La Comunidad se oculta.', fmove: 'La Comunidad avanza (única opción).', drawCard: 'Robas una carta (única opción).', battleChoice: 'Decisión única en la batalla: el motor la aplica.' };
  return T[a.t] || `Acción única disponible (${a.t}): el motor la ejecuta.`;
}
function advance() {
  if (!G) return; if (G.winner) { if (cfg.vs === 'ai' && !G.learned) { G.learned = 1; Learn.end(G.winner.side); save(); const st = Learn.stats(); announce(`La IA ha aprendido de esta partida (${st.games} partidas, ${st.wins} victorias de la IA). Nivel ${cfg.level === 'easy' ? 'Fácil' : cfg.level === 'hard' ? 'Difícil' : 'Medio'}: sigue aprendiendo y adaptándose a tu estilo.`, () => {}); } return; }
  const fa = forcedAction(); if (fa) { busy = true; render(); return void announce(describeAuto(fa), () => { busy = false; step({ ...fa, _pre: 1 }); }); }
  if (cfg.vs !== 'ai') return; const who = actorOf(G);
  if (who === cfg.human) { if (!G.events.length) oppMark = 0; return; }
  busy = true; render();
  setTimeout(() => {
    const ai = who, lv = cfg.level === 'auto' ? 'medium' : cfg.level, pre = posSnap(), evN = G.events.length, rsA = G.rngState;
    if (G.battle) {} else if (G.phase === 'assign') { const a = { t: 'assign', n: chooseAssign(G, lv) }; Learn.noteAI(G, a); apply(G, a); }
    else if (G.phase === 'community') apply(G, chooseCommunity(G, ai));
    else { const a = chooseAction(G, ai, lv); if (a) { Learn.noteAI(G, a); apply(G, a); } }
    save(); const newEv = G.events.slice(evN), fl = focusOf(newEv, pre); if (G.rngState !== rsA && UNDO.length) UNDO[UNDO.length - 1].rnd = 1; REPL.cur.push({ fl, ev: newEv.filter((e) => !e.secret && !e.hidden).map((e) => ({ text: e.text, card: e.card, side: e.side, auto: e.auto })) }); render();
    follow(fl, newEv).then(() => { busy = false; render(); advance(); });
  }, 650 / SET.speed);
}
Learn.load();
// ---------- online (WebRTC sin servidor) ----------
let LINK = null;
const cp = (t) => { try { navigator.clipboard.writeText(t).catch(() => {}); } catch (e) {} };
function wire(link) { LINK = link;
  link.onmsg = (m) => {
    if (m.t === 'state') { G = m.G; cfg = { ...cfg, ...m.cfg, vs: 'net', human: m.cfg.guestSide }; oppMark = G.events.length; save(); closeModal(); if ($('#game').hidden) startGame(); else { render(); advance(); } }
    else if (m.t === 'act' && G) { if (m.seq !== (G.seq || 0) + 1) { link.send({ t: 'resync' }); return; } step(m.a, true); }
    else if (m.t === 'resync' && G) link.send({ t: 'state', G, cfg: { guestSide: cfg.human === 'FP' ? 'SH' : 'FP', lords: cfg.lords, wome: cfg.wome } });
  };
  link.onstate = (s) => { const b = $('#netBadge'); if (b) { b.hidden = false; b.textContent = s === 'open' ? '● Online' : '○ ' + s; } if (s === 'closed' || s === 'failed' || s === 'disconnected') { busy = false; announce('Conexión con el rival perdida. La partida está guardada; puedes reconectar desde Menú → Online → «Continuar la partida guardada».', () => {}); } };
}
function openLobby() {
  if (!Net.supported()) return modal('Online', '<p>Este navegador no admite WebRTC.</p>');
  const saved = (() => { try { const d = JSON.parse(localStorage.getItem('wotr')); return d && d.cfg.vs === 'net' ? d : null; } catch (e) { return null; } })();
  modal('Partida online', `<p class="fine">Dos jugadores, sin servidor: os intercambiáis dos códigos (por WhatsApp, etc.). Después la conexión es directa.</p>
  <h3>Soy el anfitrión</h3>${saved ? '<div class="seg alt"><button id="nResume">Continuar la partida guardada</button></div>' : ''}<button id="nHost" class="primary" style="width:100%">1. Crear invitación (juego: ${cfg.human === 'FP' ? 'Pueblos Libres' : 'Sombra'})</button>
  <textarea id="nCode" rows="3" style="width:100%;display:none" readonly></textarea><button id="nCopy" class="ghost" style="display:none;width:100%">Copiar código</button>
  <textarea id="nAns" rows="3" placeholder="2. Pega aquí el código de respuesta del invitado" style="width:100%;display:none"></textarea><button id="nGo" style="display:none;width:100%">3. Conectar</button>
  <h3>Soy el invitado</h3><textarea id="nInv" rows="3" placeholder="Pega aquí el código de invitación" style="width:100%"></textarea><button id="nJoin" style="width:100%">Responder</button>
  <textarea id="nOut" rows="3" style="width:100%;display:none" readonly></textarea><button id="nCopy2" class="ghost" style="display:none;width:100%">Copiar mi respuesta y enviarla al anfitrión</button><p id="nMsg" class="fine"></p>`);
  let resume = false; const msg = (t) => { $('#nMsg').textContent = t; };
  if ($('#nResume')) $('#nResume').onclick = (e) => { resume = !resume; e.currentTarget.classList.toggle('on', resume); };
  $('#nHost').onclick = async () => { try { msg('Generando…'); cfg.vs = 'net'; const l = new Net.Link(); wire(l); const code = await l.createOffer(); $('#nCode').value = code; $('#nCode').style.display = $('#nCopy').style.display = $('#nAns').style.display = $('#nGo').style.display = ''; cp(code); msg('Código copiado. Envíalo al invitado y pega su respuesta.');
    $('#nCopy').onclick = () => cp(code);
    $('#nGo').onclick = async () => { try { await l.acceptAnswer($('#nAns').value); msg('Conectando…'); } catch (e) { msg('Código de respuesta no válido'); } };
    const prev = l.onstate; l.onstate = (s) => { prev(s); if (s === 'open') { if (resume && saved) { G = saved.G; cfg = { ...saved.cfg }; } else { G = makeMatch(); G.seq = 0; } oppMark = G.events.length; save(); l.send({ t: 'state', G, cfg: { guestSide: cfg.human === 'FP' ? 'SH' : 'FP', lords: cfg.lords, wome: cfg.wome } }); closeModal(); startGame(); } };
  } catch (e) { msg('Error: ' + e.message); } };
  $('#nJoin').onclick = async () => { try { msg('Generando respuesta…'); const l = new Net.Link(); wire(l); const code = await l.acceptOffer($('#nInv').value); $('#nOut').value = code; $('#nOut').style.display = $('#nCopy2').style.display = ''; cp(code); $('#nCopy2').onclick = () => cp(code); msg('Respuesta copiada. Envíasela al anfitrión; el juego empezará solo al conectar.'); } catch (e) { msg('Código de invitación no válido'); } };
}
// IA: panel de aprendizaje
function openAI() { const st = Learn.stats();
  modal('IA con autoaprendizaje', `<p>Partidas contra ti: <b>${st.games}</b> · victorias de la IA: <b>${st.wins}</b>. Últimas 10 (1 = ganaste tú): ${st.recent.join(' ') || '—'}.</p>
  <p class="fine">Los tres niveles (Fácil, Medio, Difícil) aprenden por separado tras cada partida y la IA se adapta a tus movimientos en cada acción (tu estilo: militar ${(st.oppMil * 100) | 0}% · Anillo ${(st.oppRing * 100) | 0}%) para intentar ganarte. Todo se guarda en este dispositivo.</p>
  <div class="seg"><button data-l="easy">Entrenar Fácil</button><button data-l="medium">Entrenar Medio</button><button data-l="hard">Entrenar Difícil</button></div><div id="aiProg" class="fine"></div><button id="aiReset" class="ghost" style="width:100%">Borrar lo aprendido</button>`);
  let go = false; document.querySelectorAll('.modal [data-l], #modal [data-l]').forEach((b) => b.onclick = async () => { if (go) return; go = true; const lv = b.dataset.l; await Learn.train(makeMatch, { lords: !!cfg.lords, wome: !!cfg.wome, lome: !!cfg.lome2, humans: [] }, 15, (i, n, sc) => { $('#aiProg').textContent = `${lv}: autojuego ${i}/${n} (mejor marcador ${sc})`; }, () => false, lv); Learn.save(); Learn.setLevel(cfg.level); $('#aiProg').textContent += ' · listo, guardado'; go = false; });
  $('#aiReset').onclick = () => { Learn.reset(); closeModal(); }; }
if ($('#aiBtn')) $('#aiBtn').onclick = openAI;
{ const upd = () => { $('#aiOpts').style.display = cfg.vs === 'hot' ? 'none' : ''; $('#lvlBox').style.display = cfg.vs === 'ai' ? '' : 'none'; $('#startBtn').textContent = cfg.vs === 'net' ? 'Online: crear o unirse' : 'Empezar partida'; $('#aiBtn').style.display = cfg.vs === 'net' ? 'none' : ''; }; document.querySelectorAll('#modeSeg button').forEach((b) => b.addEventListener('click', upd)); upd(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../', updateViaCache: 'none' }).then((reg) => { const upd = () => { try { reg.update(); } catch (e) {} }; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') upd(); }); window.addEventListener('pageshow', upd); setInterval(upd, 30 * 60 * 1000); }).catch(() => {});
window.__dbg = { step: (a) => step(a), onRegion: (r) => onRegion(r), pick: (a) => armyPick(a), B3: () => B3, sv: (v) => { Object.assign(view, v); setView(); }, B3x: 0, zoom, get G() { return G; }, cfg: () => cfg, render: () => render() };

$('#btnView').onclick = () => {
  const seg = (v, t) => `<button data-v="${v}" class="${(V3.on ? '3d' : '2d') === v ? 'on' : ''}">${t}</button>`;
  modal('Vista del tablero', `<div class="seg" id="vSeg">${seg('2d', 'Plana (2D)')}${seg('3d', 'Perspectiva (3D)')}</div>
  <div class="vsl"><label>Inclinación</label><input id="vTilt" type="range" min="20" max="72" value="${V3.tilt}"><label>Giro</label><input id="vYaw" type="range" min="-180" max="180" value="${V3.yaw}"></div>
  <p class="fine">En 3D las figuras se ven de pie sobre el tablero. Arrastra para mover y usa pellizco o rueda para el zoom.</p>
  <button id="vReset" class="ghost">Restablecer</button>`);
  const apply = () => { saveV3(); if (V3.on && GLok && !B3) fitView(); render(); upTog(); };
  document.querySelectorAll('#vSeg button').forEach((b) => b.onclick = () => { V3.on = b.dataset.v === '3d'; document.querySelectorAll('#vSeg button').forEach((x) => x.classList.toggle('on', x === b)); apply(); });
  $('#vTilt').oninput = (e) => { V3.tilt = +e.target.value; V3.on = true; apply(); };
  $('#vYaw').oninput = (e) => { V3.yaw = +e.target.value; V3.on = true; apply(); };
  $('#vReset').onclick = () => { V3 = { on: V3.on, tilt: 55, yaw: 0 }; $('#vTilt').value = 55; $('#vYaw').value = 0; apply(); };
};

// teclado estilo Tabletop Simulator: WASD mover, Q/E girar, R/F inclinar
document.addEventListener('keydown', (e) => {
  if (!useGL() || !B3 || $('#game').hidden || !$('#modal').hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const ya = V3.yaw * Math.PI / 180, st = view.w * 0.05, k = e.key.toLowerCase(); let done = true;
  if (k === 'w') { view.x -= Math.sin(ya) * st; view.y -= Math.cos(ya) * st; } else if (k === 's') { view.x += Math.sin(ya) * st; view.y += Math.cos(ya) * st; }
  else if (k === 'a') { view.x -= Math.cos(ya) * st; view.y += Math.sin(ya) * st; } else if (k === 'd') { view.x += Math.cos(ya) * st; view.y -= Math.sin(ya) * st; }
  else if (k === 'q') V3.yaw = Math.max(-180, V3.yaw - 6); else if (k === 'e') V3.yaw = Math.min(180, V3.yaw + 6);
  else if (k === 'r') V3.tilt = Math.min(78, V3.tilt + 3); else if (k === 'f') V3.tilt = Math.max(10, V3.tilt - 3); else done = false;
  if (done) { e.preventDefault(); saveV3(); setView(); }
});

// el zoom de página del navegador se bloquea con touch-action:none (CSS); el zoom del tablero va por pointer events
document.addEventListener('dblclick', (e) => e.preventDefault());
// doble toque: carta -> zoom; región del mapa -> desglose de todas las unidades
let hotStart = 0; let lastTap = { t: 0, el: null };
function zoomCard(src, title) { modal(title || 'Carta', `<img src="${src}" style="width:100%;max-width:520px;display:block;margin:auto;border-radius:10px">`); }
function regionBreakdown(r) {
  if (!G || !r) return; const rows = [];
  const u = G.units[r] || {}, l = G.leaders[r] || {}, nz = G.nazgul[r] || 0;
  Object.entries(u).forEach(([n, x]) => { if (x.r + x.e > 0) rows.push(`<div class="logrow ${side(n)}"><b>${n}</b> · regulares ${x.r}${x.e ? ` · élites ${x.e}` : ''}</div>`); });
  Object.entries(l).forEach(([n, x]) => { if (x) rows.push(`<div class="logrow ${side(n)}"><b>Líderes ${n}</b> · ${x}</div>`); });
  if (nz) rows.push(`<div class="logrow SH"><b>Nazgûl</b> · ${nz}</div>`);
  const m = (G.minions || {})[r]; if (m) rows.push(`<div class="logrow SH"><b>Súbditos/Compañeros</b> · ${Array.isArray(m) ? m.join(', ') : JSON.stringify(m)}</div>`);
  if (G.besieged && G.besieged[r]) rows.push('<div class="logrow">⛨ Asediada' + (G.sg?.on ? ` · Torres ${G.sg.eng?.[r]?.T || 0} · Catapultas ${G.sg.eng?.[r]?.C || 0} · Desesperación ${G.sg.desp?.[r] || 0}` : '') + '</div>');
  modal(String(r), rows.join('') || '<p class="fine">Sin unidades aquí.</p>');
}
document.addEventListener('pointerup', (e) => { const el = e.target, now = Date.now(); const same = lastTap.el === el && now - lastTap.t < 380; lastTap = { t: now, el }; if (!same) return; lastTap.t = 0;
  if (el.tagName === 'IMG' && /cards\//.test(el.src) && !el.closest('#modalB')) return zoomCard(el.src);
  const rg = el.closest && el.closest('[data-r]'); if (rg && G && !$('#game').hidden) regionBreakdown(rg.dataset.r); });
