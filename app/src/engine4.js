// Parte 4: Comunidad, Caza, Mordor, fases de turno, victoria
import * as KM from './kome.js';
import * as LM from './lome.js';
import * as WM from './wome.js';
import { REG, NATIONS, side, roll, FP, SH, DICE_FACES_FP, DICE_FACES_SH, ALT_ID, altOn } from './engine1.js';
import { other, settlementOwner, settlementPV, sideUnits, isStronghold } from './engine2.js';
import CH from './characters.js';
import * as RV from './rivendell.js';
import { HOOK } from './hook.js';
import * as PL from './policy.js';

// Losetas de caza: {v: daño|'eye', reveal: bool, stop: bool}
export const HUNT_POOL = [
  ...Array(3).fill({ v: 2 }), ...Array(4).fill({ v: 1 }), ...Array(4).fill({ v: 'eye' }), ...Array(3).fill({ v: 3 }), { v: 0 }, { v: 0, reveal: true },
];
export const SPECIAL = { // se añaden por cartas
  'Ella-Laraña': { v: 'die', stop: true, side: SH }, 'El Anillo es mío': { v: 'eye', stop: true, side: SH },
  'Dáselo a nosotros': { v: 1, stop: true, side: SH }, 'Y seguían trotando': { v: 3, stop: true, side: SH },
  'Sméagol': { v: -1, side: FP }, 'Capas élficas': { v: 0, side: FP }, 'Redoma': { v: -2, side: FP }, 'Cuerda élfica': { v: 0, side: FP },
};

export function initFellowship(st) {
  const f = st.fellowship;
  f.members = ['Gandalf el Gris', 'Trancos', 'Boromir', 'Legolas', 'Gimli', 'Merry', 'Pippin'];
  f.guide = 'Gandalf el Gris'; f.corruption = 0; f.progress = 0; f.hidden = true; f.region = 'Rivendel'; f.known = 'Rivendel';
  f.mordorStep = -1; st.hunt = { pool: HUNT_POOL.map((t) => ({ ...t })), used: [], special: [] };
  st.out = st.out || 0;
}
export function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((roll(st) - 1 + (roll(st) - 1) / 6) * (i + 1) / 6) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export let adaptCardHook = (st, t) => t; export const setAdaptHook = (f) => { adaptCardHook = f; };
export function drawTile(st) { for (let g = 0; g < 20; g++) { const t = drawTile0(st); if (t.gangrel) { const gd = st.fellowship.guide; if (gd === 'Gollum' || gd === 'Sméagol' || gd === 'Smeagol') { st.hunt.used = st.hunt.used.filter((x) => x !== t); continue; } st.hunt.used = st.hunt.used.filter((x) => x !== t); st.toi = st.toi || {}; st.toi.gangrel = { region: st.fellowship.region, tile: t }; continue; } if (!t.smeagol) return t; if (st.lome?.on && !st.lome.smeagolGone && st.fellowship.members.length) return t; } return { v: 0 }; }
function drawTile0(st) {
  const h = st.hunt; if (h.top?.length) { const t = h.top.shift(); if (!t.once) h.used.push(t); return st.huntCards ? adaptCardHook(st, t) : t; }
  if (!h.pool.length) { h.pool = h.used.map((t) => ({ ...t })); h.used = []; }
  if (!h.pool.length) return { v: 0 };
  const i = Math.floor(rand(st) * h.pool.length); const t = h.pool.splice(i, 1)[0]; if (!t.once) h.used.push(t); return st.huntCards ? adaptCardHook(st, t) : t;
}
export function rand(st) { return ((roll(st) - 1) * 6 + (roll(st) - 1) + ((roll(st) - 1) / 6)) / 36; }

export function guideLevel(st) { LM.syncSmeagol(st); const g = st.fellowship.guide; return CH.companions[g]?.level ?? 0; }
export function bestGuideCandidates(st) { LM.syncSmeagol(st);
  const f = st.fellowship; if (!f.members.length) return ['Gollum'];
  const max = Math.max(...f.members.map((m) => CH.companions[m].level));
  return f.members.filter((m) => CH.companions[m].level === max);
}

