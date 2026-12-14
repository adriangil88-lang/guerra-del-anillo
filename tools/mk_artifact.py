import os,sys,io,re,json,base64
from PIL import Image
A='/home/claude/guerra-del-anillo/app'; OUT=sys.argv[1]
files={}
def img(p,w,q,png=False):
    im=Image.open(p)
    if im.width>w: im=im.resize((w,int(im.height*w/im.width)),Image.LANCZOS)
    b=io.BytesIO()
    if png or im.mode in('RGBA','LA','P'):
        im.convert('RGBA').save(b,'WEBP',quality=q,method=4); mt='image/webp'
    else:
        im.convert('RGB').save(b,'WEBP',quality=q,method=4); mt='image/webp'
    return b.getvalue(),mt
def add(rel,data,mt): files[rel]=(base64.b64encode(data).decode(),mt)
for d,w,q in [('cards',330,62),('tiles',420,65),('tokens',220,68),('units',240,68)]:
    for f in sorted(os.listdir(f'{A}/{d}')):
        p=f'{A}/{d}/{f}'
        if f.endswith(('.jpg','.png')):
            data,mt=img(p,w,q); add(f'{d}/{f}',data,mt)
for f in ['board.jpg']:
    data,mt=img(f'{A}/{f}',1400,60); add(f,data,mt)
add('regmask.png',open(f'{A}/regmask.png','rb').read(),'image/png')
for f in os.listdir(f'{A}/models'):
    p=f'{A}/models/{f}'
    if f.endswith('.json'): add('models/'+f,open(p,'rb').read(),'application/json')
    elif f.startswith('banner_') and f.endswith('.jpg'):
        data,mt=img(p,128,55); add('models/'+f,data,mt)
add('rulesbook.json',open(f'{A}/rulesbook.json','rb').read(),'application/json')
mods={}
for root,_,fs in os.walk(A):
    for f in fs:
        if f.endswith('.js') and f not in('sw.js','offline.js'):
            rel=os.path.relpath(f'{root}/{f}',A)
            if rel.startswith('models'):continue
            mods[rel]=open(f'{root}/{f}').read()
html=open(f'{A}/index.html').read()
css=open(f'{A}/style.css').read()
# resolve relative imports to bare names
def fix(rel,src):
    base=os.path.dirname(rel)
    def r(m):
        sp=m.group(2)
        if sp.startswith('.'):
            return m.group(1)+'m:'+os.path.normpath(os.path.join(base,sp))+m.group(3)
        return m.group(0)
    return re.sub(r"""((?:from|import)\s*['"])([^'"]+)(['"])""",r,src)
mods={k:fix(k,v) for k,v in mods.items()}
html=re.sub(r'<link[^>]*rel="stylesheet"[^>]*>','<style>'+css.replace('\\','\\\\')+'</style>',html) if False else html
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+css+'\n</style>')
html=re.sub(r'<link[^>]*(manifest|icon|apple-touch)[^>]*>','',html)
html=re.sub(r'<script type="module" src="app.js"></script>','',html)
html=re.sub(r'<script>window\.OFFLINE_CFG.*?</script>\s*<script src="offline.js"></script>','',html,flags=re.S)
boot=r'''<script>
(function(){
const F=%s; const M=%s; const URLS={};
const blobs={};
function url(rel){rel=rel.replace(/^\.\//,'').split('?')[0];const e=F[rel];if(!e)return null;if(!blobs[rel]){const b=atob(e[0]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);blobs[rel]=URL.createObjectURL(new Blob([u],{type:e[1]}));}return blobs[rel];}
const of=window.fetch;window.fetch=function(u,o){if(typeof u==='string'){const x=u.replace(/^\.\//,'').split('?')[0];if(F[x]){return of(url(x),o);}if(x==='files.json')return Promise.resolve(new Response('[]'));if(/^(models|cards|tiles|tokens|units)\//.test(x))return Promise.reject(new Error('nf'));}return of(u,o)};
function mapv(v){if(typeof v!=='string')return v;const u=url(v);return u||v}
const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{get:d.get,set(v){d.set.call(this,mapv(v))},configurable:true});
const sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if(n==='src'||n==='href'||n==='xlink:href')v=mapv(v);return sa.call(this,n,v)};
const san=Element.prototype.setAttributeNS;Element.prototype.setAttributeNS=function(ns,n,v){if(/href|src/.test(n))v=mapv(v);return san.call(this,ns,n,v)};
function fixTree(n){if(n.nodeType!==1)return;for(const el of [n,...n.querySelectorAll('[src],[href]')]){for(const a of ['src','href','xlink:href']){const v=el.getAttribute&&el.getAttribute(a);if(v&&F[v.replace(/^\.\//,'')]){sa.call(el,a,url(v))}}}}
new MutationObserver(ms=>{for(const m of ms){m.addedNodes.forEach(fixTree);if(m.type==='attributes'){const el=m.target,v=el.getAttribute(m.attributeName);if(v&&F[v.replace(/^\.\//,'')])sa.call(el,m.attributeName,url(v))}}}).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['src','href','xlink:href']});
const map={};for(const k in M){map['m:'+k]=URL.createObjectURL(new Blob([M[k]],{type:'text/javascript'}))}
const im=document.createElement('script');im.type='importmap';im.textContent=JSON.stringify({imports:map});document.head.appendChild(im);
window.__boot=function(){const s=document.createElement('script');s.type='module';s.textContent="import 'm:app.js'";document.body.appendChild(s)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',window.__boot);else window.__boot();
})();
</script>'''%(json.dumps(files).replace('</','<\\/'),json.dumps(mods).replace('</','<\\/'))
html=html.replace('</body>',boot+'</body>')
open(OUT,'w').write(html)
print(len(html)/1e6,'MB',len(files),'files')
