// Kings of Middle-earth (oficial Ares, v1.0 2023-08-10). Opción opts.kome. Reglas: data/expansions/src/KoME_rulebook_raw.txt · Cartas: data/expansions/KoME_cards.md
import { FP, SH, REG } from './engine1.js';
import * as M from './engine2.js';
import { rand } from './engine4.js';

// Soberanos: nación, Nivel, Liderazgo, Resistencia a la Sombra, región inicial y de corrupción, condición de despertar
export const SOV = {
  Brand: { nation: 'N', lvl: 1, lead: 1, res: 2, home: 'Valle', cor: 'Valle', title: 'Brand, Rey de Valle' },
  'Dáin': { nation: 'D', lvl: 1, lead: 1, res: 4, home: 'Erebor', cor: 'Erebor', title: 'Dáin Pie de Hierro, Rey bajo la Montaña' },
  Denethor: { nation: 'G', lvl: 1, lead: 1, res: 3, home: 'Minas Tirith', cor: 'Minas Tirith', title: 'Denethor, Senescal de Gondor' },
  'Théoden': { nation: 'R', lvl: 2, lead: 1, res: 3, home: 'Edoras', cor: 'Edoras', title: 'Théoden, Rey de la Marca' },
  Thranduil: { nation: 'E', lvl: 2, lead: 1, res: 4, home: 'Reino del Bosque', cor: 'Reino del Bosque', title: 'Thranduil, Rey del Reino del Bosque' },
};
// Dark Chieftains: nación, Nivel, Liderazgo
export const CHIEF = {
  'La Serpiente Negra': { nation: 'H', lvl: 2, lead: 2 },
  'La Sombra de Mirkwood': { nation: 'S', lvl: 3, lead: 1 },
  'Uglúk': { nation: 'I', lvl: 2, lead: 1 },
};
export const KINGS_TILES = [{ v: 1, king: true }, { v: 2, king: true }];

export function init(st) {
  st.kome = { on: true, sov: {}, fpDie: false, shDie: false, tokens: {}, dismay: 0, chief: {}, attempted: {}, ruler: null };
  for (const [n, s] of Object.entries(SOV)) st.kome.sov[n] = { st: 'idle', tiles: [], region: s.home }; // idle = ni despierto ni corrupto
  for (const n of Object.keys(CHIEF)) st.kome.chief[n] = null; // región si está en juego
  for (const t of KINGS_TILES) st.hunt.pool.push({ ...t });
}
export const on = (st) => !!st.kome?.on;
export const level = (st, n) => st.kome.sov[n].tiles.reduce((a, t) => a + (t.king ? 0 : (t.v === 'eye' ? 0 : t.v)), 0);
export const awake = (st) => Object.keys(SOV).filter((n) => st.kome.sov[n].st === 'awake');
export const corrupted = (st) => Object.keys(SOV).filter((n) => st.kome.sov[n].st === 'corrupt');
export const idle = (st) => Object.keys(SOV).filter((n) => st.kome.sov[n].st === 'idle');
export const chiefsIn = (st) => ['serp', 'mirk', 'ugl'].filter((k) => st.minions?.[k]);
const COMP_NATION = { Legolas: 'E', Gimli: 'D', Boromir: 'G', Brand: 'N', 'Dáin': 'D', Denethor: 'G', 'Théoden': 'R', Thranduil: 'E' };
// Compañero apropiado: icono de esa Nación o icono de Pueblos Libres (Gandalf, Aragorn, Hobbits…)
export const appropriate = (name, nation) => name !== 'Gollum' && (COMP_NATION[name] ? COMP_NATION[name] === nation : true);
export function appropriateAt(st, region, nation) { return Object.keys(st.comp || {}).some((n) => st.comp[n].region === region && !st.comp[n].hf && appropriate(n, nation)); }
// Al activar una Nación o avanzar en el track político: el PL puede descartar al azar una loseta oculta del Soberano (reposo) si hay Compañero apropiado
export function offerRemoval(st, nation) { if (!st.kome?.on || ywd(st)) return; for (const [n, S] of Object.entries(SOV)) { const s = st.kome.sov[n]; if (S.nation === nation && s.st === 'idle' && s.tiles.length && appropriateAt(st, s.region, nation) && !st.kome.yourWelcome) (st.kome.offers ||= []).push(n); } }
export const sovAt = (st, r) => Object.keys(SOV).filter((n) => st.kome.sov[n].region === r && st.kome.sov[n].st !== 'gone');