// Búsqueda tras mover la Comunidad. Devuelve {tile, hits}
export function huntRoll(st, ctx = {}) {
  const f = st.fellowship; const lvl0 = Math.min(5, st.huntBox.SH); const lvl = st.kome?.farHunt ? Math.min(lvl0, Math.max(1, lvl0 - 1)) : lvl0; let bonus = st.huntBox.FP || 0;
  { const c15 = (st.table?.SH || []).find((x) => x.d === 'char' && x.i === 15); if (c15 && lvl >= 2) { bonus++; st.table.SH = st.table.SH.filter((x) => x !== c15); st.cards.SH.discard.push(c15); } }
  if (altOn(st, FP, 'The Western Way') && f.progress <= 1 && (f.region === 'Puertos Grises' || f.region === 'Camino del Oeste')) return { hits: 0, dice: [], level: lvl, atSea: true };
  const reg = f.hidden ? f.known : f.region; // posición real de la comunidad = f.region
  const real = f.region;
  const rerolls = (isShadowStronghold(st, real) ? 1 : 0) + ((sideUnits(st, real, SH) > 0 || WM.huntFigs(st, real)) ? 1 : 0) + ((st.nazgul[real] || 0) > 0 ? 1 : 0) + (st.toi?.gangrel?.region === real ? 1 : 0); // Stinker (Gollum Gangrel)
  const ok = (d) => d !== 1 && (d === 6 || d + bonus >= 6);
  const dice = Array.from({ length: lvl }, () => roll(st));
  let hits = dice.filter(ok).length; let fails = dice.length - hits;
  // KoME: Uglúk «Marchamos día y noche»: +1 a todos los dados de la repetición si está en la región de la Comunidad o adyacente
  const ug = st.kome?.on && st.minions?.ugl && (st.minions.ugl === real || REG[real].adj.includes(st.minions.ugl)) ? 1 : 0;
  const ok2 = (d) => d !== 1 && (d === 6 || d + bonus + ug >= 6);
  for (let i = 0; i < Math.min(rerolls, fails); i++) if (ok2(roll(st))) hits++;
  return { hits, dice, level: lvl };
}
export function isShadowStronghold(st, r) { return isStronghold(r) && settlementOwner(st, r) === SH; }

