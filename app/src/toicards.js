// The Treason of Isengard (Rafamir v2.86b, expansión no oficial): 18 eventos nuevos (9 PL + 9 Sombra), ids 400+, claves a{FP|SH}{id}.
// Solo entran en los mazos las cartas con efecto implementado (impl) y sus sustituciones; si una carta nueva no se implementa, la original se queda.
import { FP, SH, REG, roll } from './engine1.js';
import * as M from './engine2.js';
import { EFFECTS, CARD_TEXT, place, heal, drawFrom, SP, CHAIN, onTblS, onTblSH, free, recruitNaz } from './cards.js';
import { rand, drawTile, forceHunt } from './engine4.js';
import * as E4 from './engine4.js';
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
  { k: 'badges', side: SH, deck: 'char', title: 'Orcos con extrañas insignias', init: 3, combat: 'Miedo a sus amos', impl: true,
    text: 'EVENTO: Juégala si la Comunidad está en una región libre que contiene una unidad de Isengard. Sigue las reglas de una Caza con éxito, salvo que si la loseta muestra el icono «Revelar» (incluida una loseta de Ojo) puedes además mover la Comunidad a una región adyacente tras resolver la Caza. COMBATE "Miedo a sus amos".',
    ok: (st) => st.fellowship.hidden && st.fellowship.mordorStep < 0 && free(st, feR(st), SH) && isengardUnit(st, feR(st)), run: (st) => { const n0 = st.hunt.used.length; const r = forceHunt(st, { hits: 1, interactive: true }); const t = st.hunt.used.length > n0 ? st.hunt.used[st.hunt.used.length - 1] : null; if (st.winner || !t || !(t.reveal || t.v === 'eye')) return; st.toi.badgesPend = true; if (r?.pending) return; CHAIN.tBadges(st, {}, 'ask'); } },
];
const elvenStrongholds = (st) => Object.keys(REG).filter((r) => REG[r].nation === 'E' && M.isStronghold(r) && M.settlementOwner(st, r) === SH).length;

