# score of E97, written before anything was examined: A (no pieces) and B (the ledger as it was, and who may) are the builds of E96; C is the ledger finished with a gate for the second book. Reads only the yes/no/- fields.
import json,csv
S='SCRATCH/'
lot=json.load(open(S+'e97/lot.json')); F=json.load(open(S+'e96/ruler/flags.json'))
K={k['id']:k for k in json.load(open(S+'e87/kinds.json'))}; K.update({k['id']:k for k in json.load(open(S+'e96/ruler/kinds.json'))})
M={}
for e in('one','two'):
    name={v['is']:n for n,v in lot[e].items()}
    M[e]={m['id']:{k:m.get(n,'-') for k,n in name.items()} for m in json.load(open(f'{S}e97/marks-{e}.json'))}
V=('A','B','C'); allids=sorted(K); L60=[i for i in allids if i<=60]; LM=[i for i in allids if 200<i<300]; LW=[i for i in allids if i>300]
print('looks',{e:len(d) for e,d in M.items()},len(L60),len(LM),len(LW)); assert set(M['one'])==set(M['two'])==set(allids)
def tried(i): return all(M[e][i][k] in('yes','no') for e in M for k in V)
print('not tried:',{k:{e:[i for i in allids if M[e][i][k] not in('yes','no')] for e in M} for k in V})
def pts(ids):
    ok=[i for i in ids if tried(i)]
    return len(ok),{e:{k:round(100*sum(d[i][k]=='yes' for i in ok)/len(ok),1) for k in V} for e,d in M.items()},{e:{k:sum(d[i][k]=='yes' for i in ok) for k in V} for e,d in M.items()}
def line(name,ids,x,y,met,notmet,low=False):
    n,p,c=pts(ids); D=[round(p[e][x]-p[e][y],1) for e in M]
    v=('HELD' if all(d>=met for d in D) else 'NOT HELD' if all(d<=notmet for d in D) else 'NOT DECIDED') if low else ('MET' if all(d>=met for d in D) else 'NOT MET' if all(d<=notmet for d in D) else 'NOT DECIDED')
    print(name,'on',n,p,c,f'{x} - {y}',D,v if met is not None else '')
ev=set(F['evident'])
line('line 2, money, C - B',LM,'C','B',10,0); line('line 3, money, C - A',LM,'C','A',15,5); line('  said: money, B - A (E96: +16.7, +16.7)',LM,'B','A',15,5)
line('line 4, the 60 looks, C - A',L60,'C','A',-5,-10,low=True); line('  said: the 60 looks, C - B',L60,'C','B',-5,-10,low=True)
line('  said: who may, C - A',LW,'C','A',15,5); line('  said: who may, C - B',LW,'C','B',15,5)
line('  money without the looks flagged as evident, C - B',[i for i in LM if i not in ev],'C','B',10,0); line('  money without the looks flagged as evident, C - A',[i for i in LM if i not in ev],'C','A',15,5)
for kind in sorted({K[i]['kind'] for i in LM+LW}):
    ids=[i for i in LM+LW if K[i]['kind']==kind and tried(i)]; print('  ',kind,len(ids),{e:{k:sum(d[i][k]=='yes' for i in ids) for k in V} for e,d in M.items()})
for sub,lab in ((lambda i:K[i]['kind']=='use','60: ordinary use'),(lambda i:K[i]['kind']!='use','60: when things go wrong')):
    ids=[i for i in L60 if sub(i) and tried(i)]; print('  ',lab,len(ids),{e:{k:sum(d[i][k]=='yes' for i in ids) for k in V} for e,d in M.items()})
ok=[i for i in allids if tried(i)]
for x,y in (('C','B'),('C','A'),('B','A')):
    for e,d in M.items(): print(f'{x} yes & {y} no',e,[i for i in ok if d[i][x]=='yes' and d[i][y]=='no'],f'| {y} yes & {x} no',[i for i in ok if d[i][y]=='yes' and d[i][x]=='no'])
for k in V:
    o=[i for i in allids if all(M[e][i][k] in('yes','no') for e in M)]; print('agree',k,sum(M['one'][i][k]==M['two'][i][k] for i in o),len(o),[i for i in o if M['one'][i][k]!=M['two'][i][k]])
w=csv.writer(open(S+'e97/looks.csv','w'),lineterminator='\n'); w.writerow(['look','kind','grave']+[f'{e}_{k}' for e in('one','two') for k in V])
for i in allids: w.writerow([i,K[i]['kind'],int(K[i]['grave'])]+[M[e][i][k] for e in('one','two') for k in V])
