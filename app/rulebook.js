// Libro de reglas consultable: base + batalla + LoME + Consejo de Rivendel + WoME, con buscador.
import { RB } from './rulesb.js';
let DB = null;
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ACC = { a: 'aáàäâ', e: 'eéèëê', i: 'iíìïî', o: 'oóòöô', u: 'uúùüû', n: 'nñ' };
async function load() {
  if (DB) return DB;
  DB = await (await fetch('rulesbook.json')).json();
  DB.forEach((x) => { x.n = norm(x.t + ' ' + x.s); });
  return DB;
}
function rx(toks) {
  const pats = toks.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[aeioun]/g, (c) => `[${ACC[c]}]`));
  return new RegExp('(' + pats.join('|') + ')', 'gi');
}
const hl = (html, re) => (re ? html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) => (tag ? tag : txt.replace(re, '<mark>$1</mark>'))) : html);
const GROUPS = ['Todo', 'Libro base', 'Batalla', 'Lords of Middle-earth', 'Consejo de Rivendel', 'WoME'];
const inGroup = (x, g) => g === 'Todo' || (g === 'WoME' ? x.g.includes('WoME') : x.g.startsWith(g));

export async function mount(root, focusKeys) {
  const db = await load();
  const focusTitles = new Set((focusKeys || []).map((k) => (RB.find((r) => r[0] === k) || [])[1]).filter(Boolean));
  let grp = 'Todo', q = '';
  root.innerHTML = `<input id="rbQ" type="search" placeholder="Buscar en todas las reglas… (p. ej. asedio, Balrog, Rohan)" autocomplete="off"><div class="rbchips" id="rbG"></div><div id="rbN" class="fine" style="margin:4px 0"></div><div id="rbOut"></div>`;
  const out = root.querySelector('#rbOut'), cnt = root.querySelector('#rbN'), chips = root.querySelector('#rbG');
  chips.innerHTML = GROUPS.map((g) => `<button data-g="${g}" class="${g === grp ? 'on' : ''}">${g}</button>`).join('');
  const sec = (x, open, re, foc) => `<details ${open ? 'open' : ''} class="${foc ? 'foc' : ''}"><summary>${foc ? '◀ ahora · ' : ''}${hl(x.t, re)}<small style="color:#a99a7c;font-weight:normal"> · ${x.g.split(' (')[0]}</small></summary><div class="rbb">${hl(x.h, re)}</div></details>`;
  function draw() {
    const toks = norm(q).split(/\s+/).filter((t) => t.length >= 2);
    let list = db.filter((x) => inGroup(x, grp));
    if (!toks.length) {
      const foc = list.filter((x) => focusTitles.has(x.t) && x.g.startsWith('Batalla'));
      const rest = list.filter((x) => !foc.includes(x));
      const names = [...new Set(rest.map((x) => x.g))];
      cnt.textContent = `${list.length} secciones`;
      out.innerHTML = foc.map((x) => sec(x, true, null, true)).join('') + names.map((g) => `<h4>${g}</h4>` + rest.filter((x) => x.g === g).map((x) => sec(x, false, null, false)).join('')).join('');
      return;
    }
    const re = rx(toks);
    list = list.filter((x) => toks.every((t) => x.n.includes(t))).map((x) => ({ x, sc: toks.reduce((a, t) => a + (norm(x.t).includes(t) ? 5 : 0) + (x.n.split(t).length - 1), 0) })).sort((a, b) => b.sc - a.sc).map((o) => o.x);
    cnt.textContent = list.length ? `${list.length} resultado${list.length === 1 ? '' : 's'}${list.length > 40 ? ' (se muestran 40)' : ''}` : 'Sin resultados';
    out.innerHTML = list.slice(0, 40).map((x, i) => sec(x, i < 6, re, false)).join('');
  }
  root.querySelector('#rbQ').oninput = (e) => { q = e.target.value; draw(); };
  chips.querySelectorAll('button').forEach((b) => b.onclick = () => { grp = b.dataset.g; chips.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
  draw();
  const f = out.querySelector('details.foc'); if (f) f.scrollIntoView({ block: 'start' });
}
