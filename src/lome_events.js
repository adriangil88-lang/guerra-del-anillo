// LoME: 13 nuevos Eventos (6 PL, 7 Sombra) — hojas del mod TTS (ver data/lome_events.md). Se añaden a los mazos con la opción lome.
import { FP, SH, REG, ALT_ID, altOn, roll } from './engine1.js';
import * as M from './engine2.js';
import { EFFECTS, CARD_TEXT, place, heal, drawFrom, cardKey } from './cards.js';
import { applyHits } from './engine3.js';
import { rand } from './engine4.js';
const FILT = (st, r, s) => M.sideUnits(st, r, M.other(s)) === 0 && M.settlementOwner(st, r) !== M.other(s);
const d3 = (st) => { let h = 0; for (let i = 0; i < 3; i++) if (roll(st) >= 5) h++; return h; };
const title = (s, x) => CARD_TEXT[cardKey(s, x.d, x.i)]?.title || '?';
const evt = (st, s, text) => st.events.push({ turn: st.turn, side: s, text, kind: 'card', auto: true });
const unc = (st, r) => M.settlementOwner(st, r) !== FP; // Baluarte de la Sombra no conquistado: lo posee la Sombra
const shStr = (st, r) => REG[r].nation === 'S' || ['I', 'H', 'S'].includes(REG[r].nation) ? M.isStronghold(r) && M.settlementOwner(st, r) !== FP : false;
// --- elecciones pendientes (el jugador decide; el motor no) ---
export function startPick(st, side, titleTxt, opts, cont, data = {}) {
  if (!opts.length) return false;
  if (opts.length === 1) { cont_(st, cont, data, opts[0].id); return true; }
  st.pick = { side, title: titleTxt, opts, cont, data }; return true;
}
export function pickDone(st, id) { const p = st.pick; st.pick = null; cont_(st, p.cont, p.data, id); }
import { HOOK } from './hook.js';
export { HOOK };
HOOK.startPick = (...a) => startPick(...a);
export const cardTitle = title;
function cont_(st, cont, data, id) {
  if (cont.startsWith('ships')) return HOOK.ships(st, cont, data, id, startPick);
  if (cont.startsWith('wome')) return HOOK.wome(st, cont, data, id);
  if (cont === 'chain') return HOOK.chain(st, data, id);
  if (cont === 'cardChoice') return HOOK.cardChoice(st, data, id);
  if (cont === 'gates') { if (id === 'yes') gatesUse(st); else st.gatesWin = 0; return; }
  switch (cont) {
    case 'ringsBack': { st.lome.rings[id] = 'FP'; evt(st, FP, `Tres Anillos: recupera ${RN[id]}`); ringsBack(st, data.n - 1); break; }
    case 'miruvor': { if (id === 'no') break; const x = st.cards.FP.hand.splice(+id, 1)[0]; if (x) { st.cards.FP.discard.push(x); heal(st, 1); evt(st, FP, `Miruvor: descarta «${title(FP, x)}» y cura 1 punto más`); } break; }
    case 'elrond': case 'rangersA': case 'rangersP': case 'torchTop': case 'torchNaz': case 'amvO': case 'amvS': HOOK.altStep(st, cont, id, data); break;
    case 'nurn': { if (id === 'yes' && (st.units.Nurn?.S?.r || 0) > 0) { st.units.Nurn.S.r--; st.reserves.S.r++; drawFrom(st, SH, 'strat'); drawFrom(st, SH, 'char'); evt(st, SH, 'Núrn: elimina un Regular de Sauron y roba 2 Eventos'); } break; }
    case 'exodus': applyHits(st, id, FP, 1); evt(st, SH, `Éxodo a Valinor: 1 impacto al Ejército Elfo en ${id}`); break;
    case 'windT': { const x = st.table.SH.splice(id, 1)[0]; st.cards.SH.discard.push(x); evt(st, FP, `Viento del Oeste: se descarta «${title(SH, x)}» de la mesa`); break; }
    case 'windH': { const x = st.cards.SH.hand.splice(id, 1)[0]; st.cards.SH.discard.push(x); evt(st, FP, `Viento del Oeste: la Sombra descarta «${title(SH, x)}» de su mano`); break; }
    case 'rangers': { const r = id, h = d3(st); if (h) applyHits(st, r, SH, h); evt(st, FP, `Montaraces del Norte: ${h} impacto(s) al Ejército de la Sombra en ${r}`);
      const q = REG[r].adj.filter((x) => REG[x].nation === 'N' && FILT(st, x, FP)); startPick(st, FP, 'Montaraces del Norte: región libre del Norte donde reclutar', q.map((x) => ({ id: x, label: x })), 'rangersReg'); break; }
    case 'rangersReg': { const kinds = ['r', 'e'].filter((k) => st.reserves.N[k] > 0); if (st.reserves.N.l > 0) place(st, 'N', id, 'l');
      startPick(st, FP, 'Montaraces del Norte: unidad a reclutar', kinds.map((k) => ({ id: k, label: k === 'e' ? 'Élite del Norte' : 'Regular del Norte' })), 'rangersKind', { r: id }); break; }
    case 'rangersKind': place(st, 'N', data.r, id); evt(st, FP, `Montaraces del Norte: recluta en ${data.r}`); break;
    case 'madness': { const r = id, siege = !!st.besieged[r] && shStr(st, r), h = d3(st); if (h) applyHits(st, r, FP, h); evt(st, SH, `Locura y horror: ${h} impacto(s) al Ejército de los PL en ${r}`);
      if (siege) { place(st, 'S', r, 'r', 2); break; }
      const q = REG[r].adj.filter((x) => FILT(st, x, SH)); startPick(st, SH, 'Locura y horror: región libre adyacente donde reclutar 2 Regulares de Sauron', q.map((x) => ({ id: x, label: x })), 'madnessReg'); break; }
    case 'madnessReg': place(st, 'S', id, 'r', 2); evt(st, SH, `Locura y horror: 2 Regulares de Sauron en ${id}`); break;
    case 'wwgb': { const L = st.lome; if (id === 'self') { discTable(st, SH, "We Won't Go Back"); } else if (id !== 'none') { const x = st.cards.SH.hand.splice(+id, 1)[0]; st.cards.SH.discard.push(x); } if (id !== 'none') { st.fellowship.corruption += 2; evt(st, SH, 'No volveremos atrás: +2 puntos de Corrupción'); } break; }
    case 'loreDie': startPick(st, SH, 'Lore of the Elven Rings: cara a la que cambiar', ['army', 'muster', 'char', 'muster_army', 'event'].map((f) => ({ id: f, label: FACE[f] })), 'loreFace', { i: id }); break;
    case 'loreFace': { const d = st.dice.SH[data.i]; d.f = id; evt(st, SH, `La ciencia de los Anillos Élficos: un dado de la Sombra pasa a ${FACE[id]}`); st.loreUsed = st.turn; break; }
    case 'stack': { const [n, k] = id.split(':'); const u = st.units[data.region]?.[n]; if (u && u[k] > 0) { u[k]--; st.reserves[n][k]++; evt(st, data.side, `Límite de 10 unidades en ${data.region}: retira ${k === 'e' ? 'una Élite' : 'un Regular'} (${n})`); } break; }
    case 'trim': { const h = st.cards[data.side].hand; const x = h.splice(+id, 1)[0]; if (!x) break; st.cards[data.side].discard.push(x); evt(st, data.side, `Mano máxima: descarta «${title(data.side, x)}»`); break; }
    case 'threeRings': break;
  }
}
const FACE = { army: 'Ejército', muster: 'Reclutar', char: 'Personaje', muster_army: 'Reclutar/Ejército', event: 'Evento', eye: 'Ojo' };
export function discTable(st, s, t) { const k = (st.table?.[s] || []).findIndex((x) => x.i === ALT_ID[t]); if (k >= 0) st.cards[s].discard.push(st.table[s].splice(k, 1)[0]); return k >= 0; }
// --- dado/ficha gratuito inmediato (mover/atacar con un Ejército) ---
export function grantFree(st, side, f, tok) { st.dice[side].push({ f, used: false, tok }); st.imm = { side, idx: st.dice[side].length - 1, tok }; }
export function tokAllow(tok, x, st) {
  if (tok === 'officer') return x.t === 'attack' && !!st && ((st.units[x.from]?.I?.r || 0) + (st.units[x.from]?.I?.e || 0)) > 0;
  if (tok === 'move') return x.t === 'nazgul' || x.t === 'mmove' || x.t === 'endNM'; if (tok === 'adv') return x.t === 'pol';
  if (tok === 'balrogEv') return ['balrogUse', 'move', 'attack', 'cmove'].includes(x.t) && !(x.t === 'balrogUse' && x.what === 'activate');
  if (tok === 'altMove') return x.t === 'move';
  if (tok === 'dolEv') return ['move', 'attack'].includes(x.t) && x.from === 'Dol Guldur'; return true;
}
// --- definición de cartas: [id, bando, mazo, título(EN), texto ES (con COMBATE "nombre"), ok, run, persistente] ---
const shArmies = (st, f) => Object.keys(REG).filter(f);
const D = [
  [200, FP, 'char', 'Safe Paths in the Dark', 'EVENTO: Cura 1 punto de Corrupción. Descarta «Lo conseguiremos» («We Shall Get It») o «No volveremos atrás» sin efecto si alguna está en juego. COMBATE "Es un regalo": Juégala si el Ejército defensor está en la misma región que la Comunidad. Suma 1 a todos los dados de tu tirada de Combate y de la repetición de Líder.',
    (st) => st.fellowship.corruption > 0 || !!st.lome?.weShallGetIt || altOn(st, SH, "We Won't Go Back"),
    (st) => { heal(st, 1); if (st.lome?.weShallGetIt) st.lome.weShallGetIt = false; discTable(st, SH, "We Won't Go Back"); }],
  [201, FP, 'char', 'Three Rings for the Elven-Kings', 'EVENTO: Tira tres dados y recupera un contador de Anillo Élfico usado por cada resultado de 5+. Toma los contadores que elijas primero de los fuera de juego y, si no bastan, de los que posea el jugador de la Sombra. COMBATE "Retirada ordenada": Juégala si un Líder PL o un Compañero está en una batalla de campo o salida. Antes de retirar las bajas, puedes anular un impacto; si lo haces, al final de la ronda debes cesar el ataque (si atacas) o retirarte (si defiendes), si es posible.',
    (st) => st.rings.SH > 0 || 3 - st.rings.FP - st.rings.SH > 0,
    (st) => { let h = d3(st), got = 0; while (h-- > 0) { const out = 3 - st.rings.FP - st.rings.SH; if (out > 0) { st.rings.FP++; got++; } else if (st.rings.SH > 0) { st.rings.SH--; st.rings.FP++; got++; } else break; }
      if (st.lome?.rings) ringsBack(st, got);
      evt(st, FP, `Tres Anillos para los Reyes Elfos: recupera ${got} contador(es) de Anillo Élfico`); }],
  [202, FP, 'char', 'Wind from the West', 'EVENTO: Descarta un Evento de la Sombra de la mesa. Si no hay ninguno, puedes mirar los Eventos en la mano de un jugador de la Sombra y descartar una carta. COMBATE "Retirada ordenada": Juégala si un Líder PL o un Compañero está en una batalla de campo o salida. Antes de retirar las bajas, puedes anular un impacto; si lo haces, al final de la ronda debes cesar el ataque (si atacas) o retirarte (si defiendes), si es posible.',
    (st) => (st.table?.SH?.length || 0) > 0 || st.cards.SH.hand.length > 0,
    (st) => { if (st.table?.SH?.length) startPick(st, FP, 'Viento del Oeste: Evento de la Sombra de la mesa a descartar', st.table.SH.map((x, i) => ({ id: i, label: title(SH, x) })), 'windT'); else startPick(st, FP, 'Viento del Oeste: carta de la mano de la Sombra a descartar', st.cards.SH.hand.map((x, i) => ({ id: i, label: title(SH, x) })), 'windH'); }],
  [203, FP, 'char', 'You Know the Way There', 'EVENTO: Añade dos losetas de Sméagol a la reserva de Búsqueda. COMBATE "Hoja del Oesternesse": Juégala si un Hobbit está en la batalla. Usa un impacto durante tu repetición de Líder para eliminar un Súbdito a tu elección que participe en la batalla.',
    () => true, (st) => { st.hunt.pool.push({ v: 0, smeagol: true, once: true }, { v: 0, smeagol: true, once: true }); }],
  [204, FP, 'strat', 'Rangers of the North', 'EVENTO: Elige un Ejército de la Sombra dentro de, o en una región adyacente a, la Nación del Norte. Tira tres dados y causa un impacto a ese Ejército por cada resultado de 5+. Después recluta una unidad del Norte (Regular o Élite) y un Líder del Norte en una región libre de la Nación del Norte adyacente a la región atacada. COMBATE "Posición ventajosa": Juégala si el Ejército defensor está dentro de las fronteras de una Nación PL. Resta 1 a todos los dados de la tirada de Combate de la Sombra (un 6 sin modificar sigue siendo impacto).',
    (st) => rangersT(st).length > 0, (st) => startPick(st, FP, 'Montaraces del Norte: Ejército de la Sombra objetivo', rangersT(st).map((x) => ({ id: x, label: x })), 'rangers')],
  [205, FP, 'strat', 'Every Little is a Gain', 'EVENTO: Recluta una unidad Regular de Gondor en cada una de Pelargir, Lossarnach y Lamedon. Después roba una carta de Evento de Estrategia. COMBATE "Muro de escudos": Antes de retirar las bajas, si tu oponente anotó dos o más impactos, anula un impacto.',
    () => true, (st) => { for (const r of ['Pelargir', 'Lossarnach', 'Lamedon']) if (FILT(st, r, FP)) place(st, 'G', r, 'r'); drawFrom(st, FP, 'strat'); }],
  [210, SH, 'char', 'Captain of Despair', 'EVENTO (sobre la mesa): Juégala si el Rey Brujo está en juego y Sméagol no es el Guía. Desde la siguiente acción, cada resultado de dado de Personaje que uses se añade a la casilla de Búsqueda como dado de Ojo tras completar la acción. Descártala de inmediato si la Comunidad se declara en un Baluarte PL no conquistado o si Sméagol pasa a ser el Guía. COMBATE "Servidor de la Sombra": Juégala si un Súbdito de la Sombra está en la batalla. Antes de la tirada de Combate, renuncia al Liderazgo de un Súbdito. En su tirada, el jugador PL tira un dado menos (mínimo uno) por cada punto de Liderazgo cedido.',
    (st) => !!st.minions?.rey && st.fellowship.guide !== 'Gollum' && !altOn(st, SH, 'Captain of Despair'), () => {}, 1],
  [211, SH, 'char', 'The Gates are Closed', 'EVENTO (sobre la mesa): Si la Comunidad se mueve a, desde, a través de, o permanece en un Baluarte de la Sombra no conquistado mientras está declarada o descubierta, puedes descartarla para robar una loseta de Búsqueda adicional. Si muestra un Ojo, descártala sin efecto; si no, aplica las reglas de una Búsqueda con éxito, ignorando cualquier icono «Descubrir». El jugador PL puede forzar su descarte con un dado de Voluntad del Oeste o de Personaje si Gandalf el Gris o Sméagol es el Guía. COMBATE "Palabras de poder": Juégala si un Nazgûl está en la batalla. Elige un Compañero: su Liderazgo y habilidades especiales se anulan esta ronda.',
    (st) => !altOn(st, SH, 'The Gates are Closed'), () => {}, 1],
  [212, SH, 'char', 'The Lore of the Elven Rings', 'EVENTO (sobre la mesa): Antes de la Resolución de Acciones, si algún resultado de los dados de Guardianes de los Anillos Élficos es «Ojo», puedes cambiar el resultado mostrado en cualquier dado de tu tirada de Acción por otro a tu elección. El jugador PL puede forzar su descarte con un dado de Voluntad del Oeste, o con cualquier dado de Acción y un contador de Anillo Élfico. COMBATE "Miedo a sus amos": Juégala si un Súbdito de la Sombra está en la batalla. Renuncia a todo tu Liderazgo para sumar 2 a todos los dados de tu tirada de Combate. Cada 6 sin modificar en la tirada de Combate o repetición de Líder del PL inflige un impacto adicional al Ejército de la Sombra.',
    (st) => !!st.lome?.on && !altOn(st, SH, 'The Lore of the Elven Rings'), () => {}, 1],
  [213, SH, 'char', "We Won't Go Back", 'EVENTO (sobre la mesa): Juégala si Sméagol es el Guía. Puedes descartar una carta de Evento de Personaje de tu mano, o descartar «No volveremos atrás», para añadir dos puntos de Corrupción cuando se robe una loseta de Sméagol durante la Búsqueda. Este efecto no se puede evitar con cartas ni habilidades que modifiquen la Búsqueda. COMBATE "Miedo a sus amos": Juégala si un Súbdito de la Sombra está en la batalla. Renuncia a todo tu Liderazgo para sumar 2 a todos los dados de tu tirada de Combate. Cada 6 sin modificar en la tirada de Combate o repetición de Líder del PL inflige un impacto adicional al Ejército de la Sombra.',
    (st) => st.fellowship.guide === 'Gollum' && !altOn(st, SH, "We Won't Go Back"), () => {}, 1],
  [214, SH, 'char', 'A Balrog is Come!', 'EVENTO: Juégala si El Balrog de Moria está en juego. Activa al Balrog (Nivel 2 mientras está activo). Si ya está activo, puedes en su lugar mover o atacar con un Ejército que incluya al Balrog, o mover al Balrog solo. El Balrog es eliminado si no está en Moria cuando pasa a inactivo. COMBATE "El daño de Durin": Juégala si el Ejército defensor está a dos regiones o menos de Moria o el Balrog está en la batalla. Antes de la tirada de Combate, haz un ataque adicional con tres dados de Combate; cada 4+ es impacto y se aplica de inmediato.',
    (st) => !!st.lome?.on && !!st.lome.inPlay.balrog,
    (st) => { const L = st.lome; L.pos = L.pos || {}; L.pos.balrog = L.pos.balrog || 'Moria'; if (!L.balrogActive) { L.balrogActive = true; evt(st, SH, '¡Un Balrog ha venido!: el Balrog se activa (nivel 2)'); } else grantFree(st, SH, 'balrog', 'balrogEv'); }],
  [215, SH, 'strat', 'Madness and Horror', 'EVENTO: Juégala si Sauron está «En Guerra». Elige un Ejército PL en una región adyacente a, o la misma que, un Baluarte de Sauron. Tira tres dados y causa un impacto por cada 5+. Después, si ese Ejército está sitiado dentro del Baluarte de Sauron, recluta dos Regulares de Sauron en la misma región; si no, en una región libre adyacente. COMBATE "Nube de murciélagos": Cancela los efectos de la carta de Combate jugada por el jugador PL. Si no jugó carta, suma 1 a todos los dados de tu repetición de Líder.',
    (st) => M.atWar(st, 'S') && madT(st).length > 0, (st) => startPick(st, SH, 'Locura y horror: Ejército PL objetivo', madT(st).map((x) => ({ id: x, label: x })), 'madness')],
  [216, SH, 'strat', 'Shadow of Dol Guldur', 'EVENTO: Juégala si un Nazgûl está en Dol Guldur. Recluta Regulares de Sauron en Dol Guldur igual al Liderazgo de los Nazgûl en esa región (máximo 5, respetando el límite de apilamiento). Después puedes mover o atacar con ese Ejército. COMBATE "Mûmakil": Juégala si una unidad Élite de Sureños y Orientales está en la batalla. Suma 1 a todos los dados de tu tirada de Combate. Si tras la repetición de Líder anotaste más impactos totales que tu oponente (incluidos los de cualquier ataque previo del PL con carta de Combate), anota un impacto adicional.',
    (st) => (st.nazgul['Dol Guldur'] || 0) > 0,
    (st) => { const r = 'Dol Guldur'; const room = 10 - M.sideUnits(st, r, SH); const k = Math.max(0, Math.min(5, st.nazgul[r] || 0, room, st.reserves.S.r)); if (k) place(st, 'S', r, 'r', k); evt(st, SH, `Sombra de Dol Guldur: ${k} Regular(es) de Sauron en Dol Guldur`); grantFree(st, SH, 'army', 'dolEv'); }],
];
const RN = { vilya: 'Vilya', nenya: 'Nenya', narya: 'Narya' };
function ringsBack(st, n) { if (n <= 0) return; const R = st.lome.rings; const out = Object.keys(RN).filter((k) => R[k] === 'out'), sh = Object.keys(RN).filter((k) => R[k] === SH || R[k] === 'SH'); const cand = out.length ? out : sh;
  if (!cand.length) return; startPick(st, FP, `Tres Anillos: Anillo Élfico a recuperar (quedan ${n})`, cand.map((k) => ({ id: k, label: RN[k] })), 'ringsBack', { n }); }
