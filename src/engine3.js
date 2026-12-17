// Parte 3: batalla de campo y asedio
import { REG, NATIONS, side, roll, FP, SH, altOn, ALT_ID, DICE_FACES_FP } from './engine1.js';
import CH from './characters.js';
import * as RV from './rivendell.js';
import { chooseCombatCard, applyCardFx, combatName, combatNames } from './combatcards.js';
import * as WC from './wome_ctb.js';
import * as PL from './policy.js';
import * as WM from './wome.js';
import * as SG from './sieges.js';
import * as KM from './kome.js';
import * as GL from './gollum.js';
import CT from './cardtext.js';
import { cardKey } from './cards.js';
import { other, unitsAt, leadersAt, sideUnits, moveForces, captureIfEnemy, enforceStacking, politicalAdvance, threatsOff, settlementOwner, isStronghold, isCity } from './engine2.js';

const units = (st, r) => Object.values(st.units[r] || {}).reduce((a, u) => a + u.r + u.e, 0);
export function sideForce(st, r, s) { // fuerza combatiente de un bando en la región
  let reg = 0, elite = 0, lead = 0, strBonus = 0; const nations = [], eliteN = {};
  for (const [n, x] of Object.entries(st.units[r] || {})) if (side(n) === s && x.r + x.e > 0) { reg += x.r; elite += x.e; nations.push(n); eliteN[n] = x.e; }
  for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === s) lead += c;
  if (s === SH) lead += st.nazgul[r] || 0;
  if (s === FP && units(st, r) > 0) for (const [nm, c] of Object.entries(st.comp || {})) if (c.region === r && !c.hf) lead += (nm === 'Théoden' && st.battle?.r === r && st.battle.rounds === 1 ? 3 : CH.companions[nm]?.lead || 0);
  if (s === SH && st.minions?.saruman) lead += (st.units[r]?.I?.e || 0); // Servidores de la Mano Blanca: cada Élite de Isengard es también Líder
  if (s === FP && (reg + elite) > 0) for (const nm of ['Gandalf el Gris', 'Trancos', 'Aragorn', 'Boromir', 'Gimli', 'Legolas']) if (st.comp?.[nm]?.region === r && !st.comp[nm].hf) strBonus++; // Capitán del Oeste: +1 a la fuerza de combate (máx. 5 dados)
  if (s === FP && (reg + elite) > 0) strBonus += RV.champion(st, r);
  const L = st.lome;
  if (L?.on && (reg + elite) > 0) { const pos = L.pos || {};
    if (s === FP) { if (L.inPlay.elrond && r === 'Rivendel') { lead += 2 + ((st.units[r]?.E?.e) || 0); }   // Elrond: Liderazgo 2 + la Casa de Elrond (cada Élite élfica es también Líder)
      if (L.inPlay.galadriel && r === 'Lórien') lead += 2; }
    else { if (L.inPlay.balrog && pos.balrog === r) { lead += 3; strBonus = 2; }                             // Balrog: Liderazgo 3; Llama de Udûn: +2 a la fuerza (máx. 5 dados)
      if (L.inPlay.gothmog && pos.gothmog === r) lead += 1; } }
  return { reg, elite, units: reg + elite, lead, nations, strBonus, eliteN };
}

function distTo(a, b) { const d = { [a]: 0 }; const q = [a]; while (q.length) { const x = q.shift(); if (x === b) return d[x]; if (d[x] >= 3) continue; for (const y of REG[x].adj) if (d[y] === undefined) { d[y] = d[x] + 1; q.push(y); } } return 9; }
export function minionLeadHere(st, r) { let l = 0, n = 0; const ML = { rey: 2, saruman: 1, boca: 3, jefe: 1, bocaN: 2, serp: 2, mirk: 1, ugl: 1 }; for (const [k, v] of Object.entries(st.minions || {})) if (v === r) { l += ML[k] || 1; n++; }
  const L = st.lome; if (L?.on) { if (L.inPlay.balrog && L.pos?.balrog === r) { l += 3; n++; } if (L.inPlay.gothmog && L.pos?.gothmog === r) { l += 1; n++; } } return { lead: l, n }; }
const ML_ = { rey: 2, saruman: 1, boca: 3, jefe: 1, bocaN: 2, serp: 2, mirk: 1, ugl: 1 }, MN_NAME = { rey: 'Rey Brujo', saruman: 'Saruman', boca: 'Boca de Sauron', jefe: 'Jefe', bocaN: 'Boca de Sauron', serp: 'La Serpiente Negra', mirk: 'La Sombra de Mirkwood', ugl: 'Uglúk' };
export function targetOpts(st, r, name) {
  const o = [];
  if (name === 'Re-embodied by Mandos') return (st.fallen || []).map((n) => ({ id: n, label: `${n} (Nivel ${CH.companions[n]?.level || 0})`, lead: CH.companions[n]?.lead || 0 }));
  if (name === 'El estandarte del rey') { const KR = KM.inRegion(st, r); for (const n of Object.keys(st.comp || {})) if (st.comp[n].region === r && (/^(Aragorn|Trancos)/.test(n) || KR.awake.includes(n))) { const l = KR.awake.includes(n) ? KM.sovLead(st, n, r) : (CH.companions[n]?.lead || 0); o.push({ id: n, label: `${n} (Liderazgo ${l})`, lead: l }); } return o; }
  if (name === 'Palabras de poder' || name === 'Ataque poderoso') { for (const [n, c] of Object.entries(st.comp || {})) if (c.region === r && (name === 'Palabras de poder' || (CH.companions[n]?.lead || 0) > 0)) o.push({ id: n, label: `${n} (Liderazgo ${CH.companions[n]?.lead || 0})`, lead: CH.companions[n]?.lead || 0 }); }
  else { for (const [k, v] of Object.entries(st.minions || {})) if (v === r) o.push({ id: k, label: `${MN_NAME[k] || k} (Liderazgo ${ML_[k] || 1})`, lead: ML_[k] || 1 });
    if (name === 'Servidor de la Sombra') { const L = st.lome; if (L?.on) { if (L.inPlay.balrog && L.pos?.balrog === r) o.push({ id: 'balrog', label: 'El Balrog (Liderazgo 3)', lead: 3 }); if (L.inPlay.gothmog && L.pos?.gothmog === r) o.push({ id: 'gothmog', label: 'Gothmog (Liderazgo 1)', lead: 1 }); } } }
  return o; }
export function sideLeadersOnly(st, r, s) { let n = 0; for (const [k, c] of Object.entries(st.leaders[r] || {})) if (side(k) === s) n += c; return n; }
// Una ronda de combate. opts: {hitAtt (5|6), hitDef(5), modAtt, modDef, maxDefDice, maxAttDice}
export function combatRound(st, r, attSide, opts = {}) {
  const defSide = other(attSide);
  const A = sideForce(st, r, attSide), D = sideForce(st, r, defSide);
  { // Jinete Blanco: Gandalf el Blanco renuncia a su Liderazgo para anular el de los Nazgûl (incl. Rey Brujo)
    const gw = st.comp?.['Gandalf el Blanco']?.region === r; const nzl = (st.nazgul?.[r] || 0) + ((st.minions?.rey && (st.minions.rey === r || (st.leaders[r]?.S || 0) >= 2)) ? 2 : 0);
    if (gw && nzl > 0) { const [F, S] = attSide === FP ? [A, D] : [D, A]; if (nzl >= 1 + 0) { F.lead = Math.max(0, F.lead - (CH.companions['Gandalf el Blanco']?.lead || 1)); S.lead = Math.max(0, S.lead - nzl); } } }
  if (st.lords && opts.round === 1 && st.comp?.['Gandalf el Blanco']?.region === r) { const Fp = attSide === FP ? A : D; Fp.units += 1; } // Luz de los Istari (Lords)
  if (st.lords) { const Fp = attSide === FP ? A : D; const ace = ['Aragorn', 'Gimli', 'Boromir', 'Legolas', 'Aragorn, Capitán de los Dúnedain', 'Gimli, Guerrero Enano', 'Boromir, Capitán de la Torre Blanca', 'Legolas, Príncipe del Reino del Bosque'].filter((n) => st.comp?.[n]?.region === r).length; Fp.units += ace; } // As del combate / Tiro magistral (Lords)
  if (opts.round === 1 && st.table?.SH?.length) { const Sf = attSide === SH ? A : D; for (const [t, n] of [['Mûmakil Herd', 'H'], ['Olog-Hai', 'S'], ["Wargs' Ambush", 'I']]) if (altOn(st, SH, t) && (st.units[r]?.[n]?.e || 0) >= 3) Sf.units += 1; } // persistentes alt.: +1 calavera en la 1ª ronda
  if (opts.strA) A.units += opts.strA; if (opts.strD) D.units += opts.strD;
  const out = { attHits: 0, defHits: 0, rolls: {} };
  const one = (F, need, mod, maxDice, selfOnes, ex = {}) => { const auto = ex.auto || 0;
    const n = Math.min(5, F.units + (F.strBonus || 0), maxDice ?? 5); const dice = []; let hits = 0, self = 0;
    for (let i = 0; i < n; i++) { const d = roll(st); dice.push(d); }
    const ok = (d) => d === 6 || (d !== 1 && d + (mod || 0) + (ex.rollMod || 0) >= need);
    if (selfOnes) self = dice.filter((d) => d === 1).length; // Confusión: cada 1 es impacto contra el propio ejército y no se repite
    let fails = dice.map((d, i) => (ok(d) || (selfOnes && d === 1) ? -1 : i)).filter((i) => i >= 0);
    hits = dice.filter(ok).length;
    const conv = Math.min(auto, fails.length); hits += conv; const convIdx = fails.slice(0, conv); fails = fails.slice(conv);
    const rr = Math.min(5, (ex.noLead ? 0 : Math.max(0, F.lead - auto - (ex.leadLoss || 0))) + (ex.towers || 0), fails.length); const ok0 = ok; const okr = (d) => d === 6 || (d !== 1 && d + (mod || 0) + (ex.leadMod || 0) >= need);
    const redo = []; let redoHits = conv; const rerolled = [...convIdx, ...fails.slice(0, rr)];
    if (ex.terror) { const succ = dice.filter(ok).length - 0; const again = []; let nh = 0; for (let i = 0; i < succ; i++) { const d = roll(st); again.push(d); if (ok(d)) nh++; } hits = conv + nh; redo.push(...again); redoHits = conv + nh; }
    for (let i = 0; i < rr; i++) { const d = roll(st); redo.push(d); if (okr(d)) { hits++; redoHits++; } }
    return { hits, dice, redo, self, redoHits, rerolled, ok: !ex.terror };
  };
  const ra = one(A, opts.hitAtt ?? 5, opts.modAtt, opts.maxAttDice, opts.onesSelf === 'A', { auto: opts.leadAutoA || 0, leadMod: opts.leadModA, rollMod: opts.rollModA, leadLoss: opts.leadLossA, noLead: opts.noLeadA, terror: opts.terrA, towers: opts.towersA || 0 });
  const rd = one(D, opts.hitDef ?? 5, opts.modDef, opts.maxDefDice, opts.onesSelf === 'D', { auto: opts.leadAutoD || 0, leadMod: opts.leadModD, rollMod: opts.rollModD, leadLoss: opts.leadLossD, noLead: opts.noLeadD, terror: opts.terrD });
  if (opts.dsp) { const q = opts.dspSlot === 'A' ? ra : rd; // Catapulta: fichas de Desesperación convierten «1» finales en «6» (tras repeticiones de Líder, antes de otros efectos)
    if (q.ok) { const idx = []; q.dice.forEach((d, i) => { if (d === 1 && !q.rerolled.includes(i) && !(opts.onesSelf === opts.dspSlot)) idx.push(['d', i]); }); q.redo.forEach((d, i) => { if (d === 1) idx.push(['r', i]); });
      const k = Math.min(opts.dsp(idx.length), idx.length); q.despair = k;
      // un «1» no repetido de la tirada original que ya contaba como fallo; los dados auto-convertidos por carta no son «1» finales: se excluyen
      for (let j = 0; j < k; j++) { const [t, i] = idx[j]; if (t === 'd') { q.dice[i] = 6; q.hits++; } else { q.redo[i] = 6; q.hits++; q.redoHits++; } } } }
  if (opts.noQuarter === 'A' && ra.hits >= 1) ra.hits++; if (opts.noQuarter === 'D' && rd.hits >= 1) rd.hits++;
  rd.hits += ra.self; ra.hits += rd.self;
  ra.hits += opts.autoA || 0; rd.hits += opts.autoD || 0;
  if (opts.great) { const ua = Math.max(0, A.units - rd.hits), ud = Math.max(0, D.units - ra.hits); if (opts.great === 'A' && ua > 0 && ua >= 2 * ud) ra.hits++; if (opts.great === 'D' && ud > 0 && ud >= 2 * ua) rd.hits++; } // Gran hueste: tras retirar bajas, al menos el doble
  if (opts.cancel === 'A' && rd.hits >= 2) rd.hits--; if (opts.cancel === 'D' && ra.hits >= 2) ra.hits--;
  ra.need = opts.hitAtt ?? 5; rd.need = opts.hitDef ?? 5; ra.mod = opts.modAtt || 0; rd.mod = opts.modDef || 0;
  out.attHits = ra.hits; out.defHits = rd.hits; out.rolls = { att: ra, def: rd };
  return out;
}