// Resolver una loseta: daño = número; usa Guía/cartas por decisión del jugador FP (callback)
export function resolveTile(st, tile, hits, ctl = {}) {
  const f = st.fellowship; LM.syncSmeagol(st); if (tile.smeagol) { LM.smeagolTile(st); return { dmg: 0, revealed: false, casualties: [], smeagol: true }; }
  let dmg = tile.v === 'eye' ? hits : tile.v === 'die' ? roll(st) : tile.v;
  const res = { dmg, revealed: !!tile.reveal, casualties: [] };
  if (dmg < 0) { f.corruption = Math.max(0, f.corruption + dmg); res.dmg = 0; }
  else {
    if (altOn(st, FP, 'Mithril Coat')) { const t = st.table.FP.find((x) => x.i === ALT_ID['Mithril Coat']); st.table.FP = st.table.FP.filter((x) => x !== t); st.cards.FP.discard.push(t); dmg = 0; res.dmg = 0; } // Cota de Mithril (alt.)
    let reduce = ctl.reduce?.(st, dmg) ?? 0;
    if (!ctl.reduce) for (const t of [...(st.table?.FP || [])]) { // cartas 'sobre la mesa' que reducen el daño
      const need = t.i === 407 ? f.members.includes('Gimli') : t.i === 3 ? f.members.includes('Boromir') : t.i === 12 ? (f.members.includes('Gimli') || f.members.includes('Legolas')) : false;
      if (!(t.d === 'char' && (t.i === 3 || t.i === 12 || t.i === 407))) continue;
      if (dmg - reduce > 0 && need) { reduce++; st.table.FP = st.table.FP.filter((x) => x !== t); st.cards.FP.discard.push(t); } }
    if (ctl.guideAct === 'gollum' && dmg - reduce > 0 && f.hidden) { f.hidden = false; res.revealed = true; reduce++; }
    if (ctl.guideAct === 'sepGuide' && dmg - reduce > 0 && f.members.includes(f.guide)) { const g = f.guide; f.members = f.members.filter((x) => x !== g); st.comp[g] = { region: f.region }; f.guide = bestGuideCandidates(st)[0]; reduce++; res.separated = g; }
    dmg = Math.max(0, dmg - reduce);
    if (dmg > 0) {
      const choice = ctl.casualty?.(st, dmg) ?? 'ring'; // 'ring' = corrupción | 'companion'
      if ((choice === 'companion' || choice === 'guide' || choice === 'gimli') && f.members.length) {
        const m = choice === 'gimli' && f.members.includes('Gimli') ? 'Gimli' : choice === 'guide' && f.members.includes(f.guide) ? f.guide : f.members[Math.floor(rand(st) * f.members.length)]; // Baja: el PL elige al Guía o a un Compañero al azar (la Sombra saca ficha)
        f.members = f.members.filter((x) => x !== m); res.casualties.push(m); if ((m === 'Merry' || m === 'Pippin') && f.mordorStep < 0) st.comp[m] = { region: f.region }; // Llevadlos vivos: vuelve a entrar como separado
        { const t18 = (st.table?.SH || []).find((x) => x.d === 'char' && x.i === 18); if (t18) { const h = st.cards.FP.hand.filter((c) => c.d === 'char'); if (h.length) { const c = h[Math.floor(rand(st) * h.length)]; st.cards.FP.hand.splice(st.cards.FP.hand.indexOf(c), 1); st.cards.FP.discard.push(c); } } }
        const lv = CH.companions[m].level; if (dmg > lv) f.corruption += dmg - lv; // exceso a corrupción
        if (f.guide === m) f.guide = bestGuideCandidates(st)[0];
      } else f.corruption += dmg;
    }
  }
  if (tile.reveal && st.fdTable?.SH?.length) { const ks = HOOK.flipAllFD?.(st, SH) || []; if (ks.length) st.events.push({ turn: st.turn, side: SH, text: `Bajo el manto de la Sombra: gira ${ks.length} carta(s) persistente(s) antes de resolver la loseta`, kind: 'card' }); }
  if (f.corruption >= 12) st.winner = { side: SH, how: 'corruption' };
  if (tile.reveal && altOn(st, FP, 'Take Someone You Can Trust') && ['Meriadoc', 'Peregrin'].every((n) => f.members.some((m) => m.startsWith(n)))) { const t = st.table.FP.find((x) => x.i === ALT_ID['Take Someone You Can Trust']); st.table.FP = st.table.FP.filter((x) => x !== t); st.cards.FP.discard.push(t); res.ignoredReveal = true; }
  else if (tile.reveal && f.guide !== 'Gollum') { f.hidden = false; res.revealed = true;
    if (altOn(st, FP, 'Strider') && /^(Aragorn|Trancos)/.test(f.guide || '')) { const rg = f.region; if (!(st.nazgul[rg] > 0)) { f.hidden = true; st.events.push({ turn: st.turn, side: FP, text: 'Strider: sin Nazgûl cazando, la Comunidad se oculta' }); } else { st.nazgul[rg]--; if (!st.nazgul[rg]) delete st.nazgul[rg]; st.reserves.S.z = (st.reserves.S.z || 0) + 1; st.events.push({ turn: st.turn, side: FP, text: `Strider: se elimina 1 Nazgûl que cazaba en ${rg}` }); } } }
  return res;
}

