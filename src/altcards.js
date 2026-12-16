// Eventos alternativos (PrintSheets Lords of Middle-earth). Opción 'altEvents'. Solo las cartas con efecto implementado entran en el mazo; sin su carta de combate.
import { FP, SH, REG, ALT_ID, altOn, side } from './engine1.js';
import * as M from './engine2.js';
import { EFFECTS, CARD_TEXT, place, best, heal, ownedFree } from './cards.js';
import { rand } from './engine4.js';
import { applyHits } from './engine3.js';
import { REG as RG } from './engine1.js';
import CHARS from './characters.js';
import { EXTRA } from './lords.js';
import { HOOK } from './hook.js';
import * as WM from './wome.js';
import { grantFree } from './lome_events.js';
import { cardKey } from './cards.js';
import * as GL from './gollum.js';
const both = (st, n, r, k) => { const u = ['e', 'r'].includes(k) ? k : best(st, n, r); return place(st, n, r, u); };
const freeOf = (st, r, s) => M.sideUnits(st, r, M.other(s)) === 0;
const huntPts = (st, n) => { st.huntBox.SH = Math.min(5, st.huntBox.SH + n); };
const discardRandomEvents = (st, s, k) => { const c = st.cards[s]; for (let i = 0; i < k && c.hand.length; i++) c.discard.push(c.hand.splice(Math.floor(rand(st) * c.hand.length), 1)[0]); };
const gandalfIn = (st) => st.fellowship.members.some((m) => m.startsWith('Gandalf'));
const aragornIn = (st) => st.fellowship.members.some((m) => m.startsWith('Aragorn') || m === 'Trancos');
// [sheet, pos, side, deck, título, texto, ok, run]
const D = [
  ['FP Event-C3', 0, FP, 'char', 'Athelas', 'Cura 1 de corrupción (2 si Aragorn está en la Comunidad).', (st) => st.fellowship.corruption > 0, (st) => heal(st, aragornIn(st) ? 2 : 1)],
  ['FP Event-C3', 7, FP, 'char', 'Pipe-Weed', 'Cura 1 de corrupción (2 si Gandalf está en la Comunidad).', (st) => st.fellowship.corruption > 0, (st) => heal(st, gandalfIn(st) ? 2 : 1)],
  ['FP Event-C1', 8, FP, 'char', 'Miruvor', 'Cura 1 de corrupción; puedes descartar un evento para curar 1 más.', (st) => st.fellowship.corruption > 0, (st) => { heal(st, 1); const h = st.cards.FP.hand; if (h.length > 0 && st.fellowship.corruption > 0) HOOK.startPick(st, FP, 'Miruvor: ¿descartar un Evento de tu mano para curar 1 punto más de Corrupción?', [{ id: 'no', label: 'No' }, ...h.map((x, k) => ({ id: String(k), label: `Descartar «${CARD_TEXT[cardKey(FP, x.d, x.i)]?.title || '?'}»` }))], 'miruvor', {}); }],
  ['FP Event-C2', 4, FP, 'char', 'Song of Eärendil', 'Cura 1 de corrupción (2 si Sméagol es el Guía).', (st) => st.fellowship.corruption > 0, (st) => heal(st, st.fellowship.guide === 'Gollum' ? 2 : 1)],
  ['FP Event-C2', 3, FP, 'char', 'Sam Ringbearer', 'Cura 6 de corrupción (sin los efectos persistentes de la carta original).', (st) => st.fellowship.corruption >= 3, (st) => heal(st, 6)],
  ['FP Event-C3', 6, FP, 'char', 'Free Peoples Ambassadors', 'Cada Nación PL avanza 1 paso hacia la guerra por cada Compañero situado en alguno de sus Asentamientos.', (st) => Object.values(st.comp || {}).some((c) => { const g = REGN(c.region); return g && st.pol[g].step > 0; }), (st) => { for (const c of Object.values(st.comp || {})) { const g = REGN(c.region); if (g && st.pol[g].step > 0) M.politicalAdvance(st, g, 1, true); } }],
  ['FP Event-S3', 2, FP, 'strat', 'Marchwarden of Haldir', 'Coloca 1 Élite y 1 Regular Elfas en Lórien.', (st) => ownedFree(st, 'Lórien', FP), (st) => { place(st, 'E', 'Lórien', 'e'); place(st, 'E', 'Lórien', 'r'); }],
  ['FP Event-S1', 5, FP, 'strat', 'Bowmen of Thranduil', 'Coloca 1 Élite y 1 Regular Elfas en el Reino del Bosque.', (st) => ownedFree(st, 'Reino del Bosque', FP), (st) => { place(st, 'E', 'Reino del Bosque', 'e'); place(st, 'E', 'Reino del Bosque', 'r'); }],
  ['FP Event-S1', 8, FP, 'strat', 'Éomer, Son of Eomund', 'Coloca 1 Élite y 1 Líder de Rohan en Edoras.', (st) => rohanFree(st).length > 0, (st) => { const r = rohanFree(st)[0]; place(st, 'R', r, 'e'); place(st, 'R', r, 'l'); }],
  ['FP Event-S2', 2, FP, 'strat', 'Guards of the Citadel', 'Coloca 1 Élite y 1 Líder de Gondor en Minas Tirith.', (st) => ownedFree(st, 'Minas Tirith', FP), (st) => { place(st, 'G', 'Minas Tirith', 'e'); place(st, 'G', 'Minas Tirith', 'l'); }],
  ['FP Event-S2', 7, FP, 'strat', 'Imrahil of Dol Amroth', 'Coloca 1 Élite y 1 Líder de Gondor en Dol Amroth.', (st) => ownedFree(st, 'Dol Amroth', FP), (st) => { place(st, 'G', 'Dol Amroth', 'e'); place(st, 'G', 'Dol Amroth', 'l'); }],
  ['FP Event-S2', 8, FP, 'strat', "King's Guard", 'Coloca 1 Élite y 1 Líder Enanos en Erebor.', (st) => ownedFree(st, 'Erebor', FP), (st) => { place(st, 'D', 'Erebor', 'e'); place(st, 'D', 'Erebor', 'l'); }],
  ['FP Event-S2', 0, FP, 'strat', 'Levies of Rohan', 'Coloca 2 Regulares de Rohan en el Abismo de Helm (en Edoras si lo controla la Sombra).', (st) => ownedFree(st, 'Abismo de Helm', FP) || ownedFree(st, 'Edoras', FP), (st) => place(st, 'R', ownedFree(st, 'Abismo de Helm', FP) ? 'Abismo de Helm' : 'Edoras', 'r', 2)],
  ['FP Event-S3', 3, FP, 'strat', 'Men-at-arms of King Brand', 'Coloca 1 Élite del Norte en el Valle.', (st) => ownedFree(st, 'Valle', FP), (st) => place(st, 'N', 'Valle', 'e')],
  ['SP Event-S1', 0, SH, 'strat', 'Arnor Invasion', 'Coloca 1 Élite y 2 Regulares de Sauron en Angmar.', (st) => freeOf(st, 'Angmar', SH), (st) => { place(st, 'S', 'Angmar', 'e'); place(st, 'S', 'Angmar', 'r', 2); }],
  ['SP Event-S1', 3, SH, 'strat', 'Cave Trolls', 'Coloca 1 Élite de Sauron en Puerta de los Trasgos, Moria y Monte Gundabad.', (st) => ['Puerta de los Trasgos', 'Moria', 'Monte Gundabad'].some((r) => freeOf(st, r, SH)), (st) => { for (const r of ['Puerta de los Trasgos', 'Moria', 'Monte Gundabad']) if (freeOf(st, r, SH)) place(st, 'S', r, 'e'); }],
  ['SP Event-S2', 1, SH, 'strat', 'Hordes of Goblins', 'Coloca 3 Regulares de Sauron en Moria y en la Puerta de los Trasgos.', (st) => freeOf(st, 'Moria', SH) || freeOf(st, 'Puerta de los Trasgos', SH), (st) => { for (const r of ['Moria', 'Puerta de los Trasgos']) if (freeOf(st, r, SH)) place(st, 'S', r, 'r', 3); }],
  ['SP Event-S2', 5, SH, 'strat', 'Hill Trolls', 'Coloca 2 Élites de Sauron en el Bosque de los Trolls.', (st) => freeOf(st, 'Bosque de los Trolls', SH), (st) => place(st, 'S', 'Bosque de los Trolls', 'e', 2)],
  ['SP Event-S3', 3, SH, 'strat', 'Orc Packs', 'Coloca 3 Regulares de Sauron en Dol Guldur y en Monte Gundabad.', (st) => freeOf(st, 'Dol Guldur', SH) || freeOf(st, 'Monte Gundabad', SH), (st) => { for (const r of ['Dol Guldur', 'Monte Gundabad']) if (freeOf(st, r, SH)) place(st, 'S', r, 'r', 3); }],
  ['SP Event-S2', 4, SH, 'strat', 'Haradrim', 'Coloca 1 Élite y 1 Regular de Sureños y Orientales en Harad Cercano y en Harad Lejano.', (st) => freeOf(st, 'Cercano Harad', SH) || freeOf(st, 'Lejano Harad', SH), (st) => { for (const r of ['Cercano Harad', 'Lejano Harad']) if (freeOf(st, r, SH)) { place(st, 'H', r, 'e'); place(st, 'H', r, 'r'); } }],
  ['SP Event-S1', 7, SH, 'strat', 'Easterlings', 'Coloca 2 Regulares de Sureños y Orientales en Rhûn del Norte, Rhûn del Sur y Rhûn del Este.', (st) => ['Rhûn del Norte', 'Rhûn del Sur', 'Rhûn del Este'].some((r) => freeOf(st, r, SH)), (st) => { for (const r of ['Rhûn del Norte', 'Rhûn del Sur', 'Rhûn del Este']) if (freeOf(st, r, SH)) place(st, 'H', r, 'r', 2); }],
  ['SP Event-S3', 7, SH, 'strat', 'The Dark Tower', 'Coloca hasta 5 Regulares de Sauron en Barad-Dûr.', (st) => freeOf(st, 'Barad-Dûr', SH), (st) => place(st, 'S', 'Barad-Dûr', 'r', 5)],
  ['SP Event-CpS4', 4, SH, 'char', 'Uruk-Hai Stalkers', 'Gana 2 puntos de Caza.', () => true, (st) => huntPts(st, 2)],
  ['SP Event-C2', 2, SH, 'char', "Gollum's Deceit", 'Los PL descartan 1 evento al azar de la mano (2 si Sméagol es el Guía).', (st) => st.cards.FP.hand.length > 0, (st) => discardRandomEvents(st, FP, st.fellowship.guide === 'Gollum' ? 2 : 1)],
  ['SP Event-C1', 8, SH, 'char', 'Fascinated by the Ring', 'Cond: corrupción < 4. Inflige 2 puntos de corrupción.', (st) => st.fellowship.corruption < 4, (st) => { st.fellowship.corruption += 2; }],
  ['SP Event-C3', 6, SH, 'char', 'The Black Riders', 'Gana 1 punto de Caza por cada pareja de Nazgûl.', (st) => Object.values(st.nazgul || {}).reduce((a, b) => a + b, 0) >= 2, (st) => huntPts(st, Math.floor(Object.values(st.nazgul || {}).reduce((a, b) => a + b, 0) / 2))],
  ['SP Event-C2', 1, SH, 'char', "Gollum's Attack", 'Inflige 1 de daño de Caza (2 si Sméagol es el Guía).', (st) => !st.fellowship.hidden, (st) => { st.fellowship.corruption += st.fellowship.guide === 'Gollum' ? 2 : 1; }],
  ['FP Event-S2', 5, FP, 'strat', 'Heroes of the Free Peoples', 'Desbloquea las versiones mejoradas de Aragorn (Capitán de los Dúnedain), Boromir (Capitán de la Torre Blanca), Gimli (Guerrero Enano) y Legolas (Príncipe del Reino del Bosque): podrás sustituirlos con un dado de Reclutar al cumplir la condición de su carta.', (st) => !st.heroesUnlocked, (st) => { st.heroesUnlocked = true; }],
  ['FP Event-S2', 6, FP, 'strat', "Hobbits' Destiny", 'Si Merry está en Edoras lo sustituye Merry, Escudero de Rohan; si Pippin está en Minas Tirith, Pippin, Guardia de la Ciudadela.', (st) => (st.comp?.Merry?.region === 'Edoras') || (st.comp?.Pippin?.region === 'Minas Tirith'), (st) => { if (st.comp.Merry?.region === 'Edoras') { delete st.comp.Merry; st.comp['Merry, Escudero de Rohan'] = { region: 'Edoras' }; } if (st.comp.Pippin?.region === 'Minas Tirith') { delete st.comp.Pippin; st.comp['Pippin, Guardia de la Ciudadela'] = { region: 'Minas Tirith' }; } }],
  ['FP Event-S2', 4, FP, 'strat', 'Help from the Maiar', 'Si controlas Dol Guldur, coloca allí a Radagast el Pardo; si controlas Rhûn del Sur, a los Magos Azules.', (st) => (M.settlementOwner(st, 'Dol Guldur') === FP && !st.comp['Radagast el Pardo']) || (M.settlementOwner(st, 'Rhûn del Sur') === FP && !st.comp['Magos Azules']), (st) => { if (M.settlementOwner(st, 'Dol Guldur') === FP && !st.comp['Radagast el Pardo']) st.comp['Radagast el Pardo'] = { region: 'Dol Guldur' }; if (M.settlementOwner(st, 'Rhûn del Sur') === FP && !st.comp['Magos Azules']) st.comp['Magos Azules'] = { region: 'Rhûn del Sur' }; }],
  ['FP Event-S2', 1, FP, 'strat', "Glorfindel's Follower", 'Si Rivendel no está conquistada, coloca allí a Glorfindel y 1 Élite Elfa.', (st) => ownedFree(st, 'Rivendel', FP) && !st.comp.Glorfindel, (st) => { st.comp.Glorfindel = { region: 'Rivendel' }; place(st, 'E', 'Rivendel', 'e'); }],
  ['FP Event-C2', 2, FP, 'char', 'Powers of Elrond', 'Elimina hasta 4 Nazgûl de la Sombra del mapa (vuelven a la reserva).', (st) => nazTotal(st) > 0, (st) => { let k = 4; for (const r of Object.keys(st.nazgul)) while (k > 0 && st.nazgul[r] > 0) { st.nazgul[r]--; st.reserves.S.z = (st.reserves.S.z || 0) + 1; k--; } }],
  ['FP Event-CpS4', 5, FP, 'strat', 'The Red Arrow', 'Cond: Rohan o Gondor activas. Activa y avanza ambas Naciones un paso.', (st) => (st.pol.R.active || st.pol.G.active) && st.pol.R.step > 0 && st.pol.G.step > 0, (st) => { M.politicalAdvance(st, 'R', 1, true); M.politicalAdvance(st, 'G', 1, true); }],
  ['FP Event-CpS4', 6, FP, 'strat', 'The Spirit of Mordor', 'Elige una región: elimina 1 Regular de cada Nación de la Sombra allí.', (st) => bestShadowRegion(st) !== null, (st) => { const r = bestShadowRegion(st); for (const n of ['S', 'I', 'H']) { const u = st.units[r]?.[n]; if (u?.r > 0) { u.r--; st.reserves[n].r++; } } }],
  ['FP Event-S1', 2, FP, 'strat', 'Ambush', 'Impacta 2 veces a un Ejército de la Sombra en una región sin Asentamiento.', (st) => armyNoSettlement(st) !== null, (st) => applyHits(st, armyNoSettlement(st), SH, 2)],
  ['SP Event-C2', 4, SH, 'char', 'Magic of Terror', 'Elimina 1 Regular PL de tu elección en una región con Nazgûl (no Élites).', (st) => Object.keys(st.nazgul).some((r) => st.nazgul[r] > 0 && fpRegular(st, r)), (st) => { const r = Object.keys(st.nazgul).find((x) => st.nazgul[x] > 0 && fpRegular(st, x)); const n = fpRegular(st, r); st.units[r][n].r--; st.reserves[n].r++; }],
  ['SP Event-CpS4', 0, SH, 'char', 'The Seduction of the Ring', 'Un Compañero al azar de la Comunidad: la Sombra inflige corrupción igual a su Nivel (1 si Sméagol es el Guía).', (st) => st.fellowship.members.length > 0 && !st.fellowship.hidden === false, (st) => { const f = st.fellowship; if (f.guide === 'Gollum') { f.corruption += 1; return; } const m = f.members[Math.floor(rand(st) * f.members.length)]; f.corruption += CHARS.companions[m]?.level ?? 1; }],
  ['FP Event-S3', 5, FP, 'strat', 'Rangers of the North', 'Impacta 2 veces en total a Ejércitos de la Sombra en Colinas del Viento, Bree, Bosque Viejo o La Comarca; luego coloca 1 Élite del Norte en una de esas regiones libre.', (st) => rangersR(st) !== null, (st) => { let h = 2; for (const r of NR) { if (h > 0 && M.sideUnits(st, r, SH) > 0) { applyHits(st, r, SH, h); h = 0; } } const f = NR.find((r) => M.sideUnits(st, r, SH) === 0 && M.settlementOwner(st, r) !== SH); if (f) place(st, 'N', f, 'e'); }],
  ['FP+SP Remainder', 5, FP, 'strat', 'Wrath of the Huorns', 'Impacta 2 veces a un Ejército de la Sombra en Fangorn o en el Bosque Viejo (o cura 1 de corrupción).', (st) => ['Fangorn', 'Bosque Viejo'].some((r) => M.sideUnits(st, r, SH) > 0), (st) => { const r = ['Fangorn', 'Bosque Viejo'].find((x) => M.sideUnits(st, x, SH) > 0); applyHits(st, r, SH, 2); }],
  // --- persistentes (quedan sobre la mesa) ---
  ['FP Event-C1', 0, FP, 'char', 'Mithril Coat', 'Persistente: descártala para ignorar todo el daño de Caza de una loseta robada.', () => true, () => {}, 1],
  ['FP Event-C3', 1, FP, 'char', 'Bill the Pony', 'Persistente: tu límite de mano aumenta en 2 cartas.', () => true, () => {}, 1],
  ['SP Event-S2', 0, SH, 'strat', 'Exodus to Valinor', 'Persistente: al final de cada turno los PL deben impactar 1 vez a un Ejército Elfo. Cond: Elfos no en guerra.', (st) => !M.atWar(st, 'E'), () => {}, 1],
  ['SP Event-S3', 1, SH, 'strat', 'Núrn, Farmland of Mordor', 'Persistente: al inicio de cada turno puedes eliminar una unidad Regular de Sauron en Núrn para robar 1 evento de Estrategia y 1 de Personaje.', () => true, () => {}, 1],
  ['FP Event-S3', 7, FP, 'strat', 'Supervised Defenses', 'Elige un Baluarte: persistente, puede contener hasta 6 unidades PL en asedio en vez de 5.', () => true, (st) => { st.supDef = ['Minas Tirith', 'Abismo de Helm', 'Erebor', 'Rivendel', 'Edoras'].find((r) => REG[r]) || 'Minas Tirith'; }, 1],
  ['SP Event-S1', 2, SH, 'strat', 'Burn the Forest!', 'Cond: ≥1 unidad de Isengard en Fangorn. Persistente: al reclutar en Orthanc, 2 Regulares de Isengard adicionales.', (st) => (st.units.Fangorn?.I?.r || 0) + (st.units.Fangorn?.I?.e || 0) > 0, () => {}, 1],
  ['SP Event-S3', 0, SH, 'strat', 'Mûmakil Herd', 'Persistente: con ≥3 Élites de Sureños y Orientales en batalla, +1 calavera en la 1ª ronda.', () => true, () => {}, 1],
  ['SP Event-S3', 2, SH, 'strat', 'Olog-Hai', 'Persistente: con ≥3 Élites de Sauron en batalla, +1 calavera en la 1ª ronda.', () => true, () => {}, 1],
  ['SP Event-C+S4', 8, SH, 'strat', "Wargs' Ambush", 'Persistente: con ≥3 Élites de Isengard en batalla, +1 calavera en la 1ª ronda.', () => true, () => {}, 1],
  ['SP Event-C+S4', 1, SH, 'char', 'The Watcher in the Water', 'Cond: Moria no conquistada. Persistente: si la Comunidad revelada se mueve a Moria, 2 de daño de Caza.', (st) => M.settlementOwner(st, 'Moria') !== FP, () => {}, 1],
  ['SP Event-C3', 4, SH, 'char', 'Shelob', 'Cond: Minas Morgul no conquistada. Persistente: si la Comunidad revelada se mueve a Minas Morgul, 3 de daño de Caza.', (st) => M.settlementOwner(st, 'Minas Morgul') !== FP, () => {}, 1],
  ['SP Event-C1', 0, SH, 'char', "Don't Follow the Lights!", 'Persistente: si la Comunidad revelada se mueve a Ithilien del Norte o Dagorlad, 2 de corrupción.', () => true, () => {}, 1],
  ['SP Event-C1', 3, SH, 'char', 'Black Gate Heavily Guarded', 'Cond: Morannon no conquistada. Persistente: la Comunidad no puede entrar en Mordor por Morannon.', (st) => M.settlementOwner(st, 'Morannon') !== FP, () => {}, 1],
  ['FP Event-C1', 3, FP, 'char', 'Captains of the Free Peoples', 'Persistente: con ≥1 Compañero en la batalla, +1 impacto cada vez que juegas una carta de combate.', () => true, () => {}, 1],
  ['SP Event-C3', 8, SH, 'char', 'The Power of Minas Morgul', 'Persistente: con ≥1 Nazgûl en la batalla, la Sombra roba un evento la primera vez que juega carta de combate.', () => true, () => {}, 1],
  ['FP Event-C1', 1, FP, 'char', 'Arwen', 'Persistente: 1 vez por turno, cuando un Ejército PL con Aragorn gana una batalla, ganas un dado de Acción adicional (no se guarda).', () => true, () => {}, 1],
  ['SP Event-C+S4', 2, SH, 'char', 'The Will of the Ring', 'Persistente: puedes asignar hasta 2 dados más a la Caza (más allá del tamaño de la Comunidad).', () => true, () => {}, 1],
  ['SP Event-C2', 8, SH, 'char', "Orthanc's Palantír", 'Cond: Orthanc no conquistada. Persistente: tras la tirada de Acción, un dado pasa a Ojo (+1 punto de Caza).', (st) => M.settlementOwner(st, 'Orthanc') !== FP, () => {}, 1],
  ['FP Event-C1', 6, FP, 'char', 'Elven Cloaks', 'Pon la loseta de Caza «Capas élficas» como la próxima que se robe.', () => true, (st) => { (st.hunt.top = st.hunt.top || []).unshift({ v: -1, name: 'Capas élficas', side: FP, once: true }); }],
  ['FP Event-C1', 7, FP, 'char', 'Lembas', 'Baraja dos losetas «Lembas» (curan 1 de corrupción) en la bolsa de Caza.', () => true, (st) => { for (let i = 0; i < 2; i++) st.hunt.pool.push({ v: -1, name: 'Lembas', side: FP, once: true }); }],
  ['FP Event-C2', 1, FP, 'char', 'Phial of Galadriel', 'Baraja la loseta «Redoma de Galadriel» (cura 2) en la bolsa de Caza.', () => true, (st) => { st.hunt.pool.push({ v: -2, name: 'Redoma', side: FP, once: true }); }],
  ['FP Event-C2', 5, FP, 'char', 'Sting', 'Mira la bolsa de Caza y descarta la loseta más dañina.', (st) => st.hunt.pool.length > 0, (st) => { const w = (t) => (t.v === 'eye' ? 2 : t.v); let k = 0; st.hunt.pool.forEach((t, i) => { if (w(t) > w(st.hunt.pool[k])) k = i; }); st.hunt.used.push(st.hunt.pool.splice(k, 1)[0]); }],
  ['FP Event-C+S4', 4, FP, 'char', 'Torches', 'Mira 3 losetas de Caza al azar: la menos dañina será la próxima y las otras vuelven a la bolsa. Elimina un Nazgûl.', (st) => st.hunt.pool.length >= 3, (st) => torchStart(st)],
  ['FP Event-S1', 4, FP, 'strat', 'Beornings', 'Si Carroca no está conquistada: coloca a Grimbeorn (Líder) y 1 Élite del Norte allí.', (st) => ownedFree(st, 'Carroca', FP), (st) => { place(st, 'N', 'Carroca', 'e'); place(st, 'N', 'Carroca', 'l'); }],
  ['FP Event-S3', 4, FP, 'strat', 'Rangers of Faramir', 'Si hay un Ejército PL en Osgiliath: coloca 1 Élite de Gondor y a Faramir (Líder) allí.', (st) => M.sideUnits(st, 'Osgiliath', FP) > 0, (st) => { place(st, 'G', 'Osgiliath', 'e'); place(st, 'G', 'Osgiliath', 'l'); }],
  ['FP Event-S1', 6, FP, 'strat', "Círdan's Vessels", 'Si los Elfos están en guerra: coloca 2 Élites Elfas en una región costera de una Nación PL.', (st) => M.atWar(st, 'E') && portsFree(st).length > 0, (st) => { place(st, 'E', portsFree(st)[0], 'e', 2); }],
  ['FP Event-S3', 8, FP, 'strat', 'The Grey Company', 'Si Aragorn no está en la Comunidad y el Norte está en guerra: coloca 1 Líder, 1 Élite y 1 Regular del Norte con Aragorn.', (st) => !aragornIn(st) && M.atWar(st, 'N') && !!aragReg(st), (st) => { const r = aragReg(st); if (r) { place(st, 'N', r, 'l'); place(st, 'N', r, 'e'); place(st, 'N', r, 'r'); } }],
  ['SP Event-S2', 7, SH, 'strat', 'Men Serving Sauron', 'Coloca 1 Regular de Sureños y Orientales en cada uno de dos Asentamientos de Sureños y Orientales.', (st) => menPairs(st).length > 0, (st) => { const p = menPairs(st)[0]; if (p) for (const r of p.split('|')) place(st, 'H', r, 'r'); }],
  ['SP Event-C+S4', 7, SH, 'strat', 'Uprising of the Dunlendings', 'Coloca 1 Regular de Isengard (Hombre de las Colinas) en Tierras Brunas del Norte y otro en Tierras Brunas del Sur.', (st) => ['Tierras Brunas del Norte', 'Tierras Brunas del Sur'].some((r) => freeOf(st, r, SH)), (st) => { for (const r of ['Tierras Brunas del Norte', 'Tierras Brunas del Sur']) place(st, 'I', r, 'r'); }],
  ['FP Event-C+S4', 8, FP, 'strat', 'White Lady of Rohan', 'Si Edoras no está conquistada: coloca a Éowyn y 1 Regular de Rohan allí.', (st) => M.settlementOwner(st, 'Edoras') === FP && freeOf(st, 'Edoras', FP), (st) => { place(st, 'R', 'Edoras', 'l'); place(st, 'R', 'Edoras', 'r'); }],
  ['FP+SP Remainder', 6, SH, 'strat', 'Distracted by War', 'La Sombra mueve inmediatamente (sin atacar) un Ejército de la Sombra.', (st) => Object.keys(st.units).some((r) => M.sideUnits(st, r, SH) > 0), (st) => { grantFree(st, SH, 'army', 'altMove'); }],
  ['FP Event-C+S4', 7, FP, 'strat', 'Unexpected Help', 'Mueve un Ejército hasta 5 regiones (solo por Naciones en guerra), terminando en una región libre; sin capturar asentamientos.', (st) => amvArmies(st, FP).length > 0, (st) => amvStart(st, FP, 5)],
  ['SP Event-C+S4', 6, SH, 'strat', 'The Shadow Spreads', 'Mueve un Ejército con al menos 1 unidad de Sauron hasta 3 regiones, sin entrar en fronteras de Naciones de los Pueblos Libres.', (st) => amvArmies(st, SH).length > 0, (st) => amvStart(st, SH, 3)],
  ['FP Event-C+S4', 0, FP, 'char', 'Wizard Staff', 'Si Gandalf es el Guía. Persistente: puedes mirar en secreto la carta superior del mazo de Caza en cualquier momento.', (st) => !!st.huntCards && /^Gandalf/.test(st.fellowship.guide || ''), () => {}, 1],
  ['FP Event-C+S4', 2, FP, 'char', 'Secret Path', 'Baraja la carta de Caza «Senda secreta» en el mazo de Caza.', (st) => !!st.huntCards, (st) => { st.hunt.pool.push({ name: 'Senda secreta', v: 0 }); const p = st.hunt.pool; for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } }],
  ['FP Event-C+S4', 3, FP, 'char', 'Strider', 'Si Aragorn es el Guía. Persistente: tras revelarse la Comunidad por la Caza, si no hay Nazgûl cazando (en su región) se oculta; si no, se elimina 1 Nazgûl cazando.', (st) => /^(Aragorn|Trancos)/.test(st.fellowship.guide || ''), () => {}, 1],
  ['FP+SP Remainder', 7, SH, 'strat', 'Corsairs of Umbar', 'Coloca un barco Corsario en Umbar. Persistente: un resultado de Ejército permite colocar otro barco Corsario en una región navegable.', (st) => !!st.wome?.on && st.wome.res.corsairs > 0, (st) => { WM.placeFig(st, 'corsairs', 'Umbar', 1); }, 1],
  ['FP Event-S1', 0, FP, 'strat', 'Celeborn', 'Si Lórien no está conquistada. Persistente: los PL pueden usar un resultado de carta para descartar una carta Persistente (propia o rival).', (st) => M.settlementOwner(st, 'Lórien') !== SH, () => {}, 1],
  ['FP Event-C+S4', 1, FP, 'char', 'Rohan Horses', 'Persistente: al mover Compañeros (alcance), +1 alcance por cada asentamiento libre de Rohan que crucen.', () => true, () => {}, 1],
  ['SP Event-C2', 3, SH, 'char', 'Lost in the Mountains', 'Persistente: al mover Compañeros por Estemnet, Tierras Pardas Orientales/Occidentales o Emyn Muil Orientales/Occidentales, su alcance -1 por cada una de esas regiones.', () => true, () => {}, 1],
  ['SP Event-C+S4', 5, SH, 'strat', 'Uruk-Hai Officer', 'Ataca con un Ejército que tenga una unidad de Isengard. En cada ronda de esa batalla ganas 1 resultado de carta; al final recuperas a tu mano las cartas de combate que jugaste.', (st) => Object.keys(st.units).some((r) => (st.units[r]?.I?.r || 0) + (st.units[r]?.I?.e || 0) > 0 && RG[r].adj.some((x) => M.sideUnits(st, x, FP) > 0)), (st) => { st.officerBattle = true; grantFree(st, SH, 'army', 'officer'); }],
  ['SP Event-C+S4', 3, SH, 'char', 'Under the Cover of Shadow', 'Persistente: la Sombra puede jugar sus cartas persistentes boca abajo (sin efecto). Puede girarlas al inicio de su Acción o antes de resolver una carta de Caza que revelaría la Comunidad.', () => true, () => {}, 1],
  ['FP+SP Remainder', 8, SH, 'char', 'Capturing Gollum', 'Cond: Gollum en región con Ejército de la Sombra. Mueve los dados de Gollum a tu reserva (úsalos este turno, no el siguiente); cualquier resultado de Ojo = 2 puntos de Caza o revelar la Comunidad; luego elimina a Gollum.', (st) => GL.captureOk(st), (st) => GL.capture(st)],
];
const rohanFree = (st) => Object.keys(REG).filter((r) => REG[r].nation === 'R' && REG[r].settlement && ownedFree(st, r, FP));
const portsFree = (st) => Object.keys(REG).filter((r) => REG[r].port && REG[r].settlement && ['E', 'D', 'N', 'R', 'G'].includes(REG[r].nation) && ownedFree(st, r, FP));
const aragReg = (st) => Object.entries(st.comp || {}).find(([n, c]) => /^(Aragorn|Trancos|Elessar)/.test(n) && c.region && M.sideUnits(st, c.region, SH) === 0)?.[1].region ?? null;
const menSet = (st) => Object.keys(REG).filter((r) => REG[r].nation === 'H' && REG[r].settlement && freeOf(st, r, SH));
const menPairs = (st) => { const a = menSet(st), o = []; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) o.push(a[i] + '|' + a[j]); return o; };
const NR = ['Colinas del Viento', 'Bree', 'Bosque Viejo', 'La Comarca'];
const rangersR = (st) => NR.find((r) => M.sideUnits(st, r, SH) > 0) ?? null;
const nazTotal = (st) => Object.values(st.nazgul || {}).reduce((a, b) => a + b, 0);
const fpRegular = (st, r) => ['E', 'D', 'N', 'R', 'G'].find((n) => (st.units[r]?.[n]?.r || 0) > 0);
const armyNoSettlement = (st) => Object.keys(RG).find((r) => !RG[r].settlement && M.sideUnits(st, r, SH) > 0) ?? null;
const bestShadowRegion = (st) => { let b = null, bv = 0; for (const r of Object.keys(RG)) { let v = 0; for (const n of ['S', 'I', 'H']) v += st.units[r]?.[n]?.r > 0 ? 1 : 0; if (v > bv) { bv = v; b = r; } } return b; };
function REGN(r) { const n = REG[r]?.nation; return n && ['E', 'D', 'N', 'R', 'G'].includes(n) && REG[r].settlement ? n : null; }
export const ALT = D.map((d, k) => ({ id: 100 + k, sheet: d[0], pos: d[1], side: d[2], deck: d[3], title: d[4], text: d[5] }));
D.forEach((d, k) => { const key = `a${d[2]}${100 + k}`; if (d[8]) ALT_ID[d[4]] = 100 + k; EFFECTS[key] = d[8] ? { table: true, ok: (st) => !altOn(st, d[2], d[4]) && d[6](st), run: d[7] } : { ok: d[6], run: d[7] }; CARD_TEXT[key] = { title: d[4], meta: 'Alternativa', text: d[5] }; });
export function addAltEvents(st) {
  for (const a of ALT) { if (a.title === 'Capturing Gollum') { GL.init(st, a.id); continue; } const dk = st.cards[a.side][a.deck]; dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, a.id); } // Capturing Gollum no está en el mazo: entra en la mano al colocar a Gollum
}