// Aplicar impactos: retira primero bajas del bando; devuelve bajas
export function applyHits(st, r, s, hits, prefer = null) {
  const lost = { r: 0, e: 0, degraded: 0 };
  while (hits > 0) {
    const nat = Object.keys(st.units[r] || {}).filter((n) => side(n) === s);
    // elegir nación: la de prefer o la que tenga más regulares
    let n = nat.find((x) => x === prefer) || nat[0];
    if (!n) break; const u = st.units[r][n];
    if (u.r > 0) { u.r--; lost.r++; st.reserves[n].r++; hits--; }
    else if (u.e > 0) {
      if (hits >= 2) { u.e--; lost.e++; hits -= 2; if (s === SH) st.reserves[n].e++; else st.out = (st.out || 0) + 1; }
      else { // degradar a regular (si hay regular de refuerzo)
        u.e--; hits--; lost.degraded++;
        if (st.reserves[n].r > 0) { st.reserves[n].r--; u.r++; } // regular de sustitución
        if (s === SH) st.reserves[n].e++; // la élite vuelve a refuerzos
        if (u.r + u.e === 0) delete st.units[r][n];
      }
    }
    if (u.r + u.e === 0) delete st.units[r][n];
  }
  // si no quedan unidades de ejército de este bando, líderes y nazgûl se retiran
  if (sideUnits(st, r, s) === 0) {
    const l = st.leaders[r] || {};
    for (const [n, c] of Object.entries(l)) if (side(n) === s) { if (s === SH) st.reserves[n].l += c; delete l[n]; }
    if (s === SH && st.nazgul[r]) { st.reserves.S.z += st.nazgul[r]; delete st.nazgul[r]; }
  }
  for (const n of Object.keys(st.units[r] || {})) if (st.units[r][n].r + st.units[r][n].e === 0) delete st.units[r][n];
  return lost;
}

// Política automática (primera versión): decisiones del jugador se añadirán como estados pendientes
// (prior heurístico = sólo arranque en frío; la decisión sale de la política aprendida, policy.js)
const bin = (st, sd, key, ctx, labels, h) => PL.choose(st, sd, key, ctx, labels, h ? [0, 1.2] : [1.2, 0]) === 1;
const c0name = (B, slot) => B.picks[slot === 'A' ? 'cardA' : 'cardD']?.name || '';
const pol = {
  defRetreat: (st, r, rounds, A, D, sd) => bin(st, sd, 'retreat', PL.bucket(D.units + 0.5 * D.lead, A.units + 0.5 * A.lead) + 'r' + Math.min(rounds, 3), ['stay', 'go'], D.units + 0.5 * D.lead <= (st.bpar?.[sd]?.ret ?? 1) * (A.units + 0.5 * A.lead)),
  attCease: (st, r, rounds, A, D, sd) => bin(st, sd, 'cease', PL.bucket(A.units + 0.5 * A.lead, D.units + 0.5 * D.lead) + 'r' + Math.min(rounds, 3), ['go on', 'stop'], A.units + 0.5 * A.lead < (st.bpar?.[sd]?.cease ?? 0.5) * (D.units + 0.5 * D.lead)),
  fieldRetreat: (st, sd, D2, A2) => bin(st, sd, 'fretreat', PL.bucket(D2.units + 0.5 * D2.lead, A2.units + 0.5 * A2.lead), ['stay', 'go'], (D2.units + 0.5 * D2.lead) < 0.6 * (A2.units + 0.5 * A2.lead)),
  count: (st, sd, key, max, h, ctx = '') => { const labs = []; for (let i = 0; i <= max; i++) labs.push(String(i)); return +labs[PL.choose(st, sd, key, ctx, labs, labs.map((_, i) => -0.4 * Math.abs(i - h)))]; },
};
export function cleanupSieges(st) { cleanupSieges0(st); SG.sweep(st); }
function cleanupSieges0(st) {
  for (const r of Object.keys(st.besieged || {})) {
    const b = st.besieged[r]; if (!b) continue;
    if (sideUnits(st, r, b.def) === 0 || sideUnits(st, r, other(b.def)) === 0) { const wasDef0 = sideUnits(st, r, b.def) === 0; delete st.besieged[r]; if (wasDef0) captureIfEnemy(st, r, other(b.def)); } // los defensores del Baluarte mueren y el sitiador conserva ≥1 unidad: captura
  }
}
const cardsDraw = (st) => { const c = st.cards.SH; if (c.strat.length) c.hand.push({ d: 'strat', i: c.strat.pop() }); };
function trimGarrison(st, r, s) { // máx 5 unidades de ejército dentro del Baluarte
  let tot = sideUnits(st, r, s);
  for (const n of Object.keys(st.units[r] || {})) { if (side(n) !== s) continue; const u = st.units[r][n];
    const lim = (s === FP && st.supDef === r && altOn(st, FP, 'Supervised Defenses')) ? 6 : 5; while (tot > lim && u.r > 0) { u.r--; st.reserves[n].r++; tot--; } while (tot > lim && u.e > 0) { u.e--; st.reserves[n].e++; tot--; } }
}

// ---- Batalla como máquina de estados (pausa para decisiones de humanos) ----
const isHuman = (st, sd) => (st.humans || []).includes(sd);
function mkctx(st, r, me, slot, A, D) { const KR = KM.inRegion(st, r), nz2 = (st.nazgul[r] || 0) + (st.minions?.rey === r ? 2 : 0) + (st.minions?.jefe === r ? 1 : 0); const mine = slot === 'A' ? A : D, opp = slot === 'A' ? D : A; return { nonHobbitComp: Object.entries(st.comp || {}).filter(([n, c]) => c.region === r && !['Merry', 'Pippin', 'Frodo', 'Sam'].includes(n)).length + (st.fellowship.region === r && !st.fellowship.hidden ? st.fellowship.members.filter((m) => !['Merry', 'Pippin', 'Frodo', 'Sam'].includes(m)).length : 0), hobbitAny: Object.entries(st.comp || {}).some(([n, c]) => c.region === r && ['Merry', 'Pippin'].includes(n)) || (st.fellowship.region === r && !st.fellowship.hidden && st.fellowship.members.some((m) => ['Merry', 'Pippin', 'Frodo', 'Sam'].includes(m))), witchKing: st.minions?.rey === r, nazCount: (st.nazgul[r] || 0) + (st.minions?.rey === r ? 1 : 0) + (st.minions?.jefe === r ? 1 : 0), siegeAtt: !!st.battle?.siege && slot === 'A', sovAwake: KR.awake, sovNonCorrupt: KR.awake.length + KR.idle.length, sovAll: KR.awake.length + KR.idle.length + KR.corrupt.length, sovCorrupt: KR.corrupt.length, sovAwakeLead: Math.max(0, ...KR.awake.map((n) => KM.sovLead(st, n, r))), nazLead2: nz2, bannerOpts: (Object.keys(st.comp || {}).filter((n) => st.comp[n].region === r && (/^(Aragorn|Trancos)/.test(n) || KR.awake.includes(n)))).length, r, mine, opp, mySlot: slot, myRoleDef: slot === 'D', defIsOpp: slot === 'A', stronghold: isStronghold(r), fellowshipHere: st.fellowship.region === r, companionsHere: Object.values(st.comp || {}).filter((c) => c.region === r).length + (st.toi?.eowyn && r === 'Edoras' ? 1 : 0), /* Éowyn: Compañera de nivel 1 solo para cartas de Combate */ compNames: Object.entries(st.comp || {}).filter(([, c]) => c.region === r).map(([n]) => n), compLead: Object.entries(st.comp || {}).filter(([, c]) => c.region === r).reduce((a, [n]) => a + (CH.companions[n]?.lead || 0), 0), leadersHere: sideLeadersOnly(st, r, me), nazLead: st.nazgul[r] || 0, hobbit: Object.entries(st.comp || {}).some(([n, c]) => c.region === r && ['Merry', 'Pippin'].includes(n)) || (st.fellowship.region === r && st.fellowship.members.some((m) => ['Merry', 'Pippin'].includes(m))), oppMinion: Object.values(st.minions || {}).includes(r), canScout: !!retreatDest(st, r, me, mine) && !st.besieged[r], enemyNaz: 0, enemyLead: (slot === 'A' ? D : A).lead, oppCompMax: Math.max(0, ...Object.entries(st.comp || {}).filter(([, c]) => c.region === r && me === SH).map(([n]) => CH.companions[n]?.lead || 0)), minionN: minionLeadHere(st, r).n, minionLead: minionLeadHere(st, r).lead, durinOk: (st.lome?.on && st.lome.inPlay.balrog && st.lome.pos?.balrog === r) || (me === SH && ((slot === 'A' ? D : A) && distTo(r, 'Moria') <= 2)), nationFP: REG[r].nation && NATIONS[REG[r].nation] && side(REG[r].nation) === FP, st, side: me, field: !st.battle?.siege, sally: !!st.battle?.sally, siege: !!st.battle?.siege }; }
// ---- Hazaña heroica (Sieges of Middle-earth) ----
export function hfCand(st, r) { const o = [];
  for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === FP) for (let i = 0; i < c; i++) o.push({ id: 'L:' + n + ':' + i, label: `Líder (${NATIONS[n]?.[0] || n})`, lead: 1 });
  for (const [nm, c] of Object.entries(st.comp || {})) if (c.region === r && !c.hf && (CH.companions[nm]?.lead || 0) > 0) o.push({ id: 'C:' + nm, label: nm + ` (Liderazgo ${CH.companions[nm].lead})`, lead: CH.companions[nm].lead, ch: true });
  return o; }