const onFP = (st, i) => onTblS(st, 'char', i), onSH = (st, i) => onTblSH(st, 'char', i);
const TABLE = [
  { k: 'baruk', side: FP, deck: 'char', title: '¡Baruk Khazâd!', init: 4, combat: 'Ataque poderoso', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Juégala si Gimli está en la Comunidad. Tras robar la Sombra una loseta de Caza, puedes descartar «¡Baruk Khazâd!» para reducir en 1 el daño de la Caza (mínimo 0). El daño restante se afronta con normalidad, salvo que puedes tomar a Gimli como baja en vez de un Compañero al azar. Descártala si Gimli deja la Comunidad. (Sustituye a «Hacha y Arco».) COMBATE "Ataque poderoso".',
    ok: (st) => inFel(st, 'Gimli') && !onFP(st, TI.baruk), run: () => {} },
  { k: 'samwise', side: FP, deck: 'char', title: 'Samwise el Valeroso', init: 4, combat: 'La hora de los Hobbits', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Juégala si Gollum es el Guía. Tras robar la Sombra una loseta de Caza con icono «Alto», puedes descartar «Samwise el Valeroso» para ignorar los efectos del icono «Alto». COMBATE "La hora de los Hobbits": Juégala si hay un Hobbit en la batalla. Suma 1 a todos los dados de tu repetición de Líder.',
    ok: (st) => st.fellowship.guide === 'Gollum' && !onFP(st, TI.samwise), run: () => {} },
  { k: 'ambition', side: FP, deck: 'char', title: 'La ambición de Saruman', init: 6, combat: 'Muerte heroica', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Juégala si Saruman está en juego. En la Asignación de Caza, si la Comunidad está en o adyacente a una región con una unidad de Isengard, los dados que la Sombra coloque en la Casilla de Caza deben incluir el dado Orthanc. Además, tras robar la Sombra una loseta de Caza, puedes descartar esta carta para ignorar el icono «Revelar» de una loseta numerada estándar si la Comunidad está en una región con una unidad de Isengard. (Sustituye a «Espejo de Galadriel».) COMBATE "Muerte heroica".',
    ok: (st) => sarumanIn(st) && !onFP(st, TI.ambition), run: () => {} },
  { k: 'argonath', side: FP, deck: 'strat', title: 'Del Argonath al mar', init: 6, combat: 'Muro de escudos', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Juégala si Minas Tirith no está conquistada ni asediada. Recluta una unidad Regular de Gondor en el Bosque de Druadan, Osgiliath y Pelargir. Mientras esté en juego, la Sombra no puede mover un Ejército a esas regiones ni atacarlas salvo que contenga un Sirviente. La Sombra puede forzar su descarte con cualquier resultado de dado y descartando una carta de Evento de Estrategia de su mano. (Sustituye a «Montaraces de Faramir».) COMBATE "Muro de escudos".',
    ok: (st) => M.settlementOwner(st, 'Minas Tirith') === FP && !st.besieged['Minas Tirith'] && !onTblS(st, 'strat', TI.argonath), run: (st) => { for (const r of ARGONATH) place(st, 'G', r, 'r'); } },
  { k: 'illnews', side: SH, deck: 'char', title: 'Malas noticias son mal huésped', init: 3, combat: 'Hedor repelente', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Juégala si Isengard y Sauron están «En Guerra». Los Compañeros no pueden terminar su movimiento en una Ciudad o Fortaleza sin conquistar de una Nación PL que no esté «En Guerra», salvo que se muevan con una carta de Evento o con un Ejército. Retrocede un paso a una Nación pasiva en el Marcador Político. Debes descartarla si la Comunidad se declara en una Fortaleza PL sin conquistar o si un Sirviente o Gríma es eliminado. (Sustituye a «Lengua de Serpiente».) COMBATE "Hedor repelente".',
    ok: (st) => M.atWar(st, 'I') && M.atWar(st, 'S') && !onSH(st, TI.illnews), run: (st) => { const o = ['E', 'D', 'N', 'R', 'G'].filter((n) => !st.pol[n].active && st.pol[n].step < 3 && !M.atWar(st, n)); st.toi.minCount = minionCount(st); if (o.length === 1) CHAIN.tBack(st, {}, o[0]); else if (o.length) SP(st, SH, 'Malas noticias: elige una Nación pasiva que retroceda un paso', o.map((n) => ({ id: n, label: n })), 'tBack', {}); } },
  { k: 'ships', side: FP, deck: 'char', title: 'Donde yacen las naves grises', init: 4, combat: 'Desenvainad juntos', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Trata a Dol Amroth y Lamedon como regiones adyacentes a Puertos Grises para el movimiento de la Comunidad. Si Puertos Grises está conquistado o asediado por un Ejército de la Sombra cuando la Comunidad sale o pasa por allí al declararse o revelarse, la Sombra roba una loseta de Caza y sigue las reglas de una Caza con éxito. La Sombra no puede descartar esta carta de ninguna forma. COMBATE "Desenvainad juntos".',
    ok: (st) => !onFP(st, TI.ships) && !st.wome?.on, run: () => {} },
  { k: 'misty', side: SH, deck: 'char', title: 'Los pasos se cierran en la niebla', init: 4, combat: 'Son terribles', impl: true, table: true,
    text: 'EVENTO (sobre la mesa): Sustituye a Bandadas de Crebain. Si la Comunidad entra, sale o atraviesa Paso Alto al declararse o revelarse, puedes descartar esta carta para robar una loseta de Caza extra. Si muestra Ojo, elimina un Compañero al azar e ignora «Revelar»; si no, sigue las reglas de una Caza con éxito. Si cae un Hobbit, +1 Corrupción. COMBATE "Son terribles".',
    ok: (st) => !onSH(st, TI.misty), run: () => {} },
  { k: 'horses', side: FP, deck: 'char', title: 'Caballos de la Marca', init: 6, combat: 'Golpe mortal', impl: true,
    text: 'EVENTO: Juégala si la Comunidad (oculta) está en un Asentamiento de Rohan. Mueve la Comunidad una región como en un movimiento normal; si Rohan está Activa no se hace tirada de Caza. COMBATE "Golpe mortal". (Variante «separar Compañeros +2 regiones»: no implementada.)',
    ok: (st) => st.fellowship.hidden && st.fellowship.mordorStep < 0 && REG[feR(st)].nation === 'R' && !!REG[feR(st)].settlement && REG[feR(st)].settlement !== 'fort' && st.fellowship.members.length > 0,
    run: (st) => { const f = st.fellowship; const o = REG[f.region].adj.filter((r) => !(M.settlementOwner(st, r) === SH && REG[r].settlement && M.sideUnits(st, r, SH) > 0)).map((r) => ({ id: r, label: `Mover la Comunidad a ${r}` })); if (o.length) SP(st, FP, 'Caballos de la Marca: ¿adónde se mueve la Comunidad?', o, 'tHorses', {}); } },
  { k: 'slinker', side: SH, deck: 'char', title: 'Escurridizo y Apestoso', init: 3, combat: 'Uno para el Señor Oscuro', impl: true,
    text: 'EVENTO: Juégala si la Comunidad está en el paso 1 o más de la Senda de la Comunidad. La loseta «Gollum» entra en juego: añádela a la Reserva de Caza. COMBATE "Uno para el Señor Oscuro".',
    ok: (st) => st.fellowship.progress >= 1 && !st.toi?.gangrelAdded && !st.toi?.gangrel, run: (st) => { st.hunt.pool.push({ gangrel: true, v: 0 }); st.toi.gangrelAdded = true; } },
  { k: 'help', side: SH, deck: 'char', title: 'Podríamos ayudarnos nosotros mismos', init: 4, combat: 'Esta es mi hora', impl: true,
    text: 'EVENTO: Juégala si la Comunidad está en el paso 1 o más. Tira 3 dados (+1 a cada uno si Gollum es el Guía o la Criatura está en juego); roba una loseta de Caza por cada 6; puedes descartar las que no sean Ojo; por cada 1 sin modificar el jugador PL puede robar una loseta y hacer lo mismo. Las no descartadas vuelven a la Reserva de Caza. (Elige el bando que roba cada loseta.)',
    ok: (st) => st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0, run: (st) => { const f = st.fellowship; const b = (f.guide === 'Gollum' || st.toi?.gangrel) ? 1 : 0; let sixes = 0, ones = 0; for (let i = 0; i < 3; i++) { const d = roll(st); if (d === 1) ones++; if (Math.min(6, d + b) === 6 || d === 6) sixes++; }
      const q = [...Array(sixes).fill(SH), ...Array(ones).fill(FP)]; CHAIN.tHelp(st, { q }, 'next'); } },
];
const ARGONATH = ['Bosque de Druadan', 'Osgiliath', 'Pelargir'];
const minionCount = (st) => Object.keys(st.minions || {}).filter((k) => st.minions[k]).length;
CHAIN.tBadges = (st, d, id) => { const f = st.fellowship; if (id === 'ask') { st.toi.badgesPend = false; const o = REG[f.region].adj.filter((r) => !(st.fellowship.members.length === 0)).map((r) => ({ id: r, label: `Mover la Comunidad a ${r}` })); o.push({ id: '-', label: 'No mover la Comunidad' }); SP(st, SH, 'Orcos con extrañas insignias: ¿mover la Comunidad a una región adyacente?', o, 'tBadges', {}); return; }
  if (id !== '-' && REG[f.region].adj.includes(id)) { f.region = id; if (!f.hidden) f.known = id; } };