// --- Elecciones del jugador en cartas alternativas (antes las decidía el motor) ---
const KEYOF = (t) => { const k = D.findIndex((d) => d[4] === t); return `a${D[k][2]}${100 + k}`; };
const PT = (t, optsFn, runFn) => { const e = EFFECTS[KEYOF(t)]; e.opts = optsFn; e.run = runFn; };
const o1 = (arr) => arr.map((x) => ({ id: x, label: x }));
PT('The Spirit of Mordor', (st) => o1(Object.keys(st.units).filter((r) => ['S', 'I', 'H'].some((n) => st.units[r]?.[n]?.r > 0))),
  (st, s, ch) => { const r = ch || Object.keys(st.units).find((x) => ['S', 'I', 'H'].some((n) => st.units[x]?.[n]?.r > 0)); if (!r) return; for (const n of ['S', 'I', 'H']) { const u = st.units[r]?.[n]; if (u?.r > 0) { u.r--; st.reserves[n].r++; } } });
const ambushR = (st) => Object.keys(st.units).filter((r) => M.sideUnits(st, r, SH) > 0 && !REG[r].settlement);
PT('Éomer, Son of Eomund', (st) => o1(rohanFree(st)), (st, s, ch) => { const r = ch || rohanFree(st)[0]; if (r) { place(st, 'R', r, 'e'); place(st, 'R', r, 'l'); } });
PT("Círdan's Vessels", (st) => o1(portsFree(st)), (st, s, ch) => { const r = ch || portsFree(st)[0]; if (r) place(st, 'E', r, 'e', 2); });
PT('Men Serving Sauron', (st) => menPairs(st).map((x) => ({ id: x, label: x.replace('|', ' y ') })), (st, s, ch) => { const p = ch || menPairs(st)[0]; if (p) for (const r of p.split('|')) place(st, 'H', r, 'r'); });
PT('Ambush', (st) => o1(ambushR(st)), (st, s, ch) => { const r = ch || ambushR(st)[0]; if (r) applyHits(st, r, SH, 2); });
const terrorOpts = (st) => { const o = []; for (const r of Object.keys(st.nazgul)) if (st.nazgul[r] > 0) for (const [n, u] of Object.entries(st.units[r] || {})) if (side(n) === FP && u.r > 0) o.push({ id: `${r}|${n}`, label: `Regular de ${n} en ${r}` }); return o; };
PT('Magic of Terror', terrorOpts, (st, s, ch) => { const [r, n] = (ch || terrorOpts(st)[0]?.id || '|').split('|'); const u = st.units[r]?.[n]; if (u?.r > 0) { u.r--; st.reserves[n].r++; } });
PT('Wrath of the Huorns', (st) => [...['Fangorn', 'Bosque Viejo'].filter((r) => M.sideUnits(st, r, SH) > 0).map((r) => ({ id: r, label: `2 impactos al Ejército de la Sombra en ${r}` })), ...(st.fellowship.corruption > 0 ? [{ id: '_heal', label: 'Curar 1 punto de Corrupción' }] : [])],
  (st, s, ch) => { if (ch === '_heal') { heal(st, 1); return; } const r = ch || ['Fangorn', 'Bosque Viejo'].find((x) => M.sideUnits(st, x, SH) > 0); if (r) applyHits(st, r, SH, 2); });