const hfLead = (B) => B.hf ? Math.min(3, (B.hf.leaders ? Object.values(B.hf.leaders).reduce((a, b) => a + b, 0) : 0) + B.hf.comp.reduce((a, nm) => a + (CH.companions[nm]?.lead || 0), 0)) : 0;
const hfCanPlay = (st, r) => { const B = st.battle; return SG.on(st) && (B.siege || B.sally) && !B.hf && !(B.noHF1 && B.rounds === 1) && !(st.lome?.on && st.lome.corruptedSovereign) && !(st.kome?.on && Object.values(st.kome.sov).some((v) => v.st === 'corrupt' && v.region === r)) && hfCand(st, r).length > 0 && st.besieged?.[r]?.def === FP; };
function hfRestore(st, B) { if (!B.hf) return; const r = B.r, alive = sideUnits(st, r, FP) > 0;
  for (const nm of B.hf.comp) { if (st.comp?.[nm]) { if (alive) st.comp[nm].hf = false; else RV.kill(st, nm, r); } }
  if (alive) for (const [n, c] of Object.entries(B.hf.leaders)) { st.leaders[r] = st.leaders[r] || {}; st.leaders[r][n] = (st.leaders[r][n] || 0) + c; }
  B.hf = null; }
export function playableCombat(st, sd, slot) {
  const r = st.battle.r; const A = sideForce(st, r, st.battle.att), D = sideForce(st, r, st.battle.def);
  if (sd === FP && (r === 'Minas Tirith' || (st.kome?.on && r === st.kome.sov.Denethor.region)) && (st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 8)) return [];
  if (sd === FP && st.battle.noPLCard1 && st.battle.rounds === 1 && !Object.values(st.comp || {}).some((c) => c.region === r) && !(st.fellowship.members.length && st.fellowship.region === r && !st.fellowship.hidden)) return []; // Los Combatientes Uruk-hai: ronda 1 sin carta de combate PL salvo que un Compañero participe
  if (sd === FP && st.toi?.on && st.battle.rounds === 1 && (st.toi.grima?.on && st.toi.grima.loc === 'Orthanc' && !!st.minions?.saruman && REG[r]?.nation === 'R') && !Object.values(st.comp || {}).some((c) => c.region === r) && !(st.fellowship.members.length && st.fellowship.region === r && !st.fellowship.hidden)) return []; // Gríma: Hechizos de Saruman
  const ctx = mkctx(st, r, sd, slot, A, D); const out = [];
  if (sd === FP && hfCanPlay(st, r)) out.push({ card: { d: 'hf', i: 0 }, name: 'Hazaña heroica' });
  for (const h of st.cards[sd].hand) for (const nm of combatNames(sd, h)) { const e = COMBAT_REQ(nm); if (e && e.req(ctx)) out.push({ card: h, name: nm }); }
  const pk = st.battle.picks || {}, ep = (slot === 'A' ? pk.cardD : pk.cardA)?.name, mp = (slot === 'A' ? pk.cardA : pk.cardD)?.name;
  if (slot === 'D' && pk.cardA?.name === 'Retreat') return [];
  if (ep === 'Trapped!' && sd === FP) return out.filter((o) => o.name !== 'Retreat');
  return out;
}
import { COMBAT } from './combatcards.js';
const COMBAT_REQ = (nm) => COMBAT[nm];

export function battleStart(st, r, att, actor, extra = {}) {
  st.battle = { r, att, def: other(att), rounds: 0, step: 'init', wait: null, picks: {}, log: [], actor, hold: null, ...extra };
  if (st.officerBattle && att === SH) { st.battle.officer = true; st.battle.offPlayed = []; } st.officerBattle = false;
  { const wk = st.minions?.rey; // Rey Brujo — «Ningún hombre vivo me estorbará»: descarta un Evento para eliminar a un Líder PL de la batalla
    if (wk && (wk === r || (st.leaders[r]?.S || 0) >= 2) && st.cards.SH.hand.length >= 3) {
      const fl = Object.keys(st.leaders[r] || {}).find((n) => side(n) === FP && st.leaders[r][n] > 0);
      if (fl) { st.cards.SH.discard.push(st.cards.SH.hand.pop()); st.leaders[r][fl]--; if (!st.leaders[r][fl]) delete st.leaders[r][fl]; } } }
  const D0 = sideForce(st, r, other(att)); if (st.toi?.on) st.toi.rohanOk = ['Edoras', 'Abismo de Helm'].includes(r); for (const n of D0.nations) { politicalAdvance(st, n, 1, true); if (side(n) === FP) threatsOff(st); } if (st.toi?.on) st.toi.rohanOk = false;
  battleRun(st);
}
// KoME: habilidades de combate especiales. Antes de revelar cartas: Ira Roja, Señor de los Murciélagos, Yo Mando. Tras revelarlas: Heredero de Bard, Sombras en el Norte.
function komeAbilities(st, B) { const K = st.kome, r = B.r, out = []; const slotOf = (sd) => (sd === B.att ? 'A' : 'D'), key = (sl) => (sl === 'A' ? 'cardA' : 'cardD'), card = (sd) => B.picks[key(slotOf(sd))];
  const has = (sd) => card(sd) && card(sd).card?.d !== 'hf'; const inB = (n) => (st.units[r]?.[n]?.r || 0) + (st.units[r]?.[n]?.e || 0) > 0;
  const mk = (id, side, label, ok) => { if (ok && !B.kOnce[id + ':' + B.rounds] && (!/^(heir|north)$/.test(id) || !B.kOnce[id])) out.push({ id: id + (/^(heir|north)$/.test(id) ? '' : ':' + B.rounds), base: id, side, slot: slotOf(side), label }); };
  if (st.minions?.serp === r) mk('wrath', SH, 'Ira Roja (Serpiente Negra): renunciar al efecto de tu carta, 1 impacto a tus unidades y +1 a todos tus dados de tirada (+2 con «Asalto implacable»)', has(SH));
  if (st.minions?.mirk === r) mk('bats', SH, 'Señor de los Murciélagos (Sombra de Mirkwood): renunciar a tu carta y a su Liderazgo para +1 a los dados de tu repetición de Líder', has(SH));
  if (st.minions?.ugl === r) mk('command', SH, 'Yo Mando (Uglúk): renunciar a tu carta para +1 a todos los dados de tirada y repetición de ambos Ejércitos', has(SH));
  if (st.comp?.Brand?.region === r && inB('N') && !B.kOnce.heir) mk('heir', FP, 'Heredero de Bard (Brand): renunciar a los efectos de tu carta para cancelar los de la carta de la Sombra', has(FP) && !!card(SH));
  if (K.sov.Brand.st === 'corrupt' && inB('N') && !B.kOnce.north) mk('north', SH, 'Sombras en el Norte (Brand corrupto): renunciar a los efectos de tu carta para cancelar los de la carta de los PL', has(SH) && !!card(FP));
  return out.sort((a, b) => (/^(heir|north)/.test(a.id) ? 1 : 0) - (/^(heir|north)/.test(b.id) ? 1 : 0)); }
function komeApply(st, B, ab) { if (!ab) return; const sl = ab.slot, op = sl === 'A' ? 'D' : 'A', cname = (B.picks[sl === 'A' ? 'cardA' : 'cardD'] || {}).name; B.kx[sl] = true;
  if (ab.base === 'wrath') { applyHits(st, B.r, ab.side, 1); B.kroll[sl] += cname === 'Asalto implacable' ? 2 : 1; B.kOnce[ab.id] = 1; }
  else if (ab.base === 'bats') { B.klead[sl] += 1; B.kloss[sl] += 1; if (cname === 'Nube de murciélagos') B.kx[op] = true; B.kOnce[ab.id] = 1; }
  else if (ab.base === 'command') { B.kmod[sl] += 1; if (cname !== 'Batalla desesperada') B.kmod[op] += 1; B.kOnce[ab.id] = 1; }
  else { B.kx[op] = true; B.kOnce[ab.base] = 1; }
  B.log.push({ round: B.rounds, extra: [{ side: ab.side, kome: ab.base }] }); }