// Mover la Comunidad 1 casilla (dado Personaje del PL): sólo si Oculta
const ROUTE = [['The Watcher in the Water', ['Moria'], 2], ['Shelob', ['Minas Morgul'], 3], ["Don't Follow the Lights!", ['Ithilien del Norte', 'Dagorlad'], 2]];
// Opciones del PL al robarse una loseta de Caza estándar (cancelarla): carta 'sobre la mesa' c22 o anillo Nenya
export function huntOptions(st, t) { const o = []; const tb = st.table?.FP || [];
  const bad = t.v === 'eye' || t.reveal || (typeof t.v === 'number' && t.v >= 2);
  if (!t.side && tb.find((x) => x.d === 'char' && x.i === 22) && bad) o.push('c22');
  if (!t.side && bad && st.lome?.on && st.lome.inPlay.galadriel && st.lome.rings?.nenya === 'FP') o.push('nenya');
  { const fr = st.fellowship.region; if (!t.side && typeof t.v === 'number' && t.reveal && tb.some((x) => x.d === 'char' && x.i === 400) && (st.units[fr]?.I && st.units[fr].I.r + st.units[fr].I.e > 0 || (st.kome?.on && st.minions?.ugl === fr))) o.push('amb'); } // TToI: La ambición de Saruman
  const f = st.fellowship, dmgP = t.v === 'eye' || t.v === 'die' || (typeof t.v === 'number' && t.v >= 1);
  if (dmgP && f.guide === 'Gollum' && f.hidden && f.members.length === 0) o.push('gollum');                                                 // Gollum Guía: revelar la Comunidad para reducir el daño en 1
  if (dmgP && (f.guide === 'Merry' || f.guide === 'Pippin') && f.mordorStep < 0 && f.members.length > 1) o.push('sepGuide');             // Hobbit Guía: separarse para reducir el daño en 1
  if (!t.side && st.riv?.on && ['Merry', 'Pippin'].includes(f.guide) && RV.isAlt(st, 'Merry') && RV.isAlt(st, 'Pippin') && f.members.includes('Merry') && f.members.includes('Pippin') && f.mordorStep < 0) o.push('hobbits');   // Hobbit Guía (alt.): eliminar a ambos para cancelar una loseta estándar
  if (t.side !== FP && f.mordorStep < 0 && f.members.length > 0 && (t.v === 'eye' || t.v === 'die' || t.v > 0)) { if (f.guide && f.members.includes(f.guide)) o.push('cGuide'); if (tb.some((x) => x.d === 'char' && x.i === 407) && f.members.includes('Gimli')) o.push('cGimli'); o.push('cRand'); } // Baja: si queda daño, el PL puede sufrir una baja (Guía o Compañero al azar) en vez de Corrupción
  return o; }
export function finishHunt(st, t, h, ctl, choice) { const tb = st.table?.FP || []; const out = { hunt: h };
  if (choice === 'amb') { const c0 = tb.find((x) => x.d === 'char' && x.i === 400); if (c0) { st.table.FP = tb.filter((x) => x !== c0); st.cards.FP.discard.push(c0); } t = { ...t, reveal: false }; choice = null; }
  if (choice === 'gollum' || choice === 'sepGuide') { ctl = { ...ctl, guideAct: choice }; choice = null; }
  if (choice === 'cGuide' || choice === 'cRand' || choice === 'cGimli') { const cas = choice === 'cGuide' ? 'guide' : choice === 'cGimli' ? 'gimli' : 'companion'; ctl = { ...ctl, casualty: () => cas }; choice = null; }
  if (choice === 'hobbits') { const f2 = st.fellowship; f2.members = f2.members.filter((m) => m !== 'Merry' && m !== 'Pippin'); st.hunt.used.pop(); out.tile = { v: 0, cancelled: true }; out.res = { cancelled: true, casualties: ['Merry', 'Pippin'] }; out.choice = choice; if (f2.members.length && !f2.members.includes(f2.guide)) f2.guide = f2.members[0]; return out; }
  if (choice === 'c22') { const c22 = tb.find((x) => x.d === 'char' && x.i === 22); st.table.FP = tb.filter((x) => x !== c22); st.cards.FP.discard.push(c22); st.hunt.used.pop(); st.hunt.pool.push(t); t = drawTile(st); }
  else if (choice === 'nenya') { st.hunt.used.pop(); st.lome.rings.nenya = 'SH'; st.rings.FP--; st.rings.SH++; t = drawTile(st); /* la loseta cancelada sale del juego */ }
  out.tile = t; out.res = resolveTile(st, t, h.hits, ctl); out.choice = choice; return out; }