const rangersT = (st) => Object.keys(REG).filter((r) => M.sideUnits(st, r, SH) > 0 && (REG[r].nation === 'N' || REG[r].adj.some((a) => REG[a].nation === 'N')));
const madT = (st) => Object.keys(REG).filter((r) => M.sideUnits(st, r, FP) > 0 && ((REG[r].nation === 'S' && M.isStronghold(r)) || REG[r].adj.some((a) => REG[a].nation === 'S' && M.isStronghold(a))));
export const LOME_CARDS = D.map((d) => ({ id: d[0], side: d[1], deck: d[2], title: d[3] }));
D.forEach((d) => { const key = `a${d[1]}${d[0]}`; if (d[7]) ALT_ID[d[3]] = d[0]; EFFECTS[key] = d[7] ? { table: true, ok: (st, s) => d[5](st, s), run: d[6] } : { ok: d[5], run: d[6] }; CARD_TEXT[key] = { title: d[3], meta: 'LoME', text: d[4] }; });
export function addEvents(st) {
  for (const c of LOME_CARDS) { const dk = st.cards[c.side][c.deck]; if (c.id === 214) { const k = dk.indexOf(3); if (k >= 0) dk.splice(k, 1); } dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, c.id); }
}
// --- ganchos posteriores a cada acción ---
export function afterApply(st, a, s, before) {
  const T = (t) => altOn(st, SH, t);
  // Capitán de la Desesperación: cada dado de Personaje usado (desde la siguiente acción) pasa a la casilla de Caza como Ojo
  if (before.cap && s === SH && a.die !== undefined && st.dice.SH[a.die] && st.dice.SH[a.die].f0 === 'char' && !st.dice.SH[a.die].tok) { st.huntBox.SH = Math.min(5, st.huntBox.SH + 1); evt(st, SH, 'Capitán de la Desesperación: el dado de Personaje usado pasa a la casilla de Caza como Ojo'); }
  if (T('Captain of Despair')) { const f = st.fellowship, r = f.region;
    if (f.guide === 'Gollum' || (a.t === 'declare' && REG[r].settlement && M.isStronghold(r) && M.settlementOwner(st, r) === FP && REG[r].nation && !['S', 'I', 'H'].includes(REG[r].nation))) { discTable(st, SH, 'Captain of Despair'); evt(st, SH, 'Capitán de la Desesperación se descarta'); } }
  if (T("We Won't Go Back") && st.fellowship.guide !== 'Gollum') discTable(st, SH, "We Won't Go Back");
  if (['fmove', 'declare', 'reveal'].includes(a.t) || a.t === 'huntChoice') { const f = st.fellowship; st.gatesWin = T('The Gates are Closed') && !f.hidden && f.mordorStep < 0 && REG[f.region].settlement && M.isStronghold(f.region) && unc(st, f.region) && ['S', 'I', 'H'].includes(REG[f.region].nation) ? st.turn : 0;
    if (st.gatesWin && !st.huntPending && !st.pick && !st.winner) startPick(st, SH, 'Las Puertas están Cerradas: ¿descartarla para robar una loseta de Caza adicional?', [{ id: 'no', label: 'No usarla' }, { id: 'yes', label: 'Descartarla y robar loseta adicional' }], 'gates'); }
}
export function beforeApply(st, a, s) { const dd = a.die !== undefined ? st.dice[s]?.[a.die] : null; if (dd && !dd.f0) dd.f0 = dd.f; return { cap: altOn(st, SH, 'Captain of Despair') }; }
// extra tile de Las Puertas están Cerradas
export function gatesUse(st) { const t = F_().drawTile(st); discTable(st, SH, 'The Gates are Closed'); st.gatesWin = 0;
  if (t.v === 'eye') { evt(st, SH, 'Las Puertas están Cerradas: la loseta adicional muestra un Ojo y se descarta sin efecto'); return; }
  t.reveal = false; F_().resolveTile(st, t, 0, {}); evt(st, SH, 'Las Puertas están Cerradas: loseta de Caza adicional'); }