export function battleRun(st) {
  const B = st.battle; const r = B.r, att = B.att, def = B.def;
  while (st.battle) {
    if (B.wait) return;
    if (B.step === 'init' && !B.mgDone) {
      const mg = st.wome?.on && altOn(st, FP, 'Majesty and Glory') && Object.values(st.comp || {}).some((c) => c.region === r) && sideForce(st, r, FP).units > 0;
      if (mg) { if (isHuman(st, FP) && B.picks.mg === undefined) { B.wait = { side: FP, kind: 'majesty' }; return; }
        const go = B.picks.mg !== undefined ? B.picks.mg : sideForce(st, r, SH).units >= sideForce(st, r, FP).units;
        if (go) { const t = st.table.FP.find((x) => x.i === ALT_ID['Majesty and Glory']); st.table.FP = st.table.FP.filter((x) => x !== t); st.cards.FP.discard.push(t); B.noCards = { [SH]: true }; B.noFaction = { [SH]: true }; B.log.push({ round: 0, majesty: true }); } }
      B.mgDone = true; }
    if (B.step === 'init') { B.holds = !B.siege && !B.sally && !!(REG[r].settlement && (settlementOwner(st, r) === def || (REG[r].settlement === 'fort' && !REG[r].nation))); B.step = 'pre'; B.rounds++; }
    if (B.step === 'pre') {
      const A = sideForce(st, r, att), D = sideForce(st, r, def);
      if (B.holds && isStronghold(r) && !st.besieged[r] && D.units > 0) {
        if (isHuman(st, def) && B.picks.retreat === undefined) { B.wait = { side: def, kind: 'retreat' }; return; }
        const go = B.picks.retreat !== undefined ? B.picks.retreat : pol.defRetreat(st, r, B.rounds, A, D, def);
        B.picks.retreat = undefined;
        if (go) { st.besieged[r] = { def }; trimGarrison(st, r, def); B.log.push({ ended: 'siege' }); return battleEnd(st); }
      }
      B.kx = {}; B.kdone = {}; B.kmod = { A: 0, D: 0 }; B.kroll = { A: 0, D: 0 }; B.klead = { A: 0, D: 0 }; B.kloss = { A: 0, D: 0 }; B.step = 'cards'; B.picks.cardA = undefined; B.picks.cardD = undefined; B.trapRound = false; if (B.officer) st.dice.SH.push({ f: 'card', used: false, tmp: true });
    }
    if (B.step === 'cards') {
      for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) {
        if (B.picks[key] !== undefined || !st.cards) continue;
        const opts = B.noCards?.[sd] ? [] : playableCombat(st, sd, slot);
        if (!opts.length) { B.picks[key] = null; continue; }
        if (isHuman(st, sd)) { B.wait = { side: sd, kind: 'card', slot, options: opts }; return; }
        const A = sideForce(st, r, att), D = sideForce(st, r, def); const ch = (sd === FP && (r === 'Minas Tirith' || (st.kome?.on && r === st.kome.sov.Denethor.region)) && (st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 8)) ? null : chooseCombatCard(st, sd, mkctx(st, r, sd, slot, A, D)); B.picks[key] = ch ? { card: ch, name: ch.nm || combatName(sd, ch) } : null;
        if (sd === FP && opts.some((o) => o.name === 'Hazaña heroica') && PL.choose(st, sd, 'hf', B.picks[key] ? 'card' : 'none', ['no', 'si'], B.picks[key] ? [0.4, 0.2] : [0.1, 0.9]) === 1) B.picks[key] = { card: { d: 'hf', i: 0 }, name: 'Hazaña heroica' };
      }
      for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) { const pk = B.picks[key]; if (!pk || pk.name !== 'Hazaña heroica' || B.hf) continue; B.hs ||= { sel: [], done: false };
        while (!B.hs.done) { const cand = hfCand(st, r).filter((c) => !B.hs.sel.includes(c.id)); if (!cand.length) { B.hs.done = true; break; }
          if (isHuman(st, sd)) { B.wait = { side: sd, kind: 'target', key: 'hfPick', name: 'Hazaña heroica: Líder o Personaje que pones en la carta', options: B.hs.sel.length ? [...cand, { id: 'stop', label: 'Terminar' }] : cand }; return; }
          const tot = B.hs.sel.reduce((a, id) => a + (cand.find((c) => c.id === id)?.lead || 1), 0); const labs = [...cand.map((c) => c.id), ...(B.hs.sel.length ? ['stop'] : [])];
          const c0 = labs[PL.choose(st, sd, 'hfsel', String(B.hs.sel.length), labs, labs.map((id, i) => (id === 'stop' ? (B.hs.sel.length >= 2 ? 0.7 : 0.1) : 0.5 - 0.1 * i)))]; if (c0 === 'stop') B.hs.done = true; else B.hs.sel.push(c0); }
        B.hf = { leaders: {}, comp: [] }; for (const id of B.hs.sel) { if (id[0] === 'L') { const n = id.split(':')[1]; if (st.leaders[r]?.[n] > 0) { st.leaders[r][n]--; if (!st.leaders[r][n]) delete st.leaders[r][n]; B.hf.leaders[n] = (B.hf.leaders[n] || 0) + 1; } } else { const nm = id.slice(2); st.comp[nm].hf = true; B.hf.comp.push(nm); } }
        B.hs = null; B.log.push({ round: B.rounds, extra: [{ side: sd, hfPlaced: B.hf.comp.length + Object.values(B.hf.leaders).reduce((a, b) => a + b, 0) }] }); }
      for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) { const c = B.picks[key]; if (!c || B.picks['n' + slot] !== undefined) continue; if (!['Asalto implacable', 'Embestida', 'La batalla es vana'].includes(c.name)) continue;
        if (isHuman(st, sd)) { const F0 = sideForce(st, r, sd); B.wait = { side: sd, kind: 'selfN', slot, name: c.name, max: c.name === 'La batalla es vana' ? Math.min(5, (st.nazgul[r] || 0) + (st.minions?.rey === r ? 2 : 0) + (st.minions?.jefe === r ? 1 : 0)) : Math.min(c.name === 'Asalto implacable' ? 2 : 4, F0.units) }; return; } }
      for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) { const c = B.picks[key]; if (!c || B.picks['t' + slot] !== undefined) continue; if (!['Hoja del Oesternesse', 'Palabras de poder', 'Servidor de la Sombra', 'Ataque poderoso', 'Re-embodied by Mandos', 'El estandarte del rey'].includes(c.name)) continue;
        const to = targetOpts(st, r, c.name); if (to.length <= 1) { B.picks['t' + slot] = to[0]?.id ?? null; continue; }
        if (isHuman(st, sd)) { B.wait = { side: sd, kind: 'target', slot, name: c.name, options: to }; return; }
        { const mxl = Math.max(...to.map((o) => o.lead || 0)); B.picks['t' + slot] = to[PL.choose(st, sd, 'target', c.name, to.map((o) => String(o.id)), to.map((o) => ((o.lead || 0) === mxl ? 0.8 : 0)))].id; } }
      if ([B.picks.cardA, B.picks.cardD].some((x) => x?.name === 'Slaughter')) for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) { const pk = B.picks[key]; if (!pk || B.picks['sl' + slot] !== undefined) continue;
        let sh = 0; if (COMBAT[pk.name] && !['Strategy Countered', 'Eagles Attack', 'Diversion', 'Slaughter'].includes(pk.name)) { try { const A0 = sideForce(st, r, att), D0 = sideForce(st, r, def); sh = COMBAT[pk.name].fx(mkctx(st, r, sd, slot, A0, D0))?.shield || 0; } catch (e) { sh = 0; } }
        if (!sh) { B.picks['sl' + slot] = 0; continue; }
        if (isHuman(st, sd)) { B.wait = { side: sd, kind: 'selfN', key: 'sl' + slot, slot, name: 'Matanza: escudos de tu carta que conviertes en calaveras', max: sh }; return; }
        B.picks['sl' + slot] = pol.count(st, sd, 'slaughter', sh, sh, pk.name); }
      B.step = 'kome';
    }
    if (B.step === 'kome') { // KoME: habilidades de combate especiales de Soberanos/Dark Chieftains (antes/después de revelar cartas)
      if (st.kome?.on) { B.kdone ||= {}; B.kOnce ||= {}; B.kx ||= {}; B.kmod ||= { A: 0, D: 0 }; B.kroll ||= { A: 0, D: 0 }; B.klead ||= { A: 0, D: 0 }; B.kloss ||= { A: 0, D: 0 };
        for (const ab of komeAbilities(st, B)) { if (B.kdone[ab.id] !== undefined) continue;
          if (isHuman(st, ab.side)) { B.wait = { side: ab.side, kind: 'kome', id: ab.id, name: ab.label }; return; }
          B.kdone[ab.id] = PL.choose(st, ab.side, 'kome', ab.id, ['no', 'si'], [0.6, 0.4]) === 1; if (B.kdone[ab.id]) komeApply(st, B, ab); } }
      B.step = 'ctb'; B.ctbNow = { [att]: [], [def]: [] }; B.bu = {};
    }
    if (B.step === 'ctb') {
      B.ctbUsed ||= { [att]: [], [def]: [] };
      for (const [sd, slot, key] of [[att, 'A', 'ctbA'], [def, 'D', 'ctbD']]) {
        if (B.picks[key] !== undefined) continue;
        const av = WC.ctbAvail(st, sd, r, B);
        if (!av.length) { B.picks[key] = null; continue; }
        if (isHuman(st, sd)) { B.wait = { side: sd, kind: 'ctb', slot, options: av }; return; }
        const A = sideForce(st, r, att), D = sideForce(st, r, def); const mine = slot === 'A' ? A : D, opp = slot === 'A' ? D : A;
        { const ok = av.filter((t) => !['The Terror of the Dead', 'The Forest Is Rising'].includes(t) || mine.units < opp.units), labs = [...ok, 'none'], c0 = PL.choose(st, sd, 'ctb', PL.bucket(mine.units, opp.units), labs, labs.map((_, i) => (i === 0 ? 0.8 : 0))); B.picks[key] = labs[c0] === 'none' ? null : labs[c0]; }
      }
      for (const [sd, key] of [[att, 'ctbA'], [def, 'ctbD']]) if (B.picks[key]) { B.ctbUsed[sd].push(B.picks[key]); B.ctbNow[sd].push(B.picks[key]); }
      B.step = 'bu';
    }
    if (B.step === 'bu') {
      B.bu ||= {};
      for (const sd of [att, def]) { if (!(B.ctbNow?.[sd] || []).includes('Borne up on the Wind')) continue; const S = (B.bu[sd] ||= { sel: [], done: false });
        while (!S.done) { const cand = WC.buCands(st, r, S.sel); if (S.sel.length >= 2 || !cand.length) { S.done = true; break; }
          if (isHuman(st, sd)) { B.wait = { side: sd, kind: 'target', key: 'buPick', name: 'Alzados por el viento: unidad a transportar', options: [...cand, { id: 'stop', label: 'No transportar más', lead: 0 }] }; return; }
          { const labs = [...cand.map((o) => String(o.id)), 'stop'], c0 = PL.choose(st, sd, 'bu', S.sel.length, labs, labs.map((_, i) => (i === 0 ? 0.8 : 0))); if (labs[c0] === 'stop') { S.done = true; break; } S.sel.push(cand[c0].id); } } }
      for (const [sd, slot] of [[att, 'A'], [def, 'D']]) { if (!(B.ctbNow?.[sd] || []).includes('Fierce Folk') || B.picks['ff' + sd] !== undefined) continue; const mx = st.wome?.fig?.dunl?.[r] || 0;
        if (isHuman(st, sd) && mx > 0) { B.wait = { side: sd, kind: 'selfN', key: 'ff' + sd, slot, name: 'Gente feroz: Dunlendinos a eliminar como máximo (1 impacto cancelado por cada uno)', max: mx }; return; } B.picks['ff' + sd] = pol.count(st, sd, 'ffcap', mx, mx); }
      B.step = 'roll';
    }
    if (B.step === 'roll') {
      if (B.hf && B.hfDice === undefined) { B.hfDice = []; const nh = hfLead(B); for (let i = 0; i < nh; i++) B.hfDice.push(SG.HF_FACES[roll(st) - 1]); // dados de Hazaña: se tiran junto a los de Combate, sin repetición
        const mo = B.hfDice.filter((f) => f === 'moral').length; if (mo && SG.despair(st, r) > 0) SG.removeDespair(st, r, mo); } // Moral: retira Desesperación antes de que la Sombra la use
      const dspOn = SG.on(st) && (B.siege || B.sally) && SG.despair(st, r) > 0 && (att === SH || def === SH);
      const dspSnap = (dspOn && isHuman(st, SH) && B.picks.dsp === undefined) || (B.hf && isHuman(st, FP)) ? JSON.stringify(st) : null; // reanudación determinista (RNG en el estado)
      const A = sideForce(st, r, att), D = sideForce(st, r, def);
      const opts = { ...(B.penA ? { maxAttDice: Math.max(1, Math.min(5, A.units) - B.penA) } : {}), ...(B.penD ? { maxDefDice: Math.max(1, Math.min(5, D.units) - B.penD) } : {}), hitAtt: B.siege || (B.holds && (isStronghold(r) || isCity(r) || REG[r].settlement === 'fort') && B.rounds === 1) ? 6 : 5 }; if (st.toi?.eowyn && r === 'Edoras' && B.def === FP && ((st.units.Edoras?.R?.r || 0) + (st.units.Edoras?.R?.e || 0)) > 0) { opts.strD = (opts.strD || 0) + 1; if (B.rounds <= 2) opts.hitAtt = 6; } /* Éowyn: Hold of Dunharrow */
      if (st.toi?.on) { const FPA = att === FP; const fr = st.comp?.Faramir?.region === r && ['Ithilien del Norte', 'Ithilien del Sur'].includes(r); /* Rangers de Ithilien: la Sombra tira 1 dado menos (mín. 1) */
        if (fr) { if (att === SH) opts.maxAttDice = Math.max(1, Math.min(opts.maxAttDice ?? 5, A.units, 5) - 1); else opts.maxDefDice = Math.max(1, Math.min(opts.maxDefDice ?? 5, D.units, 5) - 1); }
        if (st.comp?.Treebeard?.region === r && (r === 'Fangorn' || r === 'Orthanc' || REG[r]?.nation === 'R')) { if (FPA) opts.strA = (opts.strA || 0) + 1; else opts.strD = (opts.strD || 0) + 1; } } /* Earthborn: defensor en Fangorn/Orthanc/Rohan → +1 fuerza (máx. 5 dados) */ const used = []; const flags = { A: {}, D: {} }; if (B.siege && att === SH && SG.on(st)) opts.towersA = SG.towers(st, r);
      const SPECIAL = ['ourTime', 'godOld', 'vain', 'hope', 'gspy', 'scout', 'mumakil', 'hauntPost', 'forest', 'cancelEnemyCard', 'lossLead', 'leadMod', 'noLeadEnemy', 'leadLossEnemy', 'leadLossSelf', 'lessDiceEnemy', 'preElite', 'preLead', 'postElite', 'selfPre', 'selfPost', 'heroic', 'deadly', 'leadAuto', 'minionKill', 'orderly', 'durin', 'fear', 'skull', 'shield', 'fury', 'killNazE', 'killLeaderE', 'killRegSelf', 'killCompSelf', 'drawStrat', 'healCorr', 'noCasualties', 'trapped', 'cardRes', 'extraRound', 'discEnemy', 'reembody', 'oath', 'eagle', 'slaughter'];
      const fxs = { A: null, D: null };
      for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) { const pk = B.picks[key]; if (!pk) continue; if (B.kx?.[slot]) { used.push({ side: sd, name: pk.name, forfeited: true }); continue; }
        const cx = mkctx(st, r, sd, slot, A, D), tg = B.picks['t' + slot], to = targetOpts(st, r, pk.name).find((x) => x.id === tg);
        if (to && pk.name === 'Palabras de poder') cx.oppCompMax = to.lead; if (to && pk.name === 'Servidor de la Sombra') cx.minionLead = to.lead; if (to && pk.name === 'Ataque poderoso') cx.compLead = to.lead; if (to && pk.name === 'El estandarte del rey') cx.bannerLead = to.lead; B.tgt = { ...(B.tgt || {}), [slot]: tg };
        if (st.toi?.on && sd === FP && pk.name === 'La furia de los Ents' && st.comp?.Treebeard) st.toi.roused = true; fxs[slot] = pk.card.d === 'hf' ? {} : applyCardFx(st, sd, pk.card, cx, pk.name); if (B.officer && sd === SH) B.offPlayed.push({ d: pk.card.d, i: pk.card.i }); used.push({ side: sd, name: pk.name }); }
      for (const [sd, slot, key] of [[att, 'A', 'cardA'], [def, 'D', 'cardD']]) { if (!B.picks[key] || !fxs[slot]) continue; // persistentes alt. que reaccionan a jugar carta de combate
        if (sd === FP && altOn(st, FP, 'Captains of the Free Peoples') && Object.values(st.comp || {}).some((c) => c.region === r)) { applyHits(st, r, other(sd), 1); }
        if (sd === SH && altOn(st, SH, 'The Power of Minas Morgul') && (st.nazgul[r] || 0) > 0 && !B.mmDrew) { B.mmDrew = true; cardsDraw(st); } }
      const cancelled = {};
      if (fxs.A?.cancelEnemyCard) cancelled.D = true; if (fxs.D?.cancelEnemyCard) cancelled.A = true;
      for (const slot of ['A', 'D']) { if (fxs[slot]?.cancelEnemyCard && !fxs[slot === 'A' ? 'D' : 'A'] && used.find((u) => u.name === 'Nube de murciélagos')) { opts[slot === 'A' ? 'leadModA' : 'leadModD'] = 1; } }
      for (const slot of ['A', 'D']) { const fx = fxs[slot]; if (!fx) continue; if (cancelled[slot] && !fx.cancelEnemyCard) continue; const me = slot === 'A', en = me ? 'D' : 'A';
        for (const [k, v] of Object.entries(fx)) {
          if (k === 'leadMod') opts[me ? 'leadModA' : 'leadModD'] = v;
          else if (k === 'leadLossSelf') opts[me ? 'leadLossA' : 'leadLossD'] = (opts[me ? 'leadLossA' : 'leadLossD'] || 0) + v;
          else if (k === 'leadLossEnemy') opts[me ? 'leadLossD' : 'leadLossA'] = (opts[me ? 'leadLossD' : 'leadLossA'] || 0) + v;
          else if (k === 'noLeadEnemy') { if (v) opts[me ? 'noLeadD' : 'noLeadA'] = true; }
          else if (k === 'lessDiceSelf') { const E = me ? A : D; opts[me ? 'maxAttDice' : 'maxDefDice'] = Math.max(1, Math.min(5, E.units) - v); }
          else if (k === 'lessDiceEnemy') { const E = me ? D : A; opts[me ? 'maxDefDice' : 'maxAttDice'] = Math.max(1, E.units - v); }
          else if (k === 'terrorEnemy') { if (v) opts[me ? 'terrD' : 'terrA'] = true; }
          else if (k === 'narrow') { opts.maxAttDice = Math.min(opts.maxAttDice ?? 5, v); opts.maxDefDice = Math.min(opts.maxDefDice ?? 5, v); }
          else if (k === 'cancelEnemyCard') {}
          else if (SPECIAL.includes(k)) flags[slot][k] = v; else if (k === 'modA') opts.modAtt = (opts.modAtt || 0) + v; else if (k === 'modD') opts.modDef = (opts.modDef || 0) + v; else if (k === 'maxA') opts.maxAttDice = v; else if (k === 'maxD') opts.maxDefDice = v; else opts[k] = v; } }
      if (B.kx) for (const [sl, k] of [['A', 'A'], ['D', 'D']]) { opts['mod' + (sl === 'A' ? 'Att' : 'Def')] = (opts['mod' + (sl === 'A' ? 'Att' : 'Def')] || 0) + (B.kmod[sl] || 0); if (B.kroll[sl]) opts['rollMod' + k] = B.kroll[sl]; if (B.klead[sl]) opts['leadMod' + k] = (opts['leadMod' + k] || 0) + B.klead[sl]; if (B.kloss[sl]) opts['leadLoss' + k] = (opts['leadLoss' + k] || 0) + B.kloss[sl]; }
      const extra = [];
      B.ourTime = flags.A.ourTime ? 'A' : null; // TToI «Nuestra hora ha llegado»: el asedio puede alargarse 1 ronda sin reducir una Élite
      for (const [sd, slot] of [[att, 'A'], [def, 'D']]) { if (!flags[slot].scout) continue; const F = sideForce(st, r, sd); const dest = retreatDest(st, r, sd, F); if (dest) { moveDefenders(st, r, dest, sd); B.log.push({ round: B.rounds, attHits: 0, defHits: 0, cards: used, extra: [{ side: sd, scout: dest }], ended: 'scouts' }); B.picks = {}; return battleEnd(st); } }
      const slots = [[att, 'A', def], [def, 'D', att]];
      const xdice = (n, ok) => { let h = 0; for (let i = 0; i < n; i++) if (ok(roll(st))) h++; return h; };
      const dead = () => sideForce(st, r, att).units === 0 || sideForce(st, r, def).units === 0;
      // ataques/impactos previos a la tirada
      for (const [sd, slot, en] of slots) { const f = flags[slot]; if (!f) continue;
        if (f.selfPre !== undefined) { const nP = Math.min(B.picks['n' + slot] ?? pol.count(st, sd, 'selfPre', Math.min(4, sideForce(st, r, sd).units), Math.round(f.selfPre * ((st.bpar?.[sd]?.self ?? 0.5) / 0.5)), c0name(B, slot)), sideForce(st, r, sd).units); if (nP > 0) { applyHits(st, r, sd, nP); opts[slot === 'A' ? 'modAtt' : 'modDef'] = (opts[slot === 'A' ? 'modAtt' : 'modDef'] || 0) + nP; extra.push({ side: sd, self: nP }); } }
        if (f.hope) { for (const n of KM.inRegion(st, r).idle) KM.awakenHere(st, n, r); extra.push({ side: sd, hope: true }); }
        if (f.godOld) { const h = xdice(f.godOld, (d) => d >= 3); if (h) applyHits(st, r, en, h); extra.push({ side: sd, pre: h, godOld: true }); }
        if (f.vain) { const nV = Math.min(f.vain, B.picks['n' + slot] ?? f.vain); opts[slot === 'A' ? 'leadLossA' : 'leadLossD'] = (opts[slot === 'A' ? 'leadLossA' : 'leadLossD'] || 0) + nV; opts[slot === 'A' ? 'leadLossD' : 'leadLossA'] = (opts[slot === 'A' ? 'leadLossD' : 'leadLossA'] || 0) + nV; }
        if (f.durin) { const h = xdice(3, (d) => d >= 4); if (h) applyHits(st, r, en, h); extra.push({ side: sd, pre: h, durin: true }); }
        if (dead()) break;
        if (f.preElite || f.preLead) { const F = sideForce(st, r, sd); const n = Math.min(5, f.preElite ? F.elite : F.lead); const h = xdice(n, (d) => d >= 5); if (h) applyHits(st, r, en, h); extra.push({ side: sd, pre: h }); }
        if (dead()) break; }
      for (const [sd, slot, en] of slots) for (const t of B.ctbNow?.[sd] || []) { if (dead()) break;
        const lg = WC.ctbPre(st, r, sd, t, { opts, slot, hit: (n) => applyHits(st, r, en, n), killFpLeader: () => { const l = Object.entries(st.leaders[r] || {}).find(([k, c]) => side(k) === FP && c > 0); if (l) { st.leaders[r][l[0]]--; if (!st.leaders[r][l[0]]) delete st.leaders[r][l[0]]; return l[0]; } const c = Object.entries(st.comp || {}).find(([n, x]) => x.region === r && (CH.companions[n]?.level || 0) === 1); if (c) { delete st.comp[c[0]]; return c[0]; } return null; } }); extra.push(lg); used.push({ side: sd, name: WC.CTB_ES[t] }); }
      if (dead()) { B.log.push({ round: B.rounds, attHits: 0, defHits: 0, cards: used, extra }); B.picks = {}; return battleEnd(st); }
      if (flags.A.leadAuto) opts.leadAutoA = flags.A.leadAuto; if (flags.D.leadAuto) opts.leadAutoD = flags.D.leadAuto;
      opts.round = B.rounds; let res;
      if (dspOn) { const tok = SG.despair(st, r); opts.dspSlot = att === SH ? 'A' : 'D';
        opts.dsp = (m) => { m = Math.min(m, tok); if (!m) return 0; let k; if (isHuman(st, SH)) { if (B.picks.dsp === undefined) throw { dspPause: m }; k = Math.min(B.picks.dsp, m); } else k = pol.count(st, SH, 'despair', m, m, ''); SG.removeDespair(st, r, k); return k; }; }
      try { res = combatRound(st, r, att, opts);
        if (B.hf && B.hfDice?.length) { // resolución de los dados de Hazaña (tras los resultados estándar; iniciativas 5, 5, 5, 6, 7)
          const sl = att === FP ? 'A' : 'D', fk = sl === 'A' ? 'attHits' : 'defHits', ek = sl === 'A' ? 'defHits' : 'attHits';
          const onCard = () => B.hf.comp.length + Object.values(B.hf.leaders).reduce((a, b) => a + b, 0);
          const ask = (key, name, options) => { if (B.picks[key] !== undefined) return B.picks[key]; if (isHuman(st, FP)) throw { wait: { side: FP, kind: 'target', key, name, options } };
            const labs = options.map((o) => String(o.id)); return options[PL.choose(st, FP, 'hfchoice', key.replace(/\d+$/, ''), labs, options.map((o) => (o.id === 'no' ? 0.3 : 0.4)))].id; };
          const fx = []; const order = { hit: 5, hitmiss: 5, moral: 5, shield: 6, sac: 7 }; const dice = [...B.hfDice].sort((a, b) => order[a] - order[b]);
          let k = 0; for (const f of dice) { k++;
            if (f === 'shield') { if (res[ek] > 0) res[ek]--; fx.push('shield'); }
            else if (f === 'hit') { res[fk]++; fx.push('hit'); }
            else if (f === 'hitmiss' || f === 'moral') { if (B.hf.comp.length > 0) res[fk]++; fx.push(f); }
            else if (f === 'sac') { const opt = [{ id: 'no', label: 'No sacrificar' }, ...B.hf.comp.map((nm) => ({ id: 'C:' + nm, label: `${nm} (${CH.companions[nm]?.level || 1} impactos)` })), ...(Object.values(B.hf.leaders).some((c) => c > 0) ? [{ id: 'L', label: 'Un Líder (1 impacto)' }] : [])];
              const ch = opt.length > 1 ? ask('hfSac' + k, 'Sacrificio heroico: ¿qué eliminas de la carta?', opt) : 'no';
              if (ch === 'L') { const n = Object.keys(B.hf.leaders).find((x) => B.hf.leaders[x] > 0); B.hf.leaders[n]--; if (!B.hf.leaders[n]) delete B.hf.leaders[n]; res[fk] += 1; B.hfEnd = true; fx.push('sac:L'); }
              else if (ch !== 'no') { const nm = ch.slice(2); RV.kill(st, nm, r); B.hf.comp = B.hf.comp.filter((x) => x !== nm); res[fk] += CH.companions[nm]?.level || 1; B.hfEnd = true; fx.push('sac:' + nm); } } }
          // fin de ronda: Impacto/Fallo y Moral permiten devolver 1 Líder o Personaje al Ejército
          let j = 0; for (const f of dice.filter((x) => x === 'hitmiss' || x === 'moral')) { j++; if (!onCard()) break;
            const opt = [{ id: 'no', label: 'No devolver' }, ...B.hf.comp.map((nm) => ({ id: 'C:' + nm, label: 'Devolver a ' + nm })), ...(Object.values(B.hf.leaders).some((c) => c > 0) ? [{ id: 'L', label: 'Devolver un Líder' }] : [])];
            const ch = ask('hfRet' + j, 'Hazaña heroica: devolver al Ejército', opt);
            if (ch === 'L') { const n = Object.keys(B.hf.leaders).find((x) => B.hf.leaders[x] > 0); B.hf.leaders[n]--; if (!B.hf.leaders[n]) delete B.hf.leaders[n]; st.leaders[r] = st.leaders[r] || {}; st.leaders[r][n] = (st.leaders[r][n] || 0) + 1; fx.push('ret:L'); }
            else if (ch !== 'no') { const nm = ch.slice(2); st.comp[nm].hf = false; B.hf.comp = B.hf.comp.filter((x) => x !== nm); fx.push('ret:' + nm); } }
          res.hf = { dice: B.hfDice, fx }; } }
      catch (e) { if (!e || !(e.dspPause || e.wait) || !dspSnap) throw e; const s2 = JSON.parse(dspSnap); for (const k of Object.keys(st)) delete st[k]; Object.assign(st, s2);
        st.battle.wait = e.wait || { side: SH, kind: 'selfN', key: 'dsp', slot: att === SH ? 'A' : 'D', name: 'Catapulta: fichas de Desesperación a descartar (cada una convierte un «1» en «6»)', max: e.dspPause }; return; }
      // Muerte heroica: antes de retirar bajas
      for (const [sd, slot] of slots) { if (!flags[slot].heroic) continue; const key = slot === 'A' ? 'defHits' : 'attHits'; let h = res[key]; if (h <= 0) continue;
        const cn = Object.entries(st.comp || {}).filter(([, c]) => c.region === r).map(([n]) => [n, CH.companions[n]?.level || 0]).sort((a, b) => a[1] - b[1]);
        const pick = cn.find(([, lv]) => lv >= 1 && lv <= h && h >= 2); const ldr = Object.entries(st.leaders[r] || {}).find(([k, c]) => side(k) === sd && c > 0);
        if (pick) { RV.kill(st, pick[0], r); res[key] = Math.max(0, h - pick[1]); extra.push({ side: sd, heroic: pick[0] }); }
        else if (ldr) { st.leaders[r][ldr[0]]--; if (!st.leaders[r][ldr[0]]) delete st.leaders[r][ldr[0]]; res[key] = h - 1; extra.push({ side: sd, heroic: 'líder' }); } }
      for (const [sd, slot] of slots) { if (!flags[slot].orderly) continue; const key = slot === 'A' ? 'defHits' : 'attHits'; if (res[key] > 0) { res[key]--; B.forceStop = B.forceStop || {}; B.forceStop[sd] = true; extra.push({ side: sd, orderly: 1 }); } }
      for (const [sd, slot] of slots) for (const t of B.ctbNow?.[sd] || []) { const lg = WC.ctbMid(st, r, sd, t, slot === 'A' ? 'attHits' : 'defHits', slot === 'A' ? 'defHits' : 'attHits', res, B.picks['ff' + sd]); if (lg.cancel || lg.plus) extra.push(lg); }
      if (flags.A.fear) res.defHits += (res.rolls.def.dice.concat(res.rolls.def.redo)).filter((d) => d === 6).length; if (flags.D.fear) res.attHits += (res.rolls.att.dice.concat(res.rolls.att.redo)).filter((d) => d === 6).length;
      if (flags.A.mumakil && res.attHits > res.defHits) res.attHits++; if (flags.D.mumakil && res.defHits > res.attHits) res.defHits++;
      if (flags.A.forest && res.attHits >= 1) res.attHits += 2; if (flags.D.forest && res.defHits >= 1) res.defHits += 2;
      if (slots.some(([, slot]) => flags[slot].slaughter)) for (const [sd, slot] of slots) { const n = Math.min(B.picks['sl' + slot] || 0, flags[slot].shield || 0); if (n) { flags[slot].shield -= n; flags[slot].skull = (flags[slot].skull || 0) + n; extra.push({ side: sd, slaughter: n }); } }
      for (const [sd, slot] of slots) { const f = flags[slot]; const sk = (f.skull || 0) + (f.fury ? Math.min(3, Math.max(0, used.length - 1)) : 0); if (sk) { res[slot === 'A' ? 'attHits' : 'defHits'] += sk; extra.push({ side: sd, skull: sk }); } }
      for (const [sd, slot] of slots) { const f = flags[slot]; if (!f.shield) continue; const key = slot === 'A' ? 'defHits' : 'attHits'; const k = Math.min(f.shield, res[key]); res[key] -= k; extra.push({ side: sd, shield: k }); }
      for (const [sd, slot, en] of slots) { const f = flags[slot];
        if (f.killNazE && (st.nazgul[r] || 0) > 0) { st.nazgul[r]--; if (!st.nazgul[r]) delete st.nazgul[r]; st.reserves.S.z = (st.reserves.S.z || 0) + 1; extra.push({ side: sd, killNaz: 1 }); }
        if (f.killLeaderE) { const l = Object.entries(st.leaders[r] || {}).find(([k, c]) => side(k) === en && c > 0); if (l) { st.leaders[r][l[0]]--; if (!st.leaders[r][l[0]]) delete st.leaders[r][l[0]]; extra.push({ side: sd, killLeader: l[0] }); } }
        if (f.killRegSelf) { const n = Object.keys(st.units[r] || {}).find((k) => side(k) === sd && st.units[r][k].r > 0); if (n) { st.units[r][n].r--; st.reserves[n].r++; extra.push({ side: sd, killReg: n }); } }
        if (f.killCompSelf) { const cn = Object.keys(st.comp || {}).filter((n) => st.comp[n].region === r).sort((a, b) => (CH.companions[a]?.level || 0) - (CH.companions[b]?.level || 0))[0]; if (cn) { RV.kill(st, cn, r); extra.push({ side: sd, heroic: cn }); } }
        if (f.drawStrat) for (let q = 0; q < f.drawStrat; q++) { const c = st.cards[sd]; if (c.strat.length) c.hand.push({ d: 'strat', i: c.strat.pop() }); }
        if (f.gspy && st.gol?.pos === r) GL.spy(st);
        if (f.healCorr) st.fellowship.corruption = Math.max(0, st.fellowship.corruption - 1);
        if (f.trapped) B.trapRound = true;
        if (f.reembody) { const n = B.tgt?.[slot]; const k = (st.fallen || []).indexOf(n); if (n && k >= 0) { st.fallen.splice(k, 1); st.comp[n] = { region: r }; extra.push({ side: sd, reembody: n }); } }
        if (f.extraRound) { B.extraRound = true; extra.push({ side: sd, extraRound: 1 }); }
        if (f.discEnemy) { B.disc ||= {}; B.disc[en] = (B.disc[en] || 0) + f.discEnemy; }
        if (f.cardRes) for (let q = 0; q < f.cardRes; q++) st.dice[sd].push({ f: 'card', used: false, tmp: true }); }
      if (slots.some(([, slot]) => flags[slot].noCasualties)) { res.attHits = 0; res.defHits = 0; extra.push({ noCasualties: 1 }); }
      const ld = applyHits(st, r, def, res.attHits); const la = applyHits(st, r, att, res.defHits);
      for (const [sd, slot, en] of slots) if (flags[slot].oath && sideForce(st, r, en).units === 0) { const n = st.wome?.fig?.deadmen?.[r] || 0; if (n) { WM.removeFig(st, 'deadmen', r, n); extra.push({ side: sd, oathDone: n }); } }
      // Hálito negro
      for (const [sd, slot, en] of slots) { if (!flags[slot].hauntPost) continue; const rh = (slot === 'A' ? res.rolls.att : res.rolls.def).redoHits; if (rh < 1) continue;
        const cn = Object.entries(st.comp || {}).filter(([, c]) => c.region === r && true).map(([n]) => [n, CH.companions[n]?.level || 0]).filter(([, lv]) => lv <= rh).sort((a, b) => b[1] - a[1]);
        const ldr = Object.entries(st.leaders[r] || {}).find(([k, c]) => side(k) === en && c > 0);
        if (ldr) { st.leaders[r][ldr[0]]--; if (!st.leaders[r][ldr[0]]) delete st.leaders[r][ldr[0]]; extra.push({ side: sd, haunt: 'líder' }); }
        else if (cn.length) { RV.kill(st, cn[0][0], r); extra.push({ side: sd, haunt: cn[0][0] }); } }
      // Golpe mortal: un Nazgûl adicional si la repetición del líder impacta
      for (const [sd, slot, en] of slots) { if (!flags[slot].deadly) continue; const rh = (slot === 'A' ? res.rolls.att : res.rolls.def).redoHits; if (rh >= 1 && en === SH && !(st.nazgul[r] > 0) && Object.keys(st.minions || {}).find((x) => st.minions[x] === r)) { const k = Object.keys(st.minions).find((x) => st.minions[x] === r); const MN = { saruman: ['I', 1], rey: ['S', 2], boca: ['S', 2], jefe: ['S', 1], bocaN: ['S', 2], serp: ['H', 2], mirk: ['S', 1], ugl: ['I', 1] }[k]; delete st.minions[k]; if (!['serp', 'mirk', 'ugl'].includes(k)) st.diceCount.SH = Math.max(7, st.diceCount.SH - 1); else st.kome.chief[{ serp: 'La Serpiente Negra', mirk: 'La Sombra de Mirkwood', ugl: 'Uglúk' }[k]] = null; const l = st.leaders[r]; if (l?.[MN[0]]) { l[MN[0]] = Math.max(0, l[MN[0]] - MN[1]); if (!l[MN[0]]) delete l[MN[0]]; } extra.push({ side: sd, deadly: k }); } else if (rh >= 1 && en === SH && st.nazgul[r] > 0) { st.nazgul[r]--; if (!st.nazgul[r]) delete st.nazgul[r]; st.reserves.S.z++; extra.push({ side: sd, deadly: 'nazgul' }); } }
      for (const [sd, slot, en] of slots) { if (!flags[slot].minionKill) continue; const rh = (slot === 'A' ? res.rolls.att : res.rolls.def).redoHits; const tk = B.picks['t' + slot]; const k = rh >= 1 && ((tk && st.minions?.[tk] === r) ? tk : Object.keys(st.minions || {}).find((x) => st.minions[x] === r));
        if (k) { const MN = { saruman: ['I', 1], rey: ['S', 2], boca: ['S', 2], jefe: ['S', 1], bocaN: ['S', 2] }[k]; delete st.minions[k]; st.diceCount.SH = Math.max(7, st.diceCount.SH - 1); const l = st.leaders[r]; if (l?.[MN[0]]) { l[MN[0]] = Math.max(0, l[MN[0]] - MN[1]); if (!l[MN[0]]) delete l[MN[0]]; } extra.push({ side: sd, minionKill: k }); } }
      for (const [sd, slot, en] of slots) for (const t of B.ctbNow?.[sd] || []) { if (dead()) break; const lg = WC.ctbPost(st, r, sd, t, B.bu?.[sd]?.sel || []); if (lg.hits) applyHits(st, r, en, lg.hits); if (lg.dice || lg.moved !== undefined) extra.push(lg); }
      // ataques tras las bajas
      for (const [sd, slot, en] of slots) { if (dead()) break; const f = flags[slot];
        if (f.postElite) { const n = Math.min(5, sideForce(st, r, sd).elite); const h = xdice(n, (d) => d >= 5); if (h) applyHits(st, r, en, h); extra.push({ side: sd, post: h }); }
        if (f.selfPost !== undefined) { const k = Math.min(B.picks['n' + slot] ?? pol.count(st, sd, 'selfPost', Math.min(4, sideForce(st, r, sd).units), Math.round(f.selfPost * ((st.bpar?.[sd]?.self ?? 0.5) / 0.5)), c0name(B, slot)), sideForce(st, r, sd).units); if (k) { applyHits(st, r, sd, k); const h = xdice(k, (d) => d >= 4); if (h) applyHits(st, r, en, h); extra.push({ side: sd, self: k, post: h }); } } }
      B.hfDice = undefined; B.log.push({ round: B.rounds, attHits: res.attHits, defHits: res.defHits, rolls: res.rolls, ...(res.hf ? { hf: res.hf } : {}), defLoss: ld, attLoss: la, cards: used, extra });
      B.picks = {};
      const A2 = sideForce(st, r, att), D2 = sideForce(st, r, def);
      if (A2.units === 0 || D2.units === 0) return battleEnd(st);
      B.step = 'ctbEnd';
    }
    if (B.step === 'siegeExt' && B.rounds3 && B.rounds < 3 && sideForce(st, r, att).units > 0 && sideForce(st, r, def).units > 0) { B.log.push({ round: B.rounds, extra: [{ side: att, uruk: true }] }); B.step = 'pre'; B.rounds++; B.forceStop = null; } // Los Combatientes Uruk-hai: el asedio dura 3 rondas
    if (B.step === 'siegeExt') {
      const A2 = sideForce(st, r, att), D2 = sideForce(st, r, def);
      const nat = Object.keys(st.units[r] || {}).find((n) => side(n) === att && st.units[r][n].e > 0);
      const cors = att === SH && st.wome?.on && (st.wome.fig.corsairs[r] || 0) > 0;
      const evil = att === SH && st.lome?.on && st.minions?.bocaN === r && !B.evilUsed; // Conocimiento maligno (Boca Númenóreo): una vez por acción, alarga 1 ronda sin reducir Élite
      const tw = att === SH && SG.towers(st, r) > 0; // Torre: se retira 1 al final de la ronda para extender el asedio en lugar de reducir una Élite
      const opts = [...(B.ourTime === 'A' ? ['ourTime'] : []), ...(evil ? ['evil'] : []), ...(tw ? ['tower'] : []), ...(nat ? ['elite'] : []), ...(cors ? ['corsair'] : [])];
      if (!opts.length) { B.log.push({ ended: 'siege round' }); return battleEnd(st); }
      if (isHuman(st, att) && B.picks.sx === undefined) { B.wait = { side: att, kind: 'siegeExt', options: opts }; return; }
      const ch = B.picks.sx !== undefined ? B.picks.sx : (!pol.attCease(st, r, B.rounds, A2, D2, att) ? opts[PL.choose(st, att, 'siegeExt', '', opts.map(String), opts.map((o) => (o === (evil ? 'evil' : cors ? 'corsair' : 'elite') ? 0.8 : 0)))] : null);
      B.picks.sx = undefined;
      if (!ch) { B.log.push({ ended: 'siege round' }); return battleEnd(st); }
      if (ch === 'tower') { st.sg.eng[r].T--; if (SG.count(st, r) === 0) delete st.sg.eng[r]; B.log.push({ round: B.rounds, extra: [{ side: att, tower: true }] }); } else if (ch === 'ourTime') { B.log.push({ round: B.rounds, extra: [{ side: att, ourTime: true }] }); } else if (ch === 'evil') { B.evilUsed = true; B.log.push({ round: B.rounds, extra: [{ side: att, evil: true }] }); } else if (ch === 'corsair') { WM.removeFig(st, 'corsairs', r, 1); } else { st.units[r][nat].e--; st.units[r][nat].r++; B.log.push({ round: B.rounds, extra: [{ side: att, reduced: nat }] }); }
      B.step = 'pre'; B.rounds++; B.forceStop = null;
    }
    if (B.step === 'ctbEnd') {
      for (const sd of [att, def]) { while ((B.disc?.[sd] || 0) > 0) { const hand = st.cards[sd].hand; if (!hand.length) { B.disc[sd] = 0; break; }
        const opts = hand.map((h, k) => ({ id: k, label: `Carta de ${h.d === 'strat' ? 'estrategia' : 'personaje'} nº ${h.i}`, lead: 0 }));
        let k; if (isHuman(st, sd)) { if (B.picks['ud' + sd] === undefined) { B.wait = { side: sd, kind: 'target', key: 'udPick', name: 'Oscuridad antinatural: descarta una carta de evento', options: opts }; return; } k = B.picks['ud' + sd]; delete B.picks['ud' + sd]; }
        else k = PL.choose(st, sd, 'ud', B.disc[sd], opts.map((o) => String(o.id)), opts.map(() => 0));
        st.cards[sd].discard.push(hand.splice(Math.max(0, Math.min(k, hand.length - 1)), 1)[0]); B.disc[sd]--; B.log.push({ side: sd, discUD: 1 }); } }
      for (const sd of [att, def]) { const ec = WC.ctbEndCards(st, r, sd, B).filter((t) => (B.ctbNow?.[sd] || []).includes(t)); if (!ec.length) continue;
        const A2 = sideForce(st, r, att), D2 = sideForce(st, r, def);
        if (isHuman(st, sd) && B.picks['end' + sd] === undefined) { B.wait = { side: sd, kind: 'ctbEnd', options: ec }; return; }
        const mine = sd === att ? A2 : D2, opp = sd === att ? D2 : A2;
        const go = B.picks['end' + sd] !== undefined ? B.picks['end' + sd] : bin(st, sd, 'ctbEnd', PL.bucket(mine.units, opp.units), ['no', 'yes'], mine.units < opp.units);
        B.picks['end' + sd] = undefined;
        if (go) { WC.ctbEnd(st, r, ec[0]); B.log.push({ ended: 'ctb', by: sd, card: WC.CTB_ES[ec[0]] }); return battleEnd(st); } }
      if (B.extraRound) { B.extraRound = false; B.picks.retreat = false; B.step = 'pre'; B.rounds++; continue; }
      if (B.hfEnd) { B.log.push({ ended: 'sacrificio heroico' }); return battleEnd(st); } // Sacrificio: la batalla termina al final de la ronda y no se puede extender
      B.step = B.siege ? 'siegeExt' : 'cease';
    }
    if (B.step === 'cease') {
      if (B.noCease) { B.step = 'retreatField'; } else {
      const A2 = sideForce(st, r, att), D2 = sideForce(st, r, def);
      if (isHuman(st, att) && B.picks.cease === undefined && !B.forceStop?.[att]) { B.wait = { side: att, kind: 'cease' }; return; }
      const stop = B.forceStop?.[att] ? true : B.picks.cease !== undefined ? B.picks.cease : pol.attCease(st, r, B.rounds, A2, D2, att);
      B.picks.cease = undefined;
      if (stop) { B.log.push({ ended: 'attacker ceases' }); return battleEnd(st); }
      B.step = 'retreatField';
      }
    }
    if (B.step === 'retreatField') {
      const A2 = sideForce(st, r, att), D2 = sideForce(st, r, def);
      const dest = retreatDest(st, r, def, D2);
      if (dest && !B.trapRound && (!st.besieged[r] || B.sally) && !(B.holds && isStronghold(r))) {
        if (B.forceStop?.[def]) B.picks.rf = true;
        if (isHuman(st, def) && B.picks.rf === undefined) { B.wait = { side: def, kind: 'retreatField', dest }; return; }
        const go = B.picks.rf !== undefined ? B.picks.rf : pol.fieldRetreat(st, def, D2, A2);
        B.picks.rf = undefined;
        if (go) { let to = dest; const ds = retreatDests(st, r, def, D2);
          if (ds.length > 1) { const opts = ds.map((x) => ({ id: x, label: x, lead: 0 }));
            if (isHuman(st, def)) { if (B.picks['rd' + def] === undefined) { B.wait = { side: def, kind: 'target', key: 'rdPick', name: 'Retirada: elige la región a la que se retira el ejército', options: opts }; B.picks.rf = true; return; } to = B.picks['rd' + def]; delete B.picks['rd' + def]; }
            else to = ds[PL.choose(st, def, 'rdest', ds.length, ds.map((_, i) => String(i)), ds.map((x) => (settlementOwner(st, x) === def ? 1 : 0) + (sideUnits(st, x, def) > 0 ? 0.5 : 0)))]; }
          B.picks.rf = undefined; moveDefenders(st, r, to, def); B.log.push({ ended: 'defender retreats', to }); return battleEnd(st); }
      }
      B.step = 'pre'; B.rounds++; B.forceStop = null;
    }
  }
}
export function retreatDests(st, r, def, D) { // regiones libres adyacentes: sin unidades enemigas ni asentamiento controlado por el enemigo (el defensor elige)
  const out = [];
  for (const to of REG[r].adj) {
    if (sideUnits(st, to, other(def)) > 0) continue;
    if (st.battle && st.pendingFrom === to && def === st.battle.def && !st.battle.sally && !st.battle.siege) continue; // el ejército atacante sigue físicamente en su región de origen hasta avanzar: no es región libre
    if (REG[to].settlement && REG[to].settlement !== 'fort' && settlementOwner(st, to) === other(def)) continue; // asentamiento enemigo: no es región libre
    out.push(to); }
  return out;
}
function retreatDest(st, r, def, D) { // elección por defecto (IA/exploradores): prefiere amiga con asentamiento
  let best = null, bv = -1;
  for (const to of retreatDests(st, r, def, D)) {
    let v = 1 + (settlementOwner(st, to) === def ? 2 : 0) + (sideUnits(st, to, def) > 0 ? 1 : 0); if (v > bv) { bv = v; best = to; } }
  return best;
}
function moveDefenders(st, r, to, def) {
  const mv = { units: {}, leaders: {}, nazgul: 0 };
  for (const [n, u] of Object.entries(st.units[r] || {})) if (side(n) === def) mv.units[n] = { r: u.r, e: u.e };
  for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === def) mv.leaders[n] = c;
  if (def === SH && st.nazgul[r]) mv.nazgul = st.nazgul[r];
  moveForces(st, r, to, mv); enforceStacking(st, to, def);
}
// aplicar la elección del humano a la espera actual
export function battleApplyChoice(st, value) {
  const B = st.battle; const w = B.wait; B.wait = null;
  if (w.kind === 'retreat') B.picks.retreat = !!value;
  else if (w.kind === 'cease') B.picks.cease = !!value;
  else if (w.kind === 'retreatField') B.picks.rf = !!value;
  else if (w.kind === 'card') { const key = w.slot === 'A' ? 'cardA' : 'cardD'; B.picks[key] = value == null || value < 0 ? null : { card: w.options[value].card, name: w.options[value].name }; }
  else if (w.kind === 'ctb') B.picks[w.slot === 'A' ? 'ctbA' : 'ctbD'] = value == null || value < 0 ? null : w.options[value];
  else if (w.kind === 'siegeExt') B.picks.sx = value == null || value < 0 ? null : w.options[value];
  else if (w.kind === 'target' && w.key === 'rdPick') B.picks['rd' + w.side] = w.options[Math.max(0, Math.min(+value || 0, w.options.length - 1))].id;
  else if (w.kind === 'target' && w.key === 'hfPick') { const o = w.options[Math.max(0, Math.min(+value || 0, w.options.length - 1))]; if (o.id === 'stop') B.hs.done = true; else B.hs.sel.push(o.id); }
  else if (w.kind === 'target' && /^hf/.test(w.key || '')) B.picks[w.key] = w.options[Math.max(0, Math.min(+value || 0, w.options.length - 1))].id;
  else if (w.kind === 'target' && w.key === 'udPick') B.picks['ud' + w.side] = w.options[Math.max(0, Math.min(+value || 0, w.options.length - 1))].id;
  else if (w.kind === 'target' && w.key === 'buPick') { const o = w.options[Math.max(0, Math.min(+value || 0, w.options.length - 1))], S = B.bu[w.side]; if (o.id === 'stop') S.done = true; else S.sel.push(o.id); }
  else if (w.kind === 'target') B.picks['t' + w.slot] = w.options[Math.max(0, Math.min(+value || 0, w.options.length - 1))].id;
  else if (w.kind === 'selfN') B.picks[w.key || 'n' + w.slot] = Math.max(0, Math.min(+value || 0, w.max));
  else if (w.kind === 'kome') { B.kdone[w.id] = !!value; if (value) komeApply(st, B, komeAbilities(st, B).find((x) => x.id === w.id)); }
  else if (w.kind === 'majesty') B.picks.mg = !!value;
  else if (w.kind === 'ctbEnd') B.picks['end' + w.side] = !!value;
  battleRun(st);
}
// Socorro de un asedio (reglamento): el ejército de dentro del Baluarte NO participa en la batalla; se aparta y vuelve al terminar.
export function stashGarrison(st, r, s) { const b = st.besieged?.[r]; if (!b || b.def !== s) return; const g = { r, units: {}, leaders: {} };
  for (const [n, u] of Object.entries(st.units[r] || {})) if (side(n) === s && u.r + u.e > 0) { g.units[n] = { r: u.r, e: u.e }; u.r = 0; u.e = 0; }
  for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === s && c > 0) { g.leaders[n] = c; st.leaders[r][n] = 0; }
  st.garrison = g; }