export function moveFellowship(st, ctl = {}) {
  const f = st.fellowship; if (!f.hidden || st.winner) return null;
  if (f.mordorStep >= 0) return mordorMove(st, ctl);
  f.progress = Math.min(12, f.progress + 1); if (ctl.to) f.region = ctl.to;
  const h = ctl.noHunt ? { hits: 0, noHunt: true } : huntRoll(st, ctl);
  let out = { hunt: h };
  if (h.hits > 0) {
    const tb = st.table?.FP || []; const g17 = tb.find((x) => x.d === 'char' && x.i === 17);
    if (g17 && (f.members.includes('Gandalf el Gris'))) { st.table.FP = tb.filter((x) => x !== g17); st.cards.FP.discard.push(g17); out.cancelled = true; }
    else { const r = huntDraw(st, h, ctl); if (r.pending) return r; out = r; } }
  return afterHunt(st, out);
}
function huntDraw(st, h, ctl) { const f = st.fellowship; let out = { hunt: h };
  { const t = drawTile(st);
      if (ctl.interactive && wsgiOk(st)) { st.huntPending = { tile: t, hits: h.hits, opts: ['wsgi'], to: ctl.to, actor: SH, stage: 'wsgi' }; return { pending: true, hunt: h }; }
      const opts = huntOptions(st, t);
      if (ctl.interactive && opts.length && (st.humans || []).includes(FP)) { st.huntPending = { tile: t, hits: h.hits, opts, to: ctl.to }; return { pending: true, hunt: h }; }
      let pre = opts.find((o) => o === 'c22' || o === 'nenya') || null;
      if (!pre && opts.some((o) => o === 'cGuide' || o === 'cRand' || o === 'cGimli')) { const dm = t.v === 'eye' ? h.hits : typeof t.v === 'number' ? t.v : 1; const labs = ['ring', ...opts.filter((o) => o === 'cGuide' || o === 'cRand' || o === 'cGimli')]; const cor = f.corruption + dm;
        const pr = labs.map((l) => (l === 'ring' ? (cor >= 11 ? -3 : -0.15 * dm) : -0.6 - 0.1 * f.members.length));
        const k = PL.choose(st, FP, 'hcas', `d${Math.min(dm, 3)}c${Math.min(3, Math.floor(f.corruption / 3))}m${Math.min(f.members.length, 5)}`, labs, pr); if (labs[k] !== 'ring') pre = labs[k]; }
      out = finishHunt(st, t, h, ctl, pre); }
  return out; }
// Caza forzada por carta/habilidad: se roba una loseta como en una Caza con éxito (impactos = hits)
export function forceHunt(st, ctl = {}) { const h = { hits: ctl.hits || 1, dice: [], level: Math.min(5, st.huntBox.SH) }; const r = huntDraw(st, h, ctl); if (r.pending) return r; return afterHunt(st, r); }
function afterHunt(st, out) { const f = st.fellowship;
  if (!f.hidden && out.res?.revealed) for (const [t, rs, d] of ROUTE) if (altOn(st, SH, t) && rs.includes(f.region)) { f.corruption += d; if (f.corruption >= 12) st.winner = { side: SH, how: 'corruption' }; } // persistentes alt. de ruta
  return out; }
