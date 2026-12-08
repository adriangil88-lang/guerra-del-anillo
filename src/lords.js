// Modo Lords of Middle-earth: personajes de PrintSheets (FP Hero / Hero Extra). Entrada con dado + Misión (+1 dado PL, una vez).
import CHARS from './characters.js';
import { REG, FP, SH } from './engine1.js';
import * as M from './engine2.js';
const own = (st, r) => M.settlementOwner(st, r) === FP;
const free = (st, r) => M.settlementOwner(st, r) !== SH;
const war = (st, ...n) => n.every((x) => M.atWar(st, x));
const inComp = (st, n) => st.comp?.[n];
const fpHere = (st, r) => M.sideUnits(st, r, FP) > 0;
// face: 'M' = resultado de Reclutar (Muerte/Alistar), 'W' = Voluntad del Oeste. replace: figura base a sustituir.
export const LORDS = {
  'Théoden': { lvl: 2, lead: 1, face: 'M', model: 'Boromir', place: (st) => war(st, 'R') && free(st, 'Edoras') ? ['Edoras'] : [], quest: (st) => (st.reserves?.R?.e ?? 1) === 0 },
  'Thranduil': { lvl: 2, lead: 1, face: 'M', model: 'Legolas', place: (st) => free(st, 'Reino del Bosque') ? ['Reino del Bosque'] : [], quest: (st) => own(st, 'Dol Guldur') },
  'Bárbol': { lvl: 1, lead: 1, face: 'M', model: 'Gandalf_el_Blanco', place: (st) => Object.keys(st.comp || {}).some((n) => st.comp[n].region === 'Fangorn') ? ['Fangorn'] : [], quest: (st) => own(st, 'Orthanc') },
  'Elessar': { lvl: 3, lead: 1, face: 'W', model: 'Aragorn', replace: 'Aragorn', place: (st) => { const a = inComp(st, 'Aragorn'); return a && REG[a.region].nation === 'G' && REG[a.region].settlement && own(st, a.region) && war(st, 'G') ? [a.region] : []; }, quest: () => true },
  'Elrond': { lvl: 2, lead: 1, face: 'M', model: 'Gandalf_el_Gris', place: (st) => free(st, 'Rivendel') ? ['Rivendel'] : [], quest: (st) => war(st, 'E', 'G', 'R') },
  'Dáin II': { lvl: 1, lead: 2, face: 'M', model: 'Gimli', place: (st) => free(st, 'Erebor') ? ['Erebor'] : [], quest: (st) => own(st, 'Monte Gundabad') || own(st, 'Moria') },
  'Galadriel': { lvl: 0, lead: 1, face: 'M', model: 'Legolas', place: (st) => free(st, 'Lórien') ? ['Lórien'] : [], quest: (st) => st.fellowship.mordorStep >= 0 },
  'Aragorn, Capitán de los Dúnedain': { lvl: 3, lead: 1, face: 'M', model: 'Aragorn', replace: 'Aragorn', place: (st) => inComp(st, 'Aragorn')?.region === 'Bree' ? ['Bree'] : [], quest: (st) => own(st, 'Angmar') },
  'Gimli, Guerrero Enano': { lvl: 2, lead: 1, face: 'M', model: 'Gimli', replace: 'Gimli', place: (st) => inComp(st, 'Gimli')?.region === 'Erebor' ? ['Erebor'] : [], quest: (st) => war(st, 'D') },
  'Boromir, Capitán de la Torre Blanca': { lvl: 2, lead: 1, face: 'M', model: 'Boromir', replace: 'Boromir', place: (st) => inComp(st, 'Boromir')?.region === 'Minas Tirith' ? ['Minas Tirith'] : [], quest: (st) => fpHere(st, 'Osgiliath') },
  'Legolas, Príncipe del Reino del Bosque': { lvl: 2, lead: 1, face: 'M', model: 'Legolas', replace: 'Legolas', place: (st) => inComp(st, 'Legolas')?.region === 'Reino del Bosque' ? ['Reino del Bosque'] : [], quest: null },
};
for (const [n, c] of Object.entries(LORDS)) CHARS.companions[n] = { level: c.lvl, lead: c.lead, lords: true };
export const EXTRA = { 'Glorfindel': { lvl: 5, lead: 1, model: 'Legolas' }, 'Radagast el Pardo': { lvl: 3, lead: 0, model: 'Gandalf_el_Gris' }, 'Magos Azules': { lvl: 3, lead: 1, model: 'Gandalf_el_Blanco' },
  'Merry, Escudero de Rohan': { lvl: 1, lead: 1, model: 'Merry' }, 'Pippin, Guardia de la Ciudadela': { lvl: 1, lead: 1, model: 'Pippin' } };