const tileLbl = (t) => `Loseta ${t.v === 'eye' ? 'Ojo' : t.v}${t.reveal ? ' · Revelar' : ''}${t.smeagol ? ' · Sméagol' : ''}`;
PT('Sting', (st) => st.hunt.pool.map((t, i) => ({ id: String(i), label: tileLbl(t) })), (st, s, ch) => { let k = +ch; if (!(k >= 0)) { const w = (t) => (t.v === 'eye' ? 2 : t.v); k = 0; st.hunt.pool.forEach((t, i) => { if (w(t) > w(st.hunt.pool[k])) k = i; }); } st.hunt.used.push(st.hunt.pool.splice(k, 1)[0]); });
const strongs = (st) => Object.keys(REG).filter((r) => REG[r].settlement && M.isStronghold(r) && M.settlementOwner(st, r) === FP);
PT('Supervised Defenses', (st) => o1(strongs(st)), (st, s, ch) => { st.supDef = ch || strongs(st)[0] || 'Minas Tirith'; });
// Cadenas: «Poderes de Elrond» (hasta 4 Nazgûl) y «Montaraces del Norte» (2 impactos + 1 Élite)
{ const e = EFFECTS[KEYOF('Powers of Elrond')]; e.run = (st) => nazChain(st, 4); }
function nazChain(st, k) { const rs = Object.keys(st.nazgul).filter((r) => st.nazgul[r] > 0); if (!rs.length || k <= 0) return;
  HOOK.startPick(st, FP, `Poderes de Elrond: Nazgûl a eliminar (quedan ${k})`, [...rs.map((r) => ({ id: r, label: `${r} (${st.nazgul[r]})` })), ...(k < 4 ? [{ id: '_stop', label: 'No eliminar más' }] : [])], 'elrond', { k }); }
