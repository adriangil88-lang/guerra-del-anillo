// Cartas de combate (subconjunto): efecto = modificadores de la ronda
import { FP, SH, REG, side } from './engine1.js';
import CT from './cardtext.js';
import { cardKey } from './cards.js';
import { ALT_COMBAT_NAME, ALT_VARIANTS, ALT_COMBAT } from './altcombat.js';

const REGIONS_ENTS = ['Rohan', 'Fangorn', 'Orthanc', 'Edoras', 'Abismo de Helm', 'Quebrada de Rohan', 'Vados del Isen', 'Folde Oriental', 'Folde Occidental', 'Campos de Pelennor'];
const inRohanLike = (r) => REG[r]?.nation === 'R' || ['Fangorn', 'Orthanc'].includes(r);
const hasElite = (F, nations) => F.elite > 0;
export const COMBAT = {
  'Lucha enconada': { req: () => true, fx: () => ({ modA: 2, modD: 2 }) },
  'Batalla desesperada': { req: () => true, fx: () => ({ modA: 1, modD: 1 }) },
  'Valor': { req: (c) => c.mine.elite > 0, fx: (c) => own(c, 1) },
  'Brujería de Orthanc': { req: (c) => c.mine.nations.includes('I') && c.stronghold, fx: (c) => own(c, 1) },
  'Uno para el Señor Oscuro': { req: (c) => c.fellowshipHere, fx: (c) => own(c, 1) },
  'Es un regalo': { req: (c) => c.fellowshipHere, fx: (c) => own(c, 1) },
  'Luz del día': { req: () => true, fx: (c) => limit(c, 3) },
  'La oscuridad de los Ucornos': { req: (c) => inRohanLike(c.r), fx: (c) => limit(c, 2) },
  'La furia de los Ents': { req: (c) => inRohanLike(c.r), fx: (c) => own(c, 2) },
  'Posición ventajosa': { req: (c) => c.nationFP, fx: (c) => ({ [c.mySlot === 'A' ? 'modD' : 'modA']: -1 }) },
  'Muro de escudos': { req: () => true, fx: (c) => ({ cancel: c.mySlot }) },
  'Gran hueste': { req: () => true, fx: (c) => ({ great: c.mySlot }) },
  'Confusión': { req: () => true, fx: (c) => ({ onesSelf: c.mySlot === 'A' ? 'D' : 'A' }) },
  'Sin cuartel': { req: () => true, fx: (c) => ({ noQuarter: c.mySlot }) },
  'Carga': { req: (c) => c.mine.elite > 0, fx: () => ({ preElite: 1 }) },
  'Ataque imprevisto': { req: (c) => c.mine.lead > 0 && (c.leadersHere + c.companionsHere) > 0, fx: () => ({ preLead: 1 }) },
  'Venimos a matar': { req: (c) => c.mine.elite > 0, fx: () => ({ postElite: 1 }) },
  'Asalto implacable': { req: () => true, fx: (c) => ({ selfPre: c.mine.units >= 5 ? 2 : c.mine.units >= 3 ? 1 : 0 }) },
  'Embestida': { req: () => true, fx: (c) => ({ selfPost: c.mine.units >= 6 ? 3 : c.mine.units >= 4 ? 2 : 0 }) },
  'Muerte heroica': { req: (c) => c.leadersHere + c.companionsHere > 0, fx: () => ({ heroic: 1 }) },
  'Golpe mortal': { req: (c) => c.leadersHere + c.companionsHere > 0, fx: () => ({ deadly: 1 }) },
  'Ataque poderoso': { req: (c) => c.compLead > 0, fx: (c) => ({ leadAuto: 1, leadLossSelf: c.compLead }) },
  'Andúril': { req: (c) => c.compNames.includes('Trancos') || c.compNames.includes('Aragorn'), fx: (c) => ({ leadAuto: c.compNames.includes('Aragorn') ? 2 : 1 }) },
  'Mûmakil': { req: (c) => (c.mine.eliteN?.H || 0) > 0, fx: (c) => ({ ...own(c, 1), mumakil: 1 }) },
  'Nube de murciélagos': { req: () => true, fx: () => ({ cancelEnemyCard: 1 }) },
  'Hedor repelente': { req: (c) => c.nazLead >= 1, fx: (c) => ({ noLeadEnemy: c.nazLead >= c.enemyLead ? 1 : 0 }) },
  'Miedo y desesperación': { req: (c) => c.nazLead >= 1, fx: (c) => ({ leadLossSelf: c.nazLead, lessDiceEnemy: c.nazLead }) },
  'Palabras de poder': { req: (c) => c.nazLead >= 1, fx: (c) => ({ leadLossEnemy: c.oppCompMax }) },
  'Crueles como la muerte': { req: (c) => c.nazLead >= 2, fx: (c) => ({ ...own(c, 1), leadLossSelf: 2 }) },
  'Son terribles': { req: (c) => c.nazLead >= 1, fx: () => ({ leadMod: 1, leadLossSelf: 1 }) },
  'Retirada ordenada': { req: (c) => c.leadersHere + c.companionsHere > 0, fx: () => ({ orderly: 1 }) },
  'Hálito negro': { req: (c) => c.nazLead >= 1, fx: () => ({ hauntPost: 1 }) },
  'Desafío audaz': { req: (c) => c.companionsHere > 0, fx: (c) => ({ cancelEnemyCard: 1, leadLossSelf: c.compLead }) },
  'Servidor del Fuego Secreto': { req: (c) => c.compNames.some((n) => n.startsWith('Gandalf')), fx: (c) => own(c, 1) },
  'Bosque sin nombre': { req: (c) => inRohanLike(c.r), fx: () => ({ forest: 1 }) },
  'Hoja del Oesternesse': { req: (c) => c.hobbit && c.oppMinion, fx: () => ({ minionKill: 1 }) },
  'Exploradores': { req: (c) => c.canScout, fx: () => ({ scout: 1 }) },
  'Servidor de la Sombra': { req: (c) => c.minionN > 0, fx: (c) => ({ leadLossSelf: c.minionLead, lessDiceEnemy: c.minionLead }) },
  'Miedo a sus amos': { req: (c) => c.minionN > 0, fx: (c) => ({ leadLossSelf: c.mine.lead, ...own(c, 2), fear: 1 }) },
  'El daño de Durin': { req: (c) => c.durinOk, fx: () => ({ durin: 1 }) },
  'Resistencia valiente': { req: (c) => c.companionsHere > 0, fx: (c) => ({ [c.mySlot === 'A' ? 'maxD' : 'maxA']: Math.max(1, Math.min(5, c.opp.units) - c.companionsHere) }) },
};
COMBAT['El estandarte del rey'] = { req: (c) => c.bannerOpts > 0, fx: (c) => ({ noLeadEnemy: 1, leadLossSelf: c.bannerLead || 0 }) };
COMBAT['Hay esperanza de victoria'] = { req: (c) => c.sovNonCorrupt > 0, fx: () => ({ leadMod: 1, hope: 1 }) };
COMBAT['Como un dios de antaño'] = { req: (c) => c.sovAwake.length > 0, fx: (c) => ({ godOld: c.sovAwakeLead }) };
COMBAT['Su poder crece'] = { req: (c) => c.sovAll > 0, fx: (c) => (c.sovCorrupt > 0 ? own(c, 1) : { modA: 1, modD: 1 }) };
COMBAT['La batalla es vana'] = { req: (c) => c.nazLead2 >= 1, fx: (c) => ({ vain: Math.min(5, c.nazLead2) }) };
// The Treason of Isengard: 4 cartas de combate propias (el resto reutilizan cartas base: Muerte heroica, Retirada ordenada, Muro de escudos, Golpe mortal, Ataque poderoso, Hedor repelente, Son terribles, Miedo a sus amos, Gran hueste, Lucha enconada, Uno para el Señor Oscuro)
COMBAT['Desenvainad juntos'] = { req: (c) => c.nonHobbitComp > 0, fx: () => ({ lessDiceSelf: 1, leadMod: 2 }) };
COMBAT['La hora de los Hobbits'] = { req: (c) => c.hobbitAny, fx: () => ({ leadMod: 1 }) };
COMBAT['Esta es mi hora'] = { req: (c) => c.witchKing, fx: (c) => ({ leadLossEnemy: Math.min(c.nazCount, Math.max(0, c.enemyLead - 1)) }) };
COMBAT['Nuestra hora ha llegado'] = { req: (c) => c.siegeAtt && c.mine.nations.includes('I') && c.mine.elite > 0, fx: () => ({ ourTime: 1 }) };
const own = (c, v) => ({ [c.mySlot === 'A' ? 'modA' : 'modD']: v });
const limit = (c, n) => ({ [c.mySlot === 'A' ? 'maxD' : 'maxA']: n });
export const combatName = (s, card) => card.i >= 100 ? ALT_COMBAT_NAME[CT[cardKey(s, card.d, card.i)]?.title] : (CT[cardKey(s, card.d, card.i)]?.text.match(/COMBATE "([^"]+)"/) || [])[1];
export const combatNames = (s, card) => { const n = combatName(s, card); return ALT_VARIANTS[n] || [n]; };

