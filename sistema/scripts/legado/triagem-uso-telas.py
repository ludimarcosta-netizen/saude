import re,sys,os,glob,json
sp=sys.argv[1]
bk=sp+"/bk/MV/servers/deploy/sigss"
# tabelas: nome|prefixo|linhas
tab={}
for f in glob.glob(sp+"/tab_[0-7].txt"):
    for l in open(f,encoding='utf8',errors='replace'):
        p=l.strip().split('|')
        if len(p)==3 and p[2].isdigit(): tab[p[0]]=(p[1],int(p[2]))
pref={}
for t,(px,n) in tab.items():
    if len(px)==4 and t.startswith('tb_'): pref.setdefault(px,[]).append((t,n))
# menu do doc
doc=open('sistema/docs/paridade-sigss.md',encoding='utf8').read().split('\n')
itens=[]
for l in doc:
    m=re.match(r'^\| (.+?) \| (\S+\.jsp) \| (.+?) \| (.+?) \|$',l)
    if m and m.group(1)!='Menu': itens.append(m.groups())
jsps={}
for p in glob.glob(bk+"/WEB-INF/jsp/**/*.jsp",recursive=True): jsps.setdefault(os.path.basename(p),[]).append(p)
res=[]
for menu,jsp,status,rota in itens:
    if not status.startswith('lacuna'): continue
    caminhos=jsps.get(jsp,[])
    txt=''
    for c in caminhos:
        txt+=open(c,encoding='latin1',errors='replace').read()
        base=os.path.basename(c)[:-4]
        for j in glob.glob(bk+"/js/page/**/"+base+"*.js",recursive=True): txt+=open(j,encoding='latin1',errors='replace').read()
    cands={}
    for m in re.finditer(r'\b([a-z]{4})\.([a-z]{4}[A-Z]\w*)',txt): 
        if m.group(2).startswith(m.group(1)): cands[m.group(1)]=cands.get(m.group(1),0)+1
    rel=[]
    for px,c in sorted(cands.items(),key=lambda x:-x[1])[:4]:
        for t,n in pref.get(px,[]): rel.append((t,n))
    res.append(dict(menu=menu,jsp=jsp,achou=bool(caminhos),tabelas=rel))
json.dump(res,open(sp+"/triagem.json",'w',encoding='utf8'),ensure_ascii=False)
com=[r for r in res if r['tabelas']]; sem=[r for r in res if not r['tabelas']]
zero=[r for r in com if all(n==0 for _,n in r['tabelas'])]
uso=[r for r in com if any(n>0 for _,n in r['tabelas'])]
print(len(res),'lacunas |','com tabela:',len(com),'| só tabelas vazias:',len(zero),'| com dados:',len(uso),'| sem tabela identificada:',len(sem),'| jsp não achado:',sum(1 for r in res if not r['achou']))