export function elrondStep(st, id, k) { if (id !== '_stop' && st.nazgul[id] > 0) { st.nazgul[id]--; if (!st.nazgul[id]) delete st.nazgul[id]; st.reserves.S.z = (st.reserves.S.z || 0) + 1; nazChain(st, k - 1); } }
{ const e = EFFECTS[KEYOF('Rangers of the North')]; e.run = (st) => rangHit(st, 2); }
function rangHit(st, h) { const rs = NR.filter((r) => M.sideUnits(st, r, SH) > 0); if (h <= 0 || !rs.length) return rangPlace(st);
  HOOK.startPick(st, FP, `Montaraces del Norte: región del impacto (quedan ${h})`, rs.map((r) => ({ id: r, label: r })), 'rangersA', { h }); }
function rangPlace(st) { const f = NR.filter((r) => M.sideUnits(st, r, SH) === 0 && M.settlementOwner(st, r) !== SH); if (!f.length) return; HOOK.startPick(st, FP, 'Montaraces del Norte: región donde colocar la Élite del Norte', o1(f), 'rangersP', {}); }
export function rangStep(st, cont, id, h) { if (cont === 'rangersA') { applyHits(st, id, SH, 1); return rangHit(st, h - 1); } place(st, 'N', id, 'e'); }