CHAIN.tBack = (st, d, id) => { st.pol[id].step = Math.min(3, st.pol[id].step + 1); };
TOI.push(...TABLE);
export function upkeep(st, a) { if (!st.toi?.on) return; if (a?.t === 'playCard' && st.comp?.Treebeard && a.card && a.card.d === 'char' && [6, 19, 21].includes(a.card.i) && (() => { const t = st.cards.FP.discard.at(-1); return t && t.d === 'char' && t.i === a.card.i; })()) st.toi.roused = true; /* Roused: Nivel 2 tras jugar «Los Ents despiertan» */ grimaFate(st); gangrelUpkeep(st);
  { const t = st.toi, sh = M.settlementOwner(st, 'Edoras') === SH; if (t.eowyn && sh) { t.eowyn = false; t.eowynLost = true; } else if (t.eowynLost && !sh && M.sideUnits(st, 'Edoras', FP) > 0) { t.eowyn = true; t.eowynLost = false; } } // Éowyn cae con Edoras y vuelve al recuperarla
  const T = st.table; if (!T) return; const drop = (s, d, i) => { const k = (T[s] || []).findIndex((x) => x.d === d && x.i === i); if (k >= 0) st.cards[s].discard.push(T[s].splice(k, 1)[0]); };
  if (!inFel(st, 'Gimli')) drop(FP, 'char', TI.baruk);
  if (st.fellowship.guide !== 'Gollum' && (T.FP || []).some((x) => x.d === 'char' && x.i === TI.samwise)) { /* Samwise sigue en mesa; solo se usa con Gollum de Guía */ }
  if (onSH(st, TI.illnews)) { const f = st.fellowship, rg = REG[f.region]; const mc = minionCount(st); if (mc < (st.toi.minCount ?? mc)) drop(SH, 'char', TI.illnews); else st.toi.minCount = mc;
    if (a?.t === 'declare' && rg.nation && ['B'].includes(rg.settlement) && M.settlementOwner(st, f.region) === FP && ['E', 'D', 'N', 'R', 'G'].includes(rg.nation)) drop(SH, 'char', TI.illnews); }
}
// Un Sirviente eliminado por la Sombra reduce st.toi.minCount (ver upkeep); Ill News se comprueba también al eliminarse
export const argonathBlocks = (st, r, to) => onTblS(st, 'strat', TI.argonath) && ARGONATH.includes(to) && !Object.keys(st.minions || {}).some((k) => st.minions[k] === r);
export const illNewsBlocks = (st, to) => { if (!onSH(st, TI.illnews)) return false; const rg = REG[to]; const n = rg.nation; return !!(n && ['E', 'D', 'N', 'R', 'G'].includes(n) && ['C', 'B'].includes(rg.settlement) && !M.atWar(st, n) && M.settlementOwner(st, to) === FP); };

