# Empacota o jogo num único Gempire.html (scripts, estilos, fundos e silhuetas das Diamantes embutidos).
# Uso: python3 tools/empacotar.py [saída.html]   (padrão: dist/Gempire.html)
import re,sys,os,base64
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));out=sys.argv[1] if len(sys.argv)>1 else os.path.join(R,'dist','Gempire.html')
h=open(R+'/index.html',encoding='utf8').read()
def js(m):
    src=m.group(1)
    if re.match(r'(https?:)?//',src):return m.group(0)
    t=open(os.path.join(R,src),encoding='utf8').read().replace('</script','<\\/script')
    return '<script>\n'+t+'\n</script>'
h=re.sub(r'<script\s+src="([^"]+)"\s*>\s*</script>',js,h)
def css(m):
    href=m.group(1)
    if re.match(r'(https?:)?//',href):return m.group(0)
    return '<style>\n'+open(os.path.join(R,href),encoding='utf8').read()+'\n</style>'
h=re.sub(r'<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>',css,h)
def img(m):
    p=m.group(0);f=os.path.join(R,p)
    if not os.path.isfile(f):return p
    ext=p.rsplit('.',1)[1];mt={'webp':'image/webp','png':'image/png','jpg':'image/jpeg','svg':'image/svg+xml'}.get(ext)
    if not mt:return p
    return 'data:'+mt+';base64,'+base64.b64encode(open(f,'rb').read()).decode()
h=re.sub(r'assets/backgrounds/[A-Za-z0-9_.-]+\.(?:webp|png|jpg)',img,h)
D=R+'/assets/diamond-silhouettes';import json
mp={f:'data:'+('image/svg+xml' if f.endswith('.svg') else 'image/png' if f.endswith('.png') else 'image/webp')+';base64,'+base64.b64encode(open(D+'/'+f,'rb').read()).decode() for f in sorted(os.listdir(D)) if f.rsplit('.',1)[-1] in ('png','svg','webp')}
a="image.src='assets/diamond-silhouettes/'+cfg.asset"
assert h.count(a)==1
h=h.replace(a,"image.src=(window.__GEMPIRE_SIL&&window.__GEMPIRE_SIL[cfg.asset])||'assets/diamond-silhouettes/'+cfg.asset")
h=h.replace('<head>','<head>\n<script>window.__GEMPIRE_SIL='+json.dumps(mp)+';</script>',1)
os.makedirs(os.path.dirname(os.path.abspath(out)),exist_ok=True);open(out,'w',encoding='utf8').write(h)
left=re.findall(r'<script\s+src="([^"]+)"',h)
print('ok',os.path.getsize(out)//1024,'KB; scripts externos restantes:',left)