let FF = null; const F_ = () => FF; export const setF = (f) => { FF = f; };
// Después de tirar dados: La ciencia de los Anillos Élficos
export function afterRoll(st) { if (!altOn(st, SH, 'The Lore of the Elven Rings') || !st.lome?.rolled?.FP?.some((r) => r.f === 'eye') || st.loreUsed === st.turn) return;
  startPick(st, SH, 'La ciencia de los Anillos Élficos (opcional): dado a cambiar', [{ id: 'none', label: 'No cambiar' }, ...st.dice.SH.map((d, i) => ({ id: i, label: `${FACE[d.f] || d.f} (dado ${i + 1})` })).filter((x) => !st.dice.SH[x.id].tok)], 'loreDie'); }
// Descartes forzados por el PL
export function forceActs(st, mine) { const a = [];
  for (const d of mine) { if (d.sp || d.tok) continue;
    if (altOn(st, SH, 'The Gates are Closed') && (d.f === 'will' || (d.f === 'char' && ['Gandalf el Gris', 'Gollum'].includes(st.fellowship.guide)))) a.push({ t: 'forceDiscard', die: d.i, card: 'The Gates are Closed' });
    if (altOn(st, SH, 'The Lore of the Elven Rings')) { if (d.f === 'will') a.push({ t: 'forceDiscard', die: d.i, card: 'The Lore of the Elven Rings' }); else if (st.rings.FP > 0 && !st.ringUsed.FP) a.push({ t: 'forceDiscard', die: d.i, card: 'The Lore of the Elven Rings', ring: true }); } }
  return a; }
export function forceApply(st, a) { discTable(st, SH, a.card); if (a.ring) { st.rings.FP--; st.rings.SH++; st.ringUsed.FP = true; if (st.lome?.rings) { const rg = a.ringName || Object.keys(st.lome.rings).find((k) => st.lome.rings[k] === FP); if (rg) st.lome.rings[rg] = SH; } } evt(st, FP, `Fuerza el descarte de «${a.card}»`); }
export function wwgbOpts(st) { if (!altOn(st, SH, "We Won't Go Back")) return null; const o = [{ id: 'none', label: 'No hacer nada' }, { id: 'self', label: 'Descartar «No volveremos atrás»' }];
  st.cards.SH.hand.forEach((x, i) => { if (x.d === 'char') o.push({ id: String(i), label: `Descartar «${title(SH, x)}» de la mano` }); }); return o; }
