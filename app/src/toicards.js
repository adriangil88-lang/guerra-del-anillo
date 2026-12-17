// The Treason of Isengard (Rafamir v2.86b, expansión no oficial): 18 eventos nuevos (9 PL + 9 Sombra), ids 400+, claves a{FP|SH}{id}.
// Solo entran en los mazos las cartas con efecto implementado (impl) y sus sustituciones; si una carta nueva no se implementa, la original se queda.
import { FP, SH, REG, roll } from './engine1.js';
import * as M from './engine2.js';
import { EFFECTS, CARD_TEXT, place, heal, drawFrom, SP, CHAIN, onTblS, onTblSH, free, recruitNaz } from './cards.js';
import { rand, drawTile, forceHunt } from './engine4.js';
import { ALT_COMBAT_NAME } from './altcombat.js';

export const TI = { ambition: 400, horses: 401, walked: 402, argonath: 403, longbottom: 404, samwise: 405, shot: 406, baruk: 407, ships: 408,
  illnews: 410, misty: 411, badges: 412, gathering: 413, laidbare: 414, slinker: 415, veiling: 416, fool: 417, help: 418 };
const ISENGARD = Object.values(REG).filter((r) => r.nation === 'I' && r.settlement).map((r) => r.name);
const inFel = (st, n) => st.fellowship.members.some((m) => m === n || m.startsWith(n));
const sarumanIn = (st) => !!st.minions?.saruman;
const isengardUnit = (st, r) => !!(st.units[r]?.I && (st.units[r].I.r + st.units[r].I.e) > 0) || (st.kome?.on && st.minions?.ugl === r);
const feR = (st) => st.fellowship.region;
const removeNaz = (st, r) => { st.nazgul[r]--; st.reserves.S.z++; if (st.nazgul[r] <= 0) delete st.nazgul[r]; };

// Sustituir 2 Regulares de Isengard por 2 Élites (Gathering of Orcs and Wolves): elige región (Isengard o Rohan)
const upgradeRegions = (st) => Object.keys(REG).filter((r) => (REG[r].nation === 'I' || REG[r].nation === 'R') && st.units[r]?.I?.r > 0);
CHAIN.tUp = (st, d, id) => { const u = st.units[id]?.I; if (u && u.r > 0 && st.reserves.I.e > 0) { u.r--; u.e++; st.reserves.I.r++; st.reserves.I.e--; }
  d.k--; if (d.k > 0 && st.reserves.I.e > 0) { const o = upgradeRegions(st).map((r) => ({ id: r, label: `${r} (${st.units[r].I.r} Regulares de Isengard)` })); if (o.length) SP(st, SH, `Reunión de Orcos y Lobos: sustituye un Regular de Isengard por una Élite (${d.k})`, o, 'tUp', d); } };