function restoreGarrison(st) { const g = st.garrison; if (!g) return; st.garrison = null; st.units[g.r] = st.units[g.r] || {}; st.leaders[g.r] = st.leaders[g.r] || {};
  for (const [n, u] of Object.entries(g.units)) { const t = st.units[g.r][n] = st.units[g.r][n] || { r: 0, e: 0 }; t.r += u.r; t.e += u.e; }
  for (const [n, c] of Object.entries(g.leaders)) st.leaders[g.r][n] = (st.leaders[g.r][n] || 0) + c; }
function battleEnd(st) { const B = st.battle; hfRestore(st, B);
  if (B.officer) for (const c of B.offPlayed || []) { const k = st.cards.SH.discard.findIndex((x) => x.d === c.d && x.i === c.i); if (k >= 0) st.cards.SH.hand.push(st.cards.SH.discard.splice(k, 1)[0]); }
  if (altOn(st, FP, 'Arwen') && !st.arwenUsed && st.dice?.FP && sideUnits(st, B.r, FP) > 0 && sideUnits(st, B.r, SH) === 0 && Object.entries(st.comp || {}).some(([n, c]) => c.region === B.r && /^(Aragorn|Trancos|Elessar)/.test(n))) { st.arwenUsed = true; st.dice.FP.push({ f: DICE_FACES_FP[roll(st) - 1], used: false }); } // Arwen (alt.)
  // Si el atacante cesa (o no puede continuar) y el defensor sigue en la región sin quedar asediado, el ejército atacante vuelve a su región de origen
  if (st.pendingFrom && !B.siege && !B.sally && st.pendingFrom !== B.r && (!st.besieged?.[B.r] || (st.garrison && st.garrison.r === B.r && st.besieged[B.r].def === B.att)) && sideUnits(st, B.r, B.def) + Object.keys(leadersAt(st, B.r)).filter((n) => side(n) === B.def).length > 0) {
    const mv = { units: {}, leaders: {}, nazgul: 0 }; for (const [n, u] of Object.entries(st.units[B.r] || {})) if (side(n) === B.att && u.r + u.e > 0) mv.units[n] = { r: u.r, e: u.e };
    for (const [n, c] of Object.entries(st.leaders[B.r] || {})) if (side(n) === B.att && c > 0) mv.leaders[n] = c; if (B.att === SH && st.nazgul[B.r]) mv.nazgul = st.nazgul[B.r];
    if (Object.keys(mv.units).length || Object.keys(mv.leaders).length || mv.nazgul) { moveForces(st, B.r, st.pendingFrom, mv); B.log.push({ returned: st.pendingFrom }); } }
  if (B.siege && !B.sally && SG.on(st) && st.besieged?.[B.r]?.def === FP && sideUnits(st, B.r, FP) > 0 && sideUnits(st, B.r, SH) > 0) SG.endSiegeBattle(st, B.r); // Catapultas: Desesperación al final de la batalla de asedio
  restoreGarrison(st); cleanupSieges(st); st.lastBattle = { r: B.r, att: B.att, log: B.log, actor: B.actor, from: st.pendingFrom }; st.battle = null; }