// elegir carta jugable de la mano (heurística: evita descartar cartas con mejor uso de evento)
import * as PL from './policy.js';
export function chooseCombatCard(st, s, ctx, level = 'medium') {
  const hand = st.cards[s].hand, cand = [];
  for (const h of hand) for (const nm of combatNames(s, h)) { const e = COMBAT[nm]; if (!e) continue; if (!e.req(ctx)) continue;
    if (nm === 'Exploradores' && ctx.mine.units >= ctx.opp.units) continue;
    if (['Asalto implacable','Embestida'].includes(nm) && ctx.mine.units < 4) continue;
    cand.push({ h, nm, v: nm === 'Lucha enconada' ? (ctx.mine.units >= ctx.opp.units ? 1 : 0.2) : nm === 'Batalla desesperada' ? 0.5 : 1 }); }
  if (!cand.length) return null;
  // la elección (incluida la de no jugar carta) sale de la política aprendida; el prior sólo arranca en frío
  const uniq = [...new Map(cand.map((c) => [c.nm, c])).values()], labs = [...uniq.map((c) => c.nm), 'none'];
  const i = PL.choose(st, s, 'ccard', PL.bucket(ctx.mine.units, ctx.opp.units), labs, labs.map((l, j) => (j < uniq.length ? uniq[j].v * (st.bpar?.[s]?.card ?? 0.8) : 0.3)));
  return i < uniq.length ? Object.assign({}, uniq[i].h, { nm: uniq[i].nm }) : null;
}
export function applyCardFx(st, s, card, ctx, name) { const e = COMBAT[name || combatName(s, card)]; const c = st.cards[s]; const k = c.hand.findIndex((h) => h.d === card.d && h.i === card.i); c.discard.push(c.hand.splice(k, 1)[0]); return e.fx(ctx); }

Object.assign(COMBAT, ALT_COMBAT);