// «We Shall Get It» (carta de la Sombra en mesa): si Gollum es el Guía, tras robar una loseta y antes de resolverla, descartar la carta para robar otra; la primera vuelve a la reserva
export const wsgiOk = (st) => !!(st.lome?.on && st.lome.weShallGetIt && st.fellowship.guide === 'Gollum');
export function resolveHuntChoice(st, choice) { const p = st.huntPending; st.huntPending = null;
  if (p.stage === 'wsgi') { let t = p.tile; if (choice === 'wsgi') { st.lome.weShallGetIt = false; if (!t.once) { st.hunt.used.pop(); st.hunt.pool.push(t); } t = drawTile(st); }
    const opts = huntOptions(st, t); if (opts.length && (st.humans || []).includes(FP)) { st.huntPending = { tile: t, hits: p.hits, opts, to: p.to }; return { pending: true }; }
    return afterHunt(st, finishHunt(st, t, { hits: p.hits }, { to: p.to }, opts.find((o) => o === 'c22' || o === 'nenya') || null)); } if (choice === 'sepGuide' && !p.guideAct) { // Habilidad del Guía y después, si queda daño, baja o Corrupción (libro: orden cartas → Guía → baja/Anillo)
    const dm = p.tile.v === 'eye' ? p.hits : typeof p.tile.v === 'number' ? p.tile.v : 2; const f = st.fellowship;
    if (dm - 1 > 0 && f.members.length > 2) { st.huntPending = { ...p, guideAct: 'sepGuide', opts: ['cGuide', 'cRand'] }; return { pending: true }; } }
  const out = finishHunt(st, p.tile, { hits: p.hits }, { to: p.to, ...(p.guideAct ? { guideAct: p.guideAct } : {}) }, choice); return afterHunt(st, out); }
export function mordorMove(st, ctl = {}) {
  const f = st.fellowship; const t = drawTile(st);
  const hits = st.huntBox.SH + (st.huntBox.FP || 0); // Ojo en Mordor = nº de dados en la Casilla de Búsqueda, incluidos los dados PL usados ese turno
  let stop = !!t.stop; { const c5 = (st.table?.FP || []).find((x) => x.d === 'char' && x.i === 405); if (stop && c5 && f.guide === 'Gollum') { st.table.FP = st.table.FP.filter((x) => x !== c5); st.cards.FP.discard.push(c5); stop = false; st.events.push({ turn: st.turn, side: FP, text: 'Samwise el Valeroso: se ignora el icono «Alto»', kind: 'card', auto: true }); } } // TToI
  const res = resolveTile(st, t, hits, ctl);
  if (!stop && !st.winner) { f.mordorStep++; if (f.mordorStep >= 5 && f.corruption < 12) st.winner = { side: FP, how: 'ring' }; }
  return { tile: t, res };
}
export function declareFellowship(st, region) { // PL declara: mueve figura hasta 'progress' regiones
  const f = st.fellowship; f.region = region; f.known = region; f.progress = 0; f.hidden = true;
}