// compatibilidad (batalla automática sin pausas)
export function fieldBattle(st, r, attSide, extra = {}) { const h = st.humans; st.humans = []; battleStart(st, r, attSide, attSide, extra); st.humans = h; const lb = st.lastBattle; return lb.log; }

// Asedio: una ronda; atacante 6, defensor 5
export function siegeRound(st, r, attSide) {
  const defSide = other(attSide);
  const res = combatRound(st, r, attSide, { hitAtt: 6, hitDef: 5 });
  const ld = applyHits(st, r, defSide, res.attHits); const la = applyHits(st, r, attSide, res.defHits);
  cleanupSieges(st);
  return [{ round: 1, attHits: res.attHits, defHits: res.defHits, defLoss: ld, attLoss: la, siege: true }];
}
// Salida: el defensor ataca (campo, 5+ ambos), pierde ventajas
export function sally(st, r, defSide) {
  const attSide = other(defSide); const log = [];
  let rounds = 0;
  while (true) {
    rounds++; const res = combatRound(st, r, defSide, { hitAtt: 5, hitDef: 5 });
    const ld = applyHits(st, r, attSide, res.attHits); const la = applyHits(st, r, defSide, res.defHits);
    log.push({ round: rounds, attHits: res.attHits, defHits: res.defHits, sally: true });
    const A = sideForce(st, r, defSide), D = sideForce(st, r, attSide);
    if (A.units === 0 || D.units === 0 || rounds >= 1) break;
  }
  cleanupSieges(st); return log;
}