export const TOI = [
  { k: 'longbottom', side: FP, deck: 'char', title: 'Hoja de Longbottom', init: 6, combat: 'Muerte heroica', impl: true,
    text: 'EVENTO: Juégala si Meriadoc o Peregrin están en la Comunidad. Cura 1 punto de Corrupción. Si ambos Hobbits están en la Comunidad, roba una carta de Evento de Personaje. Coloca el dado de Acción usado para jugar esta carta en la Casilla de Caza, como si la Comunidad se hubiera movido. COMBATE "Muerte heroica".',
    ok: (st) => inFel(st, 'Meriadoc') || inFel(st, 'Peregrin') || inFel(st, 'Merry') || inFel(st, 'Pippin'), run: (st) => { heal(st, 1); if ((inFel(st, 'Meriadoc') || inFel(st, 'Merry')) && (inFel(st, 'Peregrin') || inFel(st, 'Pippin'))) drawFrom(st, FP, 'char'); st.huntBox.FP = (st.huntBox.FP || 0) + 1; } },
  { k: 'shot', side: FP, deck: 'char', title: 'Un disparo certero', init: 4, combat: 'Desenvainad juntos', impl: true,
    text: 'EVENTO: Juégala si Legolas está en la Comunidad y un Nazgûl está en la misma región. Tira un dado y elimina a un Nazgûl de la región de la Comunidad con un resultado de 3+. Si aciertas, puedes además ocultar la Comunidad si está revelada. El Rey Brujo no se considera Nazgûl para esta carta. COMBATE "Desenvainad juntos": Juégala si hay un Compañero que no sea Hobbit en la batalla. Tira un dado menos en tu tirada de Combate (mínimo uno) para sumar 2 a todos los dados de tu repetición de Líder.',
    ok: (st) => inFel(st, 'Legolas') && st.nazgul[feR(st)] > 0, run: (st) => { if (roll(st) >= 3) { removeNaz(st, feR(st)); const f = st.fellowship; if (!f.hidden) { f.hidden = true; f.known = f.region; } } } },
  { k: 'gathering', side: SH, deck: 'strat', title: 'Reunión de Orcos y Lobos', init: 8, combat: 'Gran hueste', impl: true,
    text: 'EVENTO: Juégala si Saruman está en juego. Recluta una unidad Regular de Isengard en cada Asentamiento de Isengard. Después sustituye dos Regulares de Isengard en cualquier región de Isengard o Rohan por dos Élites de Isengard. (Sustituye a «Un nuevo poder está apareciendo».) COMBATE "Gran hueste".',
    ok: (st) => sarumanIn(st), run: (st) => { for (const r of ISENGARD) if (M.canRecruitIn(st, 'I', r)) M.recruit(st, 'I', r, 'r'); const o = upgradeRegions(st).map((r) => ({ id: r, label: `${r} (${st.units[r].I.r} Regulares de Isengard)` })); if (o.length && st.reserves.I.e > 0) SP(st, SH, 'Reunión de Orcos y Lobos: sustituye un Regular de Isengard por una Élite (2)', o, 'tUp', { k: 2 }); } },
  { k: 'laidbare', side: SH, deck: 'strat', title: 'Al descubierto ante el Enemigo', init: 3, combat: 'Lucha enconada', impl: true, noKome: true,
    text: 'EVENTO: Juégala si controlas al menos un Baluarte Élfico. Tira tres dados y retira del juego un Anillo Élfico sin usar del PL por cada «6». Si controlas más de un Baluarte Élfico, por cada resultado de 5+. (Sustituye a «Retorno a Valinor».) COMBATE "Lucha enconada".',
    ok: (st) => elvenStrongholds(st) > 0 && st.rings.FP > 0 && !st.lome?.on, run: (st) => { const need = elvenStrongholds(st) > 1 ? 5 : 6; let k = 0; for (let i = 0; i < 3; i++) if (roll(st) >= need) k++; st.rings.FP = Math.max(0, st.rings.FP - k); } },
  { k: 'fool', side: SH, deck: 'char', title: '¡Qué Tuk más tonto!', init: 4, combat: 'Esta es mi hora', impl: true,
    text: 'EVENTO: Juégala si Peregrin está en la Comunidad y ésta está en el paso 1 o más de la Senda de la Comunidad. Roba una loseta de Caza. Si tiene icono «Revelar», revela la Comunidad ignorando cualquier daño de Caza. Si no, descártala sin efecto. COMBATE "Esta es mi hora": Juégala si el Rey Brujo está en la batalla. El jugador PL tira un dado menos en su repetición de Líder (mínimo uno) por cada Nazgûl en la batalla.',
    ok: (st) => (inFel(st, 'Peregrin') || inFel(st, 'Pippin')) && st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0, run: (st) => { const t = drawTile(st); if (t.reveal && st.fellowship.hidden) { st.fellowship.hidden = false; st.fellowship.known = st.fellowship.region; } } },
  { k: 'badges', side: SH, deck: 'char', title: 'Orcos con extrañas insignias', init: 3, combat: 'Miedo a sus amos', impl: false,
    text: 'EVENTO: Juégala si la Comunidad está en una región libre que contiene una unidad de Isengard. Sigue las reglas de una Caza con éxito, salvo que si la loseta muestra el icono «Revelar» (incluida una loseta de Ojo) puedes además mover la Comunidad a una región adyacente tras resolver la Caza. COMBATE "Miedo a sus amos".',
    ok: (st) => st.fellowship.hidden && st.fellowship.mordorStep < 0 && free(st, feR(st), SH) && isengardUnit(st, feR(st)), run: (st) => { const f = st.fellowship; forceHunt(st, { hits: 1, interactive: true, badges: true }); } },
];
const elvenStrongholds = (st) => Object.keys(REG).filter((r) => REG[r].nation === 'E' && M.isStronghold(r) && M.settlementOwner(st, r) === SH).length;

for (const c of TOI) { const id = TI[c.k], key = `a${c.side}${id}`;
  EFFECTS[key] = { ...(c.table ? { table: true } : {}), ok: (st, s) => !!st.toi?.on && c.ok(st, s), ...(c.opts ? { opts: c.opts } : {}), run: c.run };
  CARD_TEXT[key] = { title: c.title, meta: `${c.init}, TT`, text: c.text, toi: true }; ALT_COMBAT_NAME[c.title] = c.combat; }

// Mazos: sustituciones (original → nueva) solo si la nueva está implementada. [lado, mazo, índice original, k nueva]
const REPL = [[FP, 'char', 2, 'ambition'], [FP, 'char', 12, 'baruk'], [FP, 'strat', 23, 'argonath'], [SH, 'char', 0, 'illnews'], [SH, 'char', 15, 'misty'], [SH, 'strat', 17, 'gathering'], [SH, 'strat', 5, 'laidbare']];
const EXTRA = ['horses', 'walked', 'longbottom', 'samwise', 'shot', 'ships', 'badges', 'slinker', 'fool', 'help', 'veiling'];
export function addToiCards(st, opts = {}) {
  const have = (k) => TOI.find((c) => c.k === k && c.impl);
  const put = (c) => { const dk = st.cards[c.side][c.deck]; dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, TI[c.k]); };
  for (const [s, d, i, k] of REPL) { const c = have(k); if (!c) continue; if (k === 'laidbare' && (st.kome?.on)) continue; const dk = st.cards[s][d]; const x = dk.indexOf(i); if (x >= 0) dk.splice(x, 1); put(c); }
  for (const k of EXTRA) { const c = have(k); if (c) put(c); }
}

// Many Eyes in His Service: si la Comunidad está en o adyacente a una región con unidad de Isengard, hay que asignar un dado más a la Caza
export function manyEyes(st) { const r = st.fellowship.region; return [r, ...REG[r].adj].some((x) => isengardUnit(st, x)); }