HOOK.altStep = (st, cont, id, data) => { if (cont === 'elrond') elrondStep(st, id, data.k); else rangStep(st, cont, id, data.h); };

function torchStart(st) { const v = []; for (let i = 0; i < 3 && st.hunt.pool.length; i++) v.push(st.hunt.pool.splice(Math.floor(rand(st) * st.hunt.pool.length), 1)[0]);
  HOOK.startPick(st, FP, 'Antorchas: loseta de Caza que será la próxima en robarse (las otras vuelven a la bolsa)', v.map((t, k) => ({ id: String(k), label: tileLbl(t) })), 'torchTop', { v }); }
const torchNaz = (st) => { const rs = Object.keys(st.nazgul).filter((r) => st.nazgul[r] > 0); if (rs.length) HOOK.startPick(st, FP, 'Antorchas: Nazgûl a eliminar', rs.map((r) => ({ id: r, label: `${r} (${st.nazgul[r]})` })), 'torchNaz', {}); };
const _alt = HOOK.altStep; HOOK.altStep = (st, cont, id, data) => { if (cont === 'torchTop') { const v = data.v.slice(); const top = v.splice(+id, 1)[0]; (st.hunt.top = st.hunt.top || []).unshift(top); st.hunt.pool.push(...v); return torchNaz(st); }
  if (cont === 'torchNaz') { st.nazgul[id]--; if (!st.nazgul[id]) delete st.nazgul[id]; st.reserves.S.z = (st.reserves.S.z || 0) + 1; return; } return _alt(st, cont, id, data); };

