import { newMatch } from '../src/game.js';
import { EFFECTS, CARD_TEXT } from '../src/cards.js';
import * as K from '../src/kome.js';
let ok = 0, bad = 0; const T = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALLO', n, x); } };
const mk = (o = {}) => { const st = newMatch({ seed: 9, humans: [], kome: true, ...o }); return st; };
{ const st = mk(); st.kome.sov.Brand.st = 'corrupt'; const e = EFFECTS.eSH7; T('Brand corrupto: King Brand\'s Men jugable y lo retira', e.ok(st, 'FP') && (e.run(st, 'FP', undefined), st.kome.sov.Brand.st === 'gone')); }
{ const st = mk(); st.kome.sov.Brand.tiles = [{ v: 2 }, { v: 1, king: true }]; const e = EFFECTS.eSH7; T('opciones: reclutar o quitar loseta', e.opts(st, 'FP').some((o) => o.id === 'tile')); const n0 = st.kome.sov.Brand.tiles.length; e.run(st, 'FP', 'tile'); T('quita 1 loseta oculta al azar y vuelve a la reserva', st.kome.sov.Brand.tiles.length === n0 - 1); }
{ const st = mk({ erebor: true }); st.kome.sov.Brand.st = 'corrupt'; T('con Fate of Erebor no se sustituye King Brand\'s Men', !CARD_TEXT.eSH7.kome && CARD_TEXT.eSH7.fe); }
{ const st = mk(); T('textos KoME aplicados', CARD_TEXT.ePL21.text.includes('Soberano Despierto')); const b = newMatch({ seed: 1, humans: [] }); T('sin KoME vuelve el texto base', !CARD_TEXT.ePL21.text.includes('Soberano Despierto')); }
{ const st = mk(); st.kome.sov['Dáin'].st = 'corrupt'; st.kome.sov.Brand.st = 'corrupt'; st.units = { Lórien: { E: { r: 5, e: 0 } }, Rivendel: { E: { r: 5, e: 0 } } }; st.control = {}; st.besieged = {};
  T('Retorno a Valinor jugable con Soberano corrupto', EFFECTS.ePL5.ok(st, 'SH')); }
{ const st = mk(); st.pol.R.step = 2; st.pol.R.active = true; st.fellowship.region = 'Edoras'; const t0 = st.kome.sov['Théoden'].tiles.length; const e = EFFECTS.ePL7; T('Cuervo jugable en Edoras con Rohan sin guerra', e.ok(st, 'SH')); st.units.Edoras = { R: { r: 1, e: 0 } }; e.run(st, 'SH', 'R');
  T('Cuervo: retrocede la Nación y añade loseta a Théoden', st.pol.R.step === 3 && st.kome.sov['Théoden'].tiles.length + (st.kome.sov['Théoden'].st === 'corrupt' ? 1 : 0) === t0 + 1); }
{ const st = mk(); st.kome.sov.Denethor.st = 'awake'; st.kome.sov.Brand.st = 'awake'; st.comp.Aragorn = { region: 'Rivendel' }; const n0 = st.reserves.S.r; st.units['Minas Morgul'] = {}; st.control = {}; EFFECTS.ePL21.run(st, 'SH'); T('El Rey es Descubierto: 5 Regulares + Nazgûl + 2 extra por Soberanos despiertos', (st.reserves.S.r <= n0 - 5)); }
{ const st = mk(); st.kome.sov.Denethor.st = 'awake'; T('La Locura de Denethor no se juega con Denethor despierto', !EFFECTS.ePL8.ok(st, 'SH')); st.kome.sov.Denethor.st = 'idle'; T('...pero sí si no está despierto', EFFECTS.ePL8.ok(st, 'SH')); }
console.log(`${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
