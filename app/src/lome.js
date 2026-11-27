// Lords of Middle-earth (oficial): dados especiales KEEPER (FP) y LESSER MINION (SH). Reglas: data/lome_rules_raw.txt
// Caras (leídas de las texturas de los dados del mod, TTS): '*' = símbolo «quitar»; 'card' = robar 1 evento de cualquiera de tus mazos; 'balrog' = USE BALROG.
// Iconos: FP Muster=casco, Army=estandarte; SH Muster=garra, Army=figura coronada.
import { FP, SH, roll } from './engine1.js';
import CH from './characters.js';
export const SPECIAL = {
  narya: { s: FP, es: 'Narya (Gandalf el Gris, Guardián de Narya)', faces: ['char', 'eye', 'army', 'muster', 'card', 'event'], keeper: true },
  nenya: { s: FP, es: 'Nenya (Dama Galadriel)', faces: ['eye*', 'card', 'char*', 'muster', 'card', 'event'], keeper: true },
  vilya: { s: FP, es: 'Vilya (Lord Elrond)', faces: ['eye*', 'card', 'army*', 'muster', 'card', 'event'], keeper: true },
  gothmog: { s: SH, es: 'Gothmog (dado de siervo menor)', faces: ['eye*', 'army', 'army*', 'muster', 'muster', 'card'], lesser: true },
  balrog: { s: SH, es: 'Balrog (dado de siervo menor)', faces: ['eye*', 'balrog', 'char*', 'muster', 'balrog', 'card'], lesser: true },
};
export function initLome(st) { st.lome = { on: true, rings: { narya: 'FP', nenya: 'FP', vilya: 'FP' }, smeagolIn: false, inPlay: {}, enterTurn: {}, choose: [], removed: {}, rolled: {}, chosen: {} }; }
// Marca de personaje en juego (lo llaman las reglas de personajes): su dado entra al inicio del turno siguiente
export function setInPlay(st, key, on) { const L = st.lome; if (!L) return; if (on && !L.inPlay[key]) L.enterTurn[key] = st.turn; L.inPlay[key] = !!on; }
const DIE_OF = { elrond: 'vilya', galadriel: 'nenya', balrog: 'balrog', gothmog: 'gothmog' };
// Dados especiales que se tiran este turno
export function specialNames(st, recoveredFromBox) {
  const L = st.lome; const out = { FP: [], SH: [] }; if (!L?.on) return out;
  for (const [ch, die] of Object.entries(DIE_OF)) if (L.inPlay[ch] && !L.removed[die] && st.turn > (L.enterTurn[ch] ?? 0)) out[SPECIAL[die].s].push(die);
  if (L.inPlay.narya && !L.removed.narya && st.fellowship.guide === 'Gandalf el Gris' && (st.turn <= 1 || recoveredFromBox)) out.FP.push('narya');
  return out;
}
export function rollSpecial(st, recoveredFromBox) {
  const L = st.lome; if (!L?.on) return; L.choose = []; L.rolled = {}; const names = specialNames(st, recoveredFromBox);
  for (const s of [FP, SH]) { const res = names[s].map((n) => { const raw = SPECIAL[n].faces[roll(st) - 1]; return { name: n, f: raw.replace('*', ''), x: raw.endsWith('*') }; }); L.rolled[s] = res;
    if (res.length === 1) pick(st, s, 0); else if (res.length > 1) { const eyes = res.map((r, i) => i).filter((i) => res[i].f === 'eye'); L.choose.push({ side: s, opts: eyes.length ? eyes : res.map((r, i) => i), total: st.dice[s].length + res.length }); } }
  // elige primero quien tiró más dados (empate: PL)
  L.choose.sort((a, b) => (b.total - a.total) || (a.side === FP ? -1 : 1));
}
// Aplica la elección del dado especial (los no elegidos se descartan este turno)
export function pick(st, s, idx) {
  const L = st.lome; const r = L.rolled[s][idx]; L.chosen = L.chosen || {}; L.chosen[s] = r; L.rolled[s] = []; 
  if (r.f === 'eye') { st.huntBox.SH = Math.min(5, st.huntBox.SH + 1); st.dice[s].push({ f: 'eye', used: true, sp: r.name, x: r.x }); }
  else st.dice[s].push({ f: r.f, used: false, sp: r.name, x: r.x });
}
export function chooseSpecial(st, idx) { const L = st.lome; const c = L.choose.shift(); const i = c.opts[idx]; pick(st, c.side, i); }
// Fin de turno / recuperación: se quita el dado elegido si lleva símbolo «quitar» en las condiciones de las reglas
export function recoverSpecial(st) { const L = st.lome; if (!L?.on || !L.chosen) return; const wk = L.inPlay.wkBlack || L.inPlay.wkChief; 
  for (const s of [FP, SH]) { const r = L.chosen[s]; if (!r) continue;
    if (SPECIAL[r.name].keeper && r.x && L.inPlay.gandalfWhite) L.removed[r.name] = true;                     // Gandalf Blanco elimina el dado KEEPER con símbolo
    if (SPECIAL[r.name].lesser && r.x && wk) L.removed[r.name] = true; }
  if (L.inPlay.wkBlack) L.removed.gothmog = true;                                                             // Rey Brujo, Capitán Negro: quita a Gothmog
  L.chosen = {}; }

// ---- Sméagol (oficial LoME): 2 losetas en la reserva de Caza; compañero especial siempre Guía, nivel = mayor nivel de los demás compañeros
export const SME = 'Sméagol';
let SME_LV = 0;
CH.companions[SME] = { get level() { return SME_LV; }, lead: 0, smeagol: true };
export function syncSmeagol(st) { const o = st.fellowship.members.filter((m) => m !== SME).map((m) => CH.companions[m]?.level ?? 0); SME_LV = o.length ? Math.max(...o) : 0; }
export function initSmeagol(st) { st.hunt.pool.push({ v: 0, smeagol: true, once: true }, { v: 0, smeagol: true, once: true }); st.lome.smeagolIn = false; st.lome.smeagolGone = false; st.lome.weShallGetIt = false; }
// Efecto al salir la loseta: entra como Guía (daño 0, la loseta sale del juego)
export function smeagolTile(st) { st.smeagolDrawn = true; const f = st.fellowship; if (f.members.includes(SME) || !f.members.length || st.lome.smeagolGone) return false;
  f.members.push(SME); f.guide = SME; st.lome.smeagolIn = true; syncSmeagol(st); return true; }
// Comprobación tras cada acción: eliminado/descartado, único compañero, o declarada en ciudad/fortaleza FP sin conquistar
export function smeagolCheck(st, REGS, owner, isCity, isStr) { const L = st.lome, f = st.fellowship; if (!L?.smeagolIn || L.smeagolGone) return null;
  const inFel = f.members.includes(SME); const msgs = [];
  if (inFel && f.members.length === 1) { f.members = []; f.guide = 'Gollum'; L.smeagolIn = false; L.smeagolGone = true; return 'Sméagol era el único compañero: se convierte en Gollum'; }
  if (inFel && !f.hidden && f.mordorStep < 0 && REGS[f.region]?.settlement && owner(st, f.region) === FP && (isCity(f.region) || isStr(f.region))) { f.members = f.members.filter((m) => m !== SME); }
  if (!f.members.includes(SME)) { L.smeagolIn = false; L.smeagolGone = true; L.weShallGetIt = true; if (f.guide === SME) f.guide = null; return 'Sméagol sale del juego: entra en juego la carta «Lo atraparemos» (We Shall Get It)'; }
  return null; }