// --- Movimiento de un Ejército por ruta (Unexpected Help / The Shadow Spreads) ---
function amvArmyOf(st, r, s) { return Object.entries(st.units[r] || {}).filter(([n, u]) => side(n) === s && u.r + u.e > 0); }
function amvArmies(st, s) { return Object.keys(st.units).filter((r) => amvArmyOf(st, r, s).length > 0 && (s === FP || (st.units[r].S?.r || 0) + (st.units[r].S?.e || 0) > 0) && (REG[r].adj || []).length); }
function amvNext(st, s, from, cur) { return (REG[cur].adj || []).filter((to) => !(to in (cur === from ? {} : {})) && M.sideUnits(st, to, M.other(s)) === 0 && !(REG[to].settlement && M.settlementOwner(st, to) === M.other(s)) && (s === SH ? !(REG[to].nation && side(REG[to].nation) === FP) : M.canEnter(st, cur, to, amvArmyOf(st, from, s).map(([n]) => n)))); }
function amvStart(st, s, k) { HOOK.startPick(st, s, `${s === FP ? 'Ayuda inesperada' : 'La Sombra se extiende'}: Ejército que se mueve`, amvArmies(st, s).map((r) => ({ id: r, label: r })), 'amvO', { s, k }); }
function amvStep(st, cont, id, d) {
  if (cont === 'amvO') { d.from = id; d.cur = id; return amvAsk(st, d); }
  if (id === '_stop') return amvDone(st, d);
  d.cur = id; d.k--; d.path = (d.path || []).concat(id); return amvAsk(st, d);
}
function amvOk(st, d) { const r = d.cur; return r !== d.from && M.sideUnits(st, r, M.other(d.s)) === 0 && !(REG[r].settlement && M.settlementOwner(st, r) === M.other(d.s)); }
function amvAsk(st, d) {
  const opts = d.k > 0 ? amvNext(st, d.s, d.from, d.cur).map((r) => ({ id: r, label: `→ ${r}` })) : [];
  if (amvOk(st, d)) opts.push({ id: '_stop', label: `Terminar aquí (${d.cur})` });
  if (!opts.length) return;
  HOOK.startPick(st, d.s, `Mueve el Ejército de ${d.from}: ahora en ${d.cur}, quedan ${d.k} región(es)`, opts, 'amvS', d);
}
function amvDone(st, d) { const from = d.from, to = d.cur; if (from === to) return; const mv = { units: {}, leaders: {} };
  for (const [n, u] of amvArmyOf(st, from, d.s)) mv.units[n] = { r: u.r, e: u.e };
  for (const [n, c] of Object.entries(st.leaders[from] || {})) if (side(n) === d.s && c > 0) mv.leaders[n] = c;
  M.moveForces(st, from, to, mv); M.enforceStacking(st, to, d.s); st.events.push({ turn: st.turn, side: d.s, text: `Mueve ${from} → ${to}`, from, to, kind: 'move' }); }
const _alt2 = HOOK.altStep; HOOK.altStep = (st, cont, id, data) => (cont === 'amvO' || cont === 'amvS') ? amvStep(st, cont, id, data) : _alt2(st, cont, id, data);