// Tras la tirada, un resultado de «tile» de Caza: Ojo estándar o ficha Especial se revela y se vuelve a robar (reglas pág. 12)
const isEyeOrSpecial = (t) => t.v === 'eye' || t.stop || t.side || t.once || t.smeagol || t.v === 'die';
function drawForCorruption(st) {
  const h = st.hunt; const pull = () => { if (!h.pool.length) { h.pool = h.used.map((t) => ({ ...t })); h.used = []; } return h.pool.splice(Math.floor(rand(st) * h.pool.length), 1)[0]; };
  return pull();
}
// Intento de Corrupción (pág. 11-12). Devuelve {drawn, kept} con las losetas robadas para que la Sombra elija una (la IA/humano llama a finishCorruption)
export function beginCorruption(st, name, o = {}) {
  const eyes = st.huntBox.SH; const n = Math.min(3, o.keepEye ? eyes : eyes - 1); const drawn = []; // se retira 1 Ojo (salvo carta); se roba un nº de losetas = Ojos restantes (máx 3)
  if (!o.keepEye) st.huntBox.SH--; const revealed = [];
  for (let k = 0; k < n; k++) {
    let t = drawForCorruption(st); let g = 0;
    while (t && isEyeOrSpecial(t) && g++ < 40) { revealed.push(t); st.hunt.pool.push(t); t = drawForCorruption(st); } // se revela y se devuelve sin efecto
    if (!t) break;
    if (t.king) { st.kome.sov[name].tiles.push(t); st.kome.attempted[name] = true; afterAdd(st, name, revealed); for (const d of drawn) st.hunt.pool.push(d); return { king: true, tile: t }; } // Reyes: se añade al instante, no se roba más
    drawn.push(t);
  }
  return { drawn, revealed };
}
export function finishCorruption(st, name, drawn, pickIdx) {
  const keep = drawn[pickIdx]; for (let i = 0; i < drawn.length; i++) if (i !== pickIdx) st.hunt.pool.push(drawn[i]);
  st.kome.sov[name].tiles.push(keep); st.kome.attempted[name] = true; afterAdd(st, name, []);
}
function afterAdd(st, name) { if (level(st, name) >= SOV[name].res) corrupt(st, name); }
export function corrupt(st, name) {
  const s = st.kome.sov[name]; const tiles = s.tiles; let best = -1;
  tiles.forEach((t, i) => { if (t.king) return; const w = (t.v === 'eye' ? 0 : t.v) * 2 + (t.reveal ? 1 : 0); if (best < 0 || w > ((tiles[best].v === 'eye' ? 0 : tiles[best].v) * 2 + (tiles[best].reveal ? 1 : 0))) best = i; });
  tiles.forEach((t, i) => { if (i !== best) st.hunt.pool.push(t); }); // la más alta se descarta (no vuelve); el resto vuelve a la reserva
  s.tiles = []; s.st = 'corrupt'; M.threatsOff(st); s.region = SOV[name].cor; delete st.kome.tokens[name];
  if (name === 'Théoden') st.kome.helmShadow = true; // Abismo de Helm = Fortaleza de Isengard (ver kome_rules)
}
export const ywd = (st) => (st.table?.SH || []).some((c) => c.d === 'char' && c.i === 310);
export function awaken(st, name) {
  const s = st.kome.sov[name]; if (s.st !== 'idle') return false; if (ywd(st) && !M.atWar(st, SOV[name].nation)) return false;
  for (const t of s.tiles) st.hunt.pool.push(t); s.tiles = []; s.st = 'awake'; st.kome.tokens[name] = true; st.kome.fpDieNext = true; return true;
}
export function removeCorruptionTile(st, name, randomly = true) { if (ywd(st)) return false; const s = st.kome.sov[name]; const hid = s.tiles.filter((t) => !t.king); if (!hid.length) return false; const t = hid[Math.floor(rand(st) * hid.length)]; s.tiles.splice(s.tiles.indexOf(t), 1); st.hunt.pool.push(t); return true; }
export function removeCorrupted(st, name) { const s = st.kome.sov[name]; if (s.st !== 'corrupt') return false; s.st = 'gone'; s.region = null; return true; }
// Debilidades de los Soberanos corruptos: el PL no puede reclutar Líderes ni Élites (por dado/ficha; los Eventos sí pueden)
export function recruitBlocked(st, n, r, kind) { if (!st.kome?.on || (kind !== 'l' && kind !== 'e')) return false; const c = (w) => st.kome.sov[w].st === 'corrupt';
  if (n === 'N' && c('Brand')) return true; if (n === 'D' && !st.erebor && c('Dáin') && r === 'Erebor') return true; if (n === 'G' && c('Denethor') && r === 'Minas Tirith') return true;
  if (n === 'R' && c('Théoden')) return true; if (n === 'E' && c('Thranduil') && kind === 'e' && r === 'Reino del Bosque') return true; return false; }