for (const [n, c] of Object.entries(EXTRA)) CHARS.companions[n] = { level: c.lvl, lead: c.lead, lords: true };
export const lordsModel = (n) => (LORDS[n] ? 'C_' + LORDS[n].model : EXTRA[n] ? 'C_' + EXTRA[n].model : null);
export function lordsEntries(st, die) { // acciones posibles con un dado FP
  if (!(st.lords || st.altEvents) || !st.lordsIn) return [];
  const out = []; const f = die.f;
  for (const [n, c] of Object.entries(LORDS)) {
    if (st.lordsIn[n] || (c.replace && (!st.comp[c.replace] || !(st.heroesUnlocked || st.lords && !st.altEvents)))) continue;
    if (c.face === 'M' ? !(f === 'muster' || f === 'muster_army') : f !== 'will') continue;
    for (const r of c.place(st)) out.push({ t: 'lordEnter', die: die.i, who: n, region: r, replace: c.replace });
  } return out;
}
export function lordsApply(st, a) { st.lordsIn[a.who] = true; if (a.replace) delete st.comp[a.replace]; st.comp[a.who] = { region: a.region }; }
export function lordsQuests(st) { if (!st.lords || !st.lordsIn) return;
  for (const [n, c] of Object.entries(LORDS)) if (st.lordsIn[n] && c.quest && !st.quests['L' + n] && c.quest(st)) { st.quests['L' + n] = true; st.diceCount.FP += 1; st.events.push({ turn: st.turn, side: FP, text: `Misión cumplida (${n}): +1 dado de Acción` }); } }

// Cartas de Caza alternativas (PrintSheets "Hunt cards 1-4"): sustituyen las losetas. v<0 = cura corrupción; x = 1 daño por cada par de Nazgûl.
const HC = (name, n, o) => Array.from({ length: n }, () => ({ name, ...o }));
export const HUNT_CARDS = [].concat(HC('Un viaje tranquilo', 2, { v: 0 }), HC('Espías de la Sombra', 2, { v: 0, reveal: true }), HC('Ataque de lobos', 2, { v: 1 }), HC('Terreno difícil', 2, { v: 0 }),
  HC('Una pesada carga', 2, { v: 1 }), HC('Patrulla de Nazgûl', 2, { v: 1, reveal: true, cond: 'naz' }), HC('Ataque Uruk-Hai', 4, { v: 0 }), HC('Bill Ferny', 2, { v: 0, reveal: true }),
  HC('Ataque de trolls', 1, { v: 3 }), HC('Ataque de Nazgûl', 2, { x: true, reveal: 'naz' }), HC('Ataque de orcos', 3, { v: 2 }), HC('Tumularios', 1, { v: 1, reveal: true, back: true }),
  HC('La Sombra acecha', 1, { v: 1 }), HC('Husmeadores orcos', 1, { v: 2, reveal: true }), HC('Distraídos por la guerra', 1, { v: 0 }), HC('Lembas', 2, { v: 0 }),
  HC('Reino Invisible', 1, { x: true, reveal: true, back: true }), HC('Capa élfica', 1, { v: -1 }), HC('Capturados por los orcos', 1, { v: 3, back: true }), HC('Frasco de Galadriel', 1, { v: -2 }),
  HC('Senda secreta', 1, { v: 0 }), HC('Ataque de gigantes', 1, { v: 4 }));
export function initHuntCards(st) { st.hunt.pool = HUNT_CARDS.filter((c) => !(st.altEvents && c.name === 'Senda secreta')).map((c) => ({ ...c })); st.hunt.used = []; }
export function adaptCard(st, t) { if (!t.name) return t; const n = Object.values(st.nazgul || {}).reduce((a, b) => a + b, 0); const r = { ...t };
  if (t.x) r.v = Math.floor(n / 2); if (t.cond === 'naz' && n < 1) { r.v = 0; r.reveal = false; } if (t.reveal === 'naz') r.reveal = n >= 1;
  if (t.back) st.fellowship.progress = Math.max(0, st.fellowship.progress - 1); return r; }
