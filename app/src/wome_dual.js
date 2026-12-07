// Cartas WoME de doble uso (Evento + Combate). ids 300+ (200-216 son de LoME). Texto de combate vía COMBATE "nombre" (ver combatcards.js).
import { FP, SH, REG, ALT_ID, side } from './engine1.js';
import * as M from './engine2.js';
import * as F from './engine4.js';
import * as W from './wome.js';
import { EFFECTS, CARD_TEXT, drawFrom } from './cards.js';
import { reach } from './wome_act.js';
import { HOOK } from './hook.js';
const fellowshipHidden = (st) => st.fellowship.hidden && st.fellowship.mordorStep < 0;
const fpLead = (st, r) => Object.entries(st.leaders[r] || {}).some(([k, c]) => c > 0 && side(k) === FP) || Object.values(st.comp || {}).some((c) => c.region === r);
const shFigs = (st, r) => ['spiders', 'corsairs', 'dunl'].reduce((a, k) => a + (st.wome.fig[k][r] || 0), 0);
// [id, lado, mazo, título EN, título ES, texto ES, mesa?, ok, run]
export const DUAL = [
  [300, FP, 'char', 'Swift Boats', 'Barcas veloces', 'Juega si la Comunidad está en un Asentamiento PL no conquistado. Mueve la Comunidad sin tirar para la Caza. // COMBATE "Retirada ordenada": antes de retirar las bajas de la tirada de combate y la repetición del líder del oponente, puedes anular un impacto; si lo haces, al final de la ronda debes cesar el ataque (si atacas) o retirarte (si defiendes), si es posible.', false,
    (st) => fellowshipHidden(st) && REG[st.fellowship.region]?.settlement && M.settlementOwner(st, st.fellowship.region) === FP && !st.besieged?.[st.fellowship.region],
    (st) => { HOOK.startPick(st, FP, 'Barcas veloces: región adyacente a la que se mueve la Comunidad (sin Caza)', W.adjN(st, st.fellowship.region, 'fell').map((x) => ({ id: x, label: x })), 'womeDual', { c: 'boats' }); }],
  [301, FP, 'char', 'Premonition of Danger', 'Premonición de peligro', 'Roba tres losetas de Caza. Descarta una definitivamente y devuelve las otras dos a la reserva sin efecto. // COMBATE "Muerte heroica": antes de retirar bajas, puedes eliminar un Líder para anular un impacto, o un Compañero para anular tantos impactos como su Nivel o menos.', false,
    (st) => st.hunt.pool.length >= 3,
    (st) => { const v = []; for (let i = 0; i < 3; i++) v.push(st.hunt.pool.splice(Math.floor(F.rand(st) * st.hunt.pool.length), 1)[0]);
      HOOK.startPick(st, FP, 'Premonición de peligro: loseta a descartar definitivamente (las otras dos vuelven a la reserva)', v.map((t, k) => ({ id: String(k), label: `Loseta ${t.v === 'eye' ? 'Ojo' : t.v}${t.reveal ? ' · Revelar' : ''}${t.smeagol ? ' · Sméagol' : ''}${t.shelob || t.special ? ' · especial' : ''}` })), 'womeDual', { c: 'prem', v }); }],
  [302, FP, 'char', 'Take Someone You Can Trust', 'Lleva a alguien de confianza', 'Juega en la mesa si Meriadoc y Peregrin están en la Comunidad. Tras robar la Sombra una loseta con icono «Revelar», puedes descartar esta carta para ignorar ese efecto; se descarta si alguno deja la Comunidad. // COMBATE "Ataque poderoso": antes de la repetición del líder, renuncia al Liderazgo de un Compañero para cambiar un fallo por un impacto.', true,
    (st) => ['Meriadoc', 'Peregrin'].every((n) => st.fellowship.members.some((m) => m.startsWith(n))), () => {}],
  [303, FP, 'char', 'Majesty and Glory', 'Majestad y gloria', 'Juega en la mesa. Si un Compañero está en una batalla, descártala al inicio para impedir que la Sombra juegue cartas de combate o llame a facciones durante ella. La Sombra puede forzar su descarte con un resultado de Personaje y dos cartas de Evento de la Sombra. // COMBATE "La oscuridad de los Ucornos": si el ejército defensor está en Rohan, Fangorn u Orthanc, la Sombra tira como máximo dos dados.', true, () => true, () => {}],
  [304, FP, 'char', 'The Western Way', 'El Camino del Oeste', 'Juega en la mesa. Cuenta como región adyacente a Puertos Grises y a las costeras de Gondor para mover y separar. Con la Comunidad en Puertos Grises o aquí y el Registro en 0 o 1, está «En el mar»: no se roban losetas de Caza. No puede descartarse. // COMBATE "Desafío audaz": renuncia al Liderazgo de todos los Compañeros para anular la carta de combate de la Sombra.', true, () => true, () => {}],
  [305, FP, 'char', 'Long Battle', 'Larga batalla', 'Elige una región con un Ejército PL con Liderazgo: todas las figuras de facción de la Sombra allí son eliminadas. Roba una carta de Evento. // COMBATE "Ataque imprevisto": antes de la tirada, ataque adicional con tantos dados como tu Liderazgo (máx. 5).', false,
    (st) => st.wome?.on && Object.keys(REG).some((r) => shFigs(st, r) > 0 && fpLead(st, r) && M.sideUnits(st, r, FP) > 0),
    (st) => { const rs = Object.keys(REG).filter((x) => shFigs(st, x) > 0 && fpLead(st, x) && M.sideUnits(st, x, FP) > 0);
      HOOK.startPick(st, FP, 'Larga batalla: región con Ejército PL con Liderazgo donde se eliminan las figuras de facción de la Sombra', rs.map((x) => ({ id: x, label: `${x} (${shFigs(st, x)} figuras)` })), 'womeDual', { c: 'long' }); }],
  [306, SH, 'strat', 'Great Winged Creatures', 'Grandes criaturas aladas', 'Juega si todas las Naciones de la Sombra están «En guerra». Recluta un Nazgûl en cada Ejército de la Sombra con al menos un Nazgûl (salvo el Rey Brujo). // COMBATE "Asalto implacable": antes de la tirada, puedes infligirte hasta dos impactos; suma 1 a todos tus dados por cada impacto.', false,
    (st) => ['S', 'I', 'H'].every((n) => st.pol[n]?.active) && st.reserves.S.z > 0 && Object.values(st.nazgul).some((n) => n > 0),
    (st) => { for (const r of Object.keys(st.nazgul)) if (st.nazgul[r] > 0 && st.reserves.S.z > 0) { st.reserves.S.z--; st.nazgul[r]++; } }],
  [307, SH, 'strat', 'Strongly Guarded', 'Fuertemente custodiada', 'Juega en la mesa. Ninguna Facción PL puede entrar en una región con Fortaleza controlada por la Sombra ni atacar allí a un Ejército de la Sombra, y sus Llamadas a la batalla no se usan allí. La PL puede forzar su descarte con un dado de Voluntad del Oeste, o cualquier dado y un Anillo Élfico. // COMBATE "Lucha enconada": ambos ejércitos suman 2 a todos los dados de la tirada y la repetición del líder.', true, () => true, () => {}],
];
for (const d of DUAL) { const key = `a${d[1]}${d[0]}`; ALT_ID[d[3]] = d[0]; EFFECTS[key] = d[6] ? { table: true, ok: (st) => !(st.table?.[d[1]] || []).some((x) => x.i === d[0]) && d[7](st), run: d[8] } : { ok: d[7], run: d[8] }; CARD_TEXT[key] = { title: d[4], meta: 'Montaraces de la Tierra Media · WoME', text: d[5] }; }
// WoME: se retiran del mazo base las cartas sustituidas por las de las facciones
const REMOVE = { FP: { char: [6, 11, 15, 19, 20, 21] }, SH: { char: [19], strat: [1, 3] } };
export function removeBase(st) { for (const sd of Object.keys(REMOVE)) for (const [dk, ids] of Object.entries(REMOVE[sd])) st.cards[sd][dk] = st.cards[sd][dk].filter((i) => !ids.includes(i)); }
export function addDual(st) { removeBase(st); for (const d of DUAL) { const dk = st.cards[d[1]][d[2]]; dk.splice(Math.floor(F.rand(st) * (dk.length + 1)), 0, d[0]); } }

const prevWD = HOOK.wome; HOOK.wome = (st, cont, data, id) => { if (cont !== 'womeDual') return prevWD(st, cont, data, id);
  if (data.c === 'boats') { F.moveFellowship(st, { to: id, noHunt: true }); }
  else if (data.c === 'prem') { const v = data.v.slice(); const gone = v.splice(+id, 1)[0]; st.hunt.used.push(gone); st.hunt.pool.push(...v); st.hunt.discarded = (st.hunt.discarded || 0) + 1; }
  else if (data.c === 'long') { for (const k of ['spiders', 'corsairs', 'dunl']) W.removeFig(st, k, id, st.wome.fig[k][id] || 0); W.checkFactions(st); drawFrom(st, FP, 'strat') || drawFrom(st, FP, 'char'); } };
