import json,re,subprocess,html
R='/home/claude/wotr/'
S=[]
def esc(t):
    if isinstance(t,dict): t=' / '.join(str(t.get(k)) for k in ('title','cond','text') if t.get(k))
    elif not isinstance(t,str): t=json.dumps(t,ensure_ascii=False)
    return html.escape(t)
def inline(t):
    t=esc(t); return re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',t)
def md(txt):
    out=[];ul=False
    for ln in txt.split('\n'):
        if ln.startswith('- '):
            if not ul: out.append('<ul>');ul=True
            out.append('<li>'+inline(ln[2:])+'</li>')
        else:
            if ul: out.append('</ul>');ul=False
            if ln.strip(): out.append('<p>'+inline(ln)+'</p>')
    if ul: out.append('</ul>')
    return ''.join(out)
def plain(t): return re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',t)).strip()
def add(g,t,h): S.append({'g':g,'t':t,'h':h,'s':plain(h)})
# libro base
for f in sorted(__import__('glob').glob(R+'rules/0*.md')):
    txt=open(f,encoding='utf8').read(); title=txt.split('\n')[0].lstrip('# ').split('(')[0].strip()
    title=re.sub(r'^\d+\s*','',title)
    parts=re.split(r'^## ',txt,flags=re.M)
    for p in parts[1:]:
        h,_,body=p.partition('\n'); add('Libro base (Devir ES)',f'{title} · {h.strip()}',md(body))
# batalla (guía)
rb=json.loads(subprocess.check_output(['node','-e',"import('/home/claude/wotr/app/rulesb.js').then(m=>console.log(JSON.stringify(m.RB)))"]))
for k,t,ps in rb: add('Batalla (guía por fases)',t,''.join('<p>'+inline(p)+'</p>' for p in ps))
# LoME
pages=open(R+'data/lome_rulebook_ocr.txt',encoding='utf8').read().split('=====PAGE')[1:]
for i,p in enumerate(pages,1):
    lines=p.split('\n')[1:]
    txt=[]
    for l in lines:
        l=l.strip()
        if not l or re.match(r'^[\d\s¢«»\-—.]*(War of the Ring|Chapter|Lords of Middle).*$',l) and len(l)<60 and not l.endswith('.'): continue
        txt.append(l)
    body=re.sub(r'\n(?=[a-z,;])',' ',' \n'.join(txt)); body=re.sub(r' \n','\n',body)
    g='Consejo de Rivendel (LoME cap. IV, inglés)' if i>=15 else 'Lords of Middle-earth (oficial, inglés)'
    add(g,f'Reglamento LoME · página {i}',''.join('<p>'+esc(x)+'</p>' for x in re.split(r'\n\s*\n|\n',body) if x.strip()))
# WoME
F=json.load(open(R+'data/wome_factions.json'))
L={'enter':'Entrada en juego','setup':'Colocación inicial','recruit':'Reclutar','limit':'Límite','elim':'Eliminación','move':'Movimiento','attack':'Ataque / Llamada a la batalla'}
for k,v in F.items():
    if isinstance(v,dict) and 'name' in v:
        rows=''.join(f'<li><b>{L[a]}:</b> {esc(json.dumps(v[a],ensure_ascii=False) if isinstance(v[a],dict) else str(v[a]))}</li>' for a in L if a in v)
        add('Guerreros de la Tierra Media (WoME)',f"{v['name']} ({v['en']}) · {'Pueblos Libres' if v['side']=='FP' else 'Sombra'}",'<ul>'+rows+'</ul>')
    else:
        add('Guerreros de la Tierra Media (WoME)','Reglas generales · '+k,'<p>'+esc(json.dumps(v,ensure_ascii=False))+'</p>')
for ln in open(R+'data/wome_cards.jsonl',encoding='utf8'):
    c=json.loads(ln)
    for k in ('text','combat','cond'):
        if isinstance(c.get(k),dict): c[k]=' · '.join(f"{c[k].get('title','')}: {c[k].get('cond','')} {c[k].get('text','')}".strip() for _ in [0])
    add('Guerreros de la Tierra Media (WoME)',f"Carta {c.get('num','')} · {c['title']}",f"<p><i>{esc(c.get('faction') or '')} — {esc(c.get('cond') or '')}</i></p><p>{esc(c.get('text') or c.get('combat') or '')}</p>")
json.dump(S,open(R+'app/rulesbook.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print(len(S),sum(len(x['s']) for x in S))