for (const c of TOI) { const id = TI[c.k], key = `a${c.side}${id}`;
  EFFECTS[key] = { ...(c.table ? { table: true } : {}), ok: (st, s) => !!st.toi?.on && c.ok(st, s), ...(c.opts ? { opts: c.opts } : {}), run: c.run };
  CARD_TEXT[key] = { title: c.title, meta: `${c.init}, TT`, text: c.text, toi: true }; ALT_COMBAT_NAME[c.title] = c.combat; }

// Mazos: sustituciones (original → nueva) solo si la nueva está implementada. [lado, mazo, índice original, k nueva]
const REPL = [[FP, 'char', 2, 'ambition'], [FP, 'char', 12, 'baruk'], [FP, 'strat', 23, 'argonath'], [SH, 'char', 0, 'illnews'], [SH, 'char', 15, 'misty'], [SH, 'strat', 17, 'gathering'], [SH, 'strat', 5, 'laidbare']];
const EXTRA = ['horses', 'walked', 'longbottom', 'samwise', 'shot', 'ships', 'badges', 'slinker', 'fool', 'help', 'veiling'];
// Gollum, Criatura Gangrel: Slinker (mueve al aparecer la Comunidad) y Nice master (se retira)
function gangrelUpkeep(st) { const g = st.toi.gangrel, f = st.fellowship; const wasH = st.toi.prevHidden; st.toi.prevHidden = f.hidden; if (!g) return;
  if (f.mordorStep >= 0 || f.guide === 'Gollum' || f.guide === 'Sméagol') { st.hunt.pool.push(g.tile); st.toi.gangrel = null; st.toi.gangrelAdded = false; return; }
  if (wasH && !f.hidden && f.region !== g.region) { const rg = REG[f.region]; if (!(rg.settlement && ['C', 'B'].includes(rg.settlement) && M.settlementOwner(st, f.region) === FP && (rg.nation && ['E', 'D', 'N', 'R', 'G'].includes(rg.nation)))) g.region = f.region; } }