export function eliminate(st, name) { const s = st.kome.sov[name]; if (s.st === 'idle') for (const t of s.tiles) st.hunt.pool.push(t); s.tiles = []; if (s.st !== 'corrupt') { s.st = 'gone'; s.region = null; } }
// Roba y añade 1 loseta de Corrupción a un Soberano (Corvo; sin retirar Ojos). Ojo/Especial: se revela y se vuelve a robar; Reyes: se añade tal cual.
export function addRandomTile(st, name) { const back = []; let t = null, g = 0; while (!t && g++ < 80) { const c = drawForCorruption(st); if (!c) break; if (isEyeOrSpecial(c)) back.push(c); else t = c; }
  for (const b of back) st.hunt.pool.push(b); if (!t) return null; st.kome.sov[name].tiles.push(t); st.kome.attempted[name] = true; afterAdd(st, name); return t; }
// Liderazgo de un Soberano despierto en combate (Théoden: 3 en la primera ronda)
export const sovLead = (st, n, r) => (n === 'Théoden' && st.battle?.r === r && st.battle.rounds === 1 ? 3 : SOV[n].lead);
export function inRegion(st, r) { const out = { awake: [], idle: [], corrupt: [] }; if (!st.kome?.on) return out; for (const n of Object.keys(SOV)) { const s = st.kome.sov[n]; if (s.st === 'awake' && st.comp?.[n]?.region === r) out.awake.push(n); else if (s.st === 'idle' && s.region === r) out.idle.push(n); else if (s.st === 'corrupt' && s.region === r) out.corrupt.push(n); } return out; }
export function awakenHere(st, n, r) { if (st.kome.sov[n].st !== 'idle') return false; awaken(st, n); st.comp[n] = { region: r }; return true; }
export const tileLabel = (t) => (t.king ? `Loseta de Reyes ${t.v} (cuenta 0)` : `Loseta ${t.v === 'eye' ? 'Ojo' : t.v}${t.reveal ? ' · Revelar' : ''}`);
export function returnTile(st, name, idx) { if (ywd(st)) return null; const s = st.kome.sov[name]; const [t] = s.tiles.splice(idx, 1); if (t) st.hunt.pool.push(t); return t; }

// «Marca de la Mano Blanca»: con Théoden corrupto y el Abismo de Helm controlado por la Sombra, cuenta como Fortaleza de Isengard (sigue siendo de Rohan para la victoria)
export const helmShadow = (st, r) => !!st.kome?.on && r === 'Abismo de Helm' && st.kome.sov['Théoden'].st === 'corrupt' && st.control?.[r] === 'SH';