export const ORTHANC_FACES = ['eye', 'event', 'char', 'wh', 'wh', 'wh']; // dado Orthanc (TToI): Ojo, Evento, Personaje, 3× Mano Blanca
// Dados
export function rollDice(st) {
  const recov = (st.huntBox.FP || 0) > 0; LM.recoverSpecial(st);
  const out = { FP: [], SH: [] };
  const nFP = st.diceCount?.FP ?? 4, nSH = st.diceCount?.SH ?? 7;
  const inBoxSH = st.huntBox.SH, free = nSH - inBoxSH;
  for (let i = 0; i < nFP - st.huntBox.FP; i++) out.FP.push(DICE_FACES_FP[roll(st) - 1]);
  const ambForced = !!(st.toi?.on && inBoxSH > 0 && (st.table?.FP || []).some((x) => x.d === 'char' && x.i === 400) && [st.fellowship.region, ...REG[st.fellowship.region].adj].some((x) => (st.units[x]?.I?.r || 0) + (st.units[x]?.I?.e || 0) > 0)); // La ambición de Saruman: el dado Orthanc va a la Casilla
  const orth = !!(st.toi?.on && st.minions?.saruman && free >= 1 && !ambForced); let orthFace = null; // TToI: el dado Orthanc sustituye a un dado estándar mientras Saruman está en juego
  for (let i = 0; i < free - (orth ? 1 : 0); i++) { const f = DICE_FACES_SH[roll(st) - 1]; if (f === 'eye') st.huntBox.SH++; else out.SH.push(f); }
  if (orth) { const f = ORTHANC_FACES[roll(st) - 1]; if (f === 'eye') st.huntBox.SH++; else orthFace = f; }
  if (altOn(st, SH, "Orthanc's Palantír") && settlementOwner(st, 'Orthanc') !== FP) { const k = out.SH.findIndex((f) => f !== 'eye'); if (k >= 0 && st.huntBox.SH < 5) { out.SH.splice(k, 1); st.huntBox.SH++; } } // Palantír de Orthanc (alt.): un dado pasa a Ojo
  if (st.wome?.on) for (const sd of [FP, SH]) if (st.wome.fdie[sd]) { const fk = WM.rollFactionDie(st, sd); if (sd === SH && fk === 'eye') st.huntBox.SH++; else out[sd].push('faction:' + fk); }
  st.dice = { FP: out.FP.map((f) => ({ f, used: false })), SH: out.SH.map((f) => ({ f, used: false })) }; st.officerBattle = false;
  if (orthFace) st.dice.SH.push({ f: orthFace, used: false, orthanc: true });
  RV.addTokens(st);
  if (st.lome?.on) LM.rollSpecial(st, recov);
  if (st.kome?.on) { st.kome.fpDie = KM.awake(st).length > 0; st.kome.shDie = KM.chiefsIn(st).length > 0; st.kome.attempted = {}; // KoME: dados de Gobernante (el de la Sombra nunca va a la Caza; un Ojo en él se queda como dado de Gobernante)
    if (st.kome.fpDie) st.dice.FP.push({ f: DICE_FACES_FP[roll(st) - 1], used: false, ruler: true });
    if (st.kome.shDie) st.dice.SH.push({ f: DICE_FACES_SH[roll(st) - 1], used: false, ruler: true });
    st.kome.discarding = (st.kome.fpDie || st.kome.shDie) ? (st.kome.shDie ? SH : FP) : null; // cada jugador con dado de Gobernante descarta un dado (primero la Sombra)
  }
}

// Victoria militar
export function checkVictory(st, endOfTurn = false) { // las victorias militares SOLO se comprueban en la fase 6 (final del turno); Corrupción/Anillo son instantáneas
  if (st.winner) return st.winner;
  let sh = 0, fp = 0;
  for (const r of Object.values(REG)) {
    if (!r.settlement) continue; const pv = settlementPV(r.name); if (!pv) continue;
    const own = r.nation && NATIONS[r.nation] ? side(r.nation) : null; const ctl = settlementOwner(st, r.name);
    if (own === FP && ctl === SH) sh += pv; if (own === SH && ctl === FP) fp += pv;
  }
  st.vp = { FP: fp, SH: sh };
  if (!endOfTurn) return st.winner;
  if (sh >= 10) st.winner = { side: SH, how: 'military' };
  else if (fp >= 4) st.winner = { side: FP, how: 'military' };
  return st.winner;
}

// Fuego y sombra (Balrog, LoME p.24): Comunidad revelada/declarada que se mueve por, desde, hacia o permanece en la región del Balrog → roba una loseta y aplica sus efectos (ignorando Revelar); si es Ojo, elimina al Balrog y al Guía (sin efecto si el Guía es Gollum)
export function fireShadow(st) { const L = st.lome, f = st.fellowship; if (!L?.on || !L.inPlay.balrog || f.hidden || (L.pos?.balrog || 'Moria') !== f.region) return null;
  const t = drawTile(st); if (t.smeagol) return { skipped: true };
  if (t.v === 'eye') { if (f.guide === 'Gollum' || !f.members.length) return { eye: true, noEffect: true };
    L.inPlay.balrog = false; (L.eliminated = L.eliminated || {}).balrog = true; const g = f.guide; f.members = f.members.filter((m) => m !== g); if (st.comp?.[g]) delete st.comp[g]; f.guide = bestGuideCandidates(st)[0]; return { eye: true, balrog: 'eliminado', guide: g }; }
  const t2 = { ...t, reveal: false }; const r = resolveTile(st, t2, 0, {}); return { eye: false, res: r }; }