// Gríma, Falso Consejero + Unwholesome Whispering
export const GRIMA_LOCS = [['Meduseld', 'Meduseld (Consejos Cobardes): Rohan pasiva solo avanza 1 paso con Voluntad del Oeste o Evento'], ['Edoras', 'Edoras (Voluntad del Rey Théoden): sin dados de Ejército para sacar tropas de Rohan de Edoras'], ['Orthanc', 'Orthanc (Hechizos de Saruman): con Saruman en juego, sin cartas de Combate en la 1.ª ronda de una batalla en Rohan (salvo Compañero)']];
export const grimaOn = (st) => !!st.toi?.grima?.on;
export function setupGrima(st) { st.toi.grima = { on: true, loc: null, at: null }; for (const r of ['Tierras Brunas del Norte', 'Tierras Brunas del Sur']) { const u = st.units[r]?.I; if (u && u.r > 0) { st.reserves.I.r += u.r; u.r = 0; if (!u.e) delete st.units[r].I; } } }
export function grimaChoose(st) { st.toi.grimaChoose = grimaOn(st) && !!st.toi.grima.on && !st.toi.grima.fate; }
export const grimaBlocksPol = (st, die) => grimaOn(st) && st.toi.grima.loc === 'Meduseld' && st.pol.R.active === false && st.pol.R.step > 0 && die.f !== 'will';
export const grimaBlocksArmy = (st, r) => grimaOn(st) && st.toi.grima.loc === 'Edoras' && r === 'Edoras' && (st.units.Edoras?.R?.r || 0) + (st.units.Edoras?.R?.e || 0) > 0;
export const grimaBlocksCombat = (st, r) => grimaOn(st) && st.toi.grima.loc === 'Orthanc' && !!st.minions?.saruman && REG[r]?.nation === 'R';
export function grimaFate(st) { const g = st.toi?.grima; if (!g?.on || g.fate || !M.atWar(st, 'R')) return;
  g.fate = true; st.toi.grimaChoose = false; g.loc = null;
  if (M.settlementOwner(st, 'Edoras') === SH) { g.at = 'Edoras'; g.on = false; st.toi.grimaAt = 'Edoras'; return; } // The Promised Price: Gríma pasa a Edoras (no es Lacayo)
  g.on = false; st.toi.eowyn = true; // Westu Théoden hál
  const o = [{ id: 'rec', label: 'Reclutar 1 Regular y 1 Líder de Rohan en Edoras' }, { id: 'disc', label: 'La Sombra descarta al azar 1 carta de su mano' }];
  if (!(st.reserves.R.r > 0 || st.leaders && (st.reserves.R.l || 0) > 0)) CHAIN.tFate(st, {}, 'disc'); else SP(st, FP, 'Westu Théoden hál: Gríma huye y Éowyn entra en Edoras', o, 'tFate', {}); }
CHAIN.tFate = (st, d, id) => { if (id === 'rec') { if (st.reserves.R.r > 0) M.recruit(st, 'R', 'Edoras', 'r'); if ((st.reserves.R.l || 0) > 0) M.recruit(st, 'R', 'Edoras', 'l'); } else { const h = st.cards.SH.hand; if (h.length) { const k = Math.floor(rand(st) * h.length); st.cards.SH.discard.push(h.splice(k, 1)[0]); } } };
export function addToiCards(st, opts = {}) {
  setupGrima(st);
  const have = (k) => TOI.find((c) => c.k === k && c.impl);
  const put = (c) => { const dk = st.cards[c.side][c.deck]; dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, TI[c.k]); };
  for (const [s, d, i, k] of REPL) { const c = have(k); if (!c) continue; if (k === 'laidbare' && (st.kome?.on)) continue; const dk = st.cards[s][d]; const x = dk.indexOf(i); if (x >= 0) dk.splice(x, 1); put(c); }
  for (const k of EXTRA) { const c = have(k); if (c) put(c); }
}

