// Pruebas dirigidas de cartas que el autojuego casi nunca puede jugar
import { newMatch } from '../src/game.js';
import * as C from '../src/cards.js';
import * as M from '../src/engine2.js';
import { FP, SH, REG as await_REG } from '../src/engine1.js';
const mk = () => newMatch({ seed: 7, humans: [] });
let ok = 0, bad = 0; const T = (n, f) => { try { const r = f(); if (r === false) { bad++; console.log('FALLA', n); } else { ok++; console.log('ok   ', n); } } catch (e) { bad++; console.log('ERROR', n, e.message); } };
T('ePL21 El Rey es Descubierto', () => { const st = mk(); st.comp.Aragorn = { region: 'Rivendel' }; const r = 'Minas Morgul'; st.units[r] = {}; const z0 = st.reserves.S.z; if (!C.EFFECTS.ePL21.ok(st)) return false; C.EFFECTS.ePL21.run(st, SH); return (st.units[r].S?.r === 5) && (st.nazgul[r] === 1 || st.reserves.S.z < z0); });
T('cPL1 Grond', () => { const st = mk(); st.minions = { ...(st.minions || {}), rey: 'Minas Tirith' }; st.besieged['Minas Tirith'] = { def: FP }; st.units['Minas Tirith'] = { G: { r: 4, e: 0 }, S: { r: 3, e: 2 } }; if (!C.EFFECTS.cPL1.ok(st)) return false; const g0 = M.sideUnits(st, 'Minas Tirith', FP); C.EFFECTS.cPL1.run(st, SH); return M.sideUnits(st, 'Minas Tirith', FP) <= g0; });
T('eSH11 La Última Batalla (mesa)', () => { const st = mk(); const rg = Object.keys(await_REG).find((r) => !(await_REG[r].nation) && await_REG[r].adj.length > 2); st.comp.Aragorn = { region: rg }; st.units[rg] = { R: { r: 2, e: 0 } }; return typeof C.EFFECTS.eSH11.ok(st) === 'boolean'; });
T('cPL3 El Balrog de Moria', () => { const st = mk(); st.fellowship.region = 'Moria'; st.fellowship.hidden = false; st.fellowship.mordorStep = -1; if (!C.EFFECTS.cPL3.ok(st)) return false; C.EFFECTS.cPL3.run(st, SH); return true; });
for (const k of ['cSH6', 'cSH21']) T(k + ' ' + C.CARD_TEXT[k].title, () => { const st = mk(); st.whiteIn = true; st.comp.Gandalf = { region: 'Fangorn' }; st.units.Orthanc = { I: { r: 3, e: 1 } }; if (!C.EFFECTS[k].ok(st)) return false; C.EFFECTS[k].run(st, FP); return true; });
import * as LE from '../src/lome_events.js';
T('aFP201 Tres Anillos: elegir Anillo', () => { const st = mk(); st.lome = { on: true, rings: { narya: 'out', nenya: 'out', vilya: 'FP' }, inPlay: {}, rolled: {} }; st.rings = { FP: 1, SH: 0 }; st.pick = null; LE.startPick(st, FP, 't', [{ id: 'narya' }, { id: 'nenya' }], 'ringsBack', { n: 1 }); if (!st.pick) return false; LE.pickDone(st, 'nenya'); return st.lome.rings.nenya === 'FP' && st.lome.rings.narya === 'out'; });
import { EFF as WEFF } from '../src/wome_fx.js';
import * as WM from '../src/wome.js';
T('WoME Servants of Sauron: elegir carta', () => { const st = newMatch({ seed: 9, humans: [], wome: true }); const n0 = st.wome.hand.SH.length, d0 = st.wome.deck.SH.length; WEFF['Servants of Sauron'].run(st, SH); if (!st.pick || st.pick.opts.length !== 3) return false; LE.pickDone(st, '1'); return st.wome.hand.SH.length === n0 + 1 && !st.pick && st.wome.deck.SH.length >= d0 - 1; });
T('WoME By Chance: carta y orden', () => { const st = newMatch({ seed: 9, humans: [], wome: true }); const n0 = st.wome.hand.FP.length; WEFF['By Chance or by Foresight'].run(st, FP); if (!st.pick) return false; LE.pickDone(st, '0'); if (!st.pick || st.pick.opts.length !== 4) return false; const d = st.wome.deck.FP.length; LE.pickDone(st, 'T1'); return st.wome.hand.FP.length === n0 + 1 && st.wome.deck.FP.length === d + 2; });
console.log(`${ok} ok, ${bad} fallos`);