// Many Eyes in His Service: si la Comunidad está en o adyacente a una región con unidad de Isengard, hay que asignar un dado más a la Caza
export function manyEyes(st) { const r = st.fellowship.region; return [r, ...REG[r].adj].some((x) => isengardUnit(st, x)); }

// Tras declarar la Comunidad: efectos de «Donde yacen las naves grises» y comprobación de «Malas noticias»
const pathRegions = (st, from, to, max) => { if (from === to) return [from]; const prev = { [from]: null }; const q = [from]; while (q.length) { const x = q.shift(); if (x === to) break; for (const y of REG[x].adj) if (!(y in prev)) { prev[y] = x; q.push(y); } } const out = []; for (let x = to; x != null; x = prev[x]) out.unshift(x); return out; };
export function afterDeclare(st, from, to) { if (!st.toi?.on || !from) return;
  if (onSH(st, TI.misty) && pathRegions(st, from, to).includes('Paso Alto')) SP(st, SH, 'Los pasos se cierran en la niebla: ¿descartar la carta para robar una loseta de Caza extra?', [{ id: 'si', label: 'Sí, robar loseta' }, { id: 'no', label: 'No' }], 'tMisty', {});
  if (onTblS(st, 'char', TI.ships)) { const path = pathRegions(st, from, to), gh = 'Puertos Grises';
    if ((path.slice(0, -1).includes(gh)) && (M.settlementOwner(st, gh) === SH || (st.besieged?.[gh] && M.sideUnits(st, gh, SH) > 0))) forceHunt(st, { hits: 1, interactive: true }); } }
CHAIN.tHelp = (st, d, id) => { // id: 'next' | 'disc' | 'keep' (sobre la loseta d.tile)
  if (id === 'disc' && d.tile) d.tile = null; else if (d.tile) { st.hunt.used = st.hunt.used.filter((x) => x !== d.tile); st.hunt.pool.push(d.tile); d.tile = null; } // las no descartadas vuelven a la Reserva
  while (d.q.length) { const side = d.q.shift(); const t = drawTile(st); d.tile = t; if (t.v === 'eye') { st.hunt.used = st.hunt.used.filter((x) => x !== t); st.hunt.pool.push(t); d.tile = null; continue; } // Ojo no se puede descartar
    SP(st, side, `Podríamos ayudarnos: loseta de Caza (${t.v}${t.reveal ? ', Revelar' : ''}). ¿Descartarla?`, [{ id: 'disc', label: 'Descartar' }, { id: 'keep', label: 'Devolver a la Reserva' }], 'tHelp', d); return; } };
CHAIN.tHorses = (st, d, id) => { if (!REG[st.fellowship.region].adj.includes(id)) return; E4.moveFellowship(st, { to: id, noHunt: !!st.pol.R.active, interactive: true }); };
CHAIN.tMisty = (st, d, id) => { if (id !== 'si') return; const T = st.table?.SH || []; const k = T.findIndex((x) => x.d === 'char' && x.i === TI.misty); if (k < 0) return; st.cards.SH.discard.push(T.splice(k, 1)[0]);
  const t = drawTile(st), f = st.fellowship;
  if (t.v === 'eye') { if (f.members.length) { const m = f.members[Math.floor(rand(st) * f.members.length)]; f.members = f.members.filter((x) => x !== m); if (st.comp?.[m]) delete st.comp[m]; if (f.guide === m) f.guide = f.members[0] || null; if (['Frodo', 'Sam', 'Samwise', 'Merry', 'Meriadoc', 'Pippin', 'Peregrin'].some((h) => m.startsWith(h))) f.corruption += 1; if (f.corruption >= 12) st.winner = { side: SH, how: 'corruption' }; } }
  else E4.finishHunt(st, t, { hits: 1, dice: [], level: 0 }, {}, null); };
export const ambitionForces = (st) => !!st.toi?.on && onTblS(st, 'char', TI.ambition) && manyEyes(st);
