# score of E92, written before anything was examined: kit, heaps, round1 (after the client's round), round2 (after the round of the reader of the order). Reads only the yes/no/- fields.
import json,csv
S='SCRATCH/'
lot=json.load(open(S+'e92/lot.json')); K={k['id']:k for k in json.load(open(S+'e92/ruler/kinds.json'))}
M={}
for e in('one','two'):
    name={v['is']:n for n,v in lot[e].items()}
    M[e]={m['id']:{k:m.get(n,'-') for k,n in name.items()} for m in json.load(open(f'{S}e92/marks-{e}.json'))}
V=('kit','heaps','round1','round2'); allids=sorted(K)
print('looks',{e:len(d) for e,d in M.items()}); assert set(M['one'])==set(M['two'])==set(allids)
def tried(i,vs): return all(M[e][i][k] in('yes','no') for e in M for k in vs)
print('not tried:',{k:{e:[i for i in allids if M[e][i][k] not in('yes','no')] for e in M} for k in V})
subs={'whole list':set(allids),'use':{i for i in allids if K[i]['kind']=='use'},'when things go wrong':{i for i in allids if K[i]['kind']!='use'},'grave':{i for i in allids if K[i]['grave']}}
def verdict(ds,n=10):
    met=all(x>=n for x in ds); band=any(abs(x-n)<5 for x in ds); split=len(set(x>=n for x in ds))>1
    return 'NOT DECIDED' if (band or split) else ('MET' if met else 'NOT MET')
def cmp(a,b,sub):
    ok=[i for i in allids if tried(i,(a,b)) and i in sub]; out=[]
    for e,d in M.items():
        pa=100*sum(d[i][a]=='yes' for i in ok)/len(ok); pb=100*sum(d[i][b]=='yes' for i in ok)/len(ok); out.append((e,round(pa,1),round(pb,1),round(pa-pb,1)))
    print(f'  {a} - {b} on {len(ok)}:',out,'->',verdict([o[3] for o in out]))
for lab,sub in subs.items():
    ok=[i for i in allids if tried(i,V) and i in sub]
    print(f'\n{lab} ({len(sub)} looks, {len(ok)} tried in the four by both):',{e:{k:sum(d[i][k]=='yes' for i in ok) for k in V} for e,d in M.items()})
    cmp('round2','heaps',sub); cmp('round1','heaps',sub); cmp('round2','round1',sub); cmp('heaps','kit',sub)
ok=[i for i in allids if tried(i,V)]; P={e:{k:100*sum(d[i][k]=='yes' for i in ok)/len(ok) for k in V} for e,d in M.items()}
print('\npoints on',len(ok),{e:{k:round(x,1) for k,x in p.items()} for e,p in P.items()})
print('line 1 (90 with both after the second round):','MET' if all(P[e]['round2']>=90 for e in P) else 'NOT MET' if all(P[e]['round2']<85 for e in P) else 'NOT DECIDED')
o2=[i for i in allids if tried(i,('round2','heaps'))]; D=[100*(sum(M[e][i]['round2']=='yes' for i in o2)-sum(M[e][i]['heaps']=='yes' for i in o2))/len(o2) for e in M]
print('line 2 (second round - heaps, 10 or more with both), on',len(o2),[round(d,1) for d in D],verdict(D))
B=[i for i in o2 if all(M[e][i]['heaps']=='yes' and M[e][i]['round2']=='no' for e in M)]; print('line 3 (yes after heaps and no after the second round, with both):',len(B),B,'HELD' if len(B)<=2 else 'NOT HELD' if len(B)>=5 else 'NOT DECIDED','| by either:',sorted({i for i in o2 for e in M if M[e][i]['heaps']=='yes' and M[e][i]['round2']=='no'}))
print('to 90:',{e:{k:round(90-x,1) for k,x in p.items()} for e,p in P.items()})
for a,b in(('heaps','kit'),('round1','heaps'),('round2','round1'),('round2','heaps')):
    for e,d in M.items(): print(f'{a} yes & {b} no',e,[i for i in ok if d[i][a]=='yes' and d[i][b]=='no'],'| reverse',[i for i in ok if d[i][a]=='no' and d[i][b]=='yes'])
print('no in the four with both:',[i for i in ok if all(M[e][i][k]=='no' for e in M for k in V)])
for k in V:
    o=[i for i in allids if tried(i,(k,))]; print('agree',k,sum(M['one'][i][k]==M['two'][i][k] for i in o),len(o),[i for i in o if M['one'][i][k]!=M['two'][i][k]])
try:
    for n,f in(('first',S+'e92/second.json'),('second',S+'e92/third.json')):
        a=json.load(open(f)); y=sum(x['answer']=='yes' for x in a); p=100*y/len(a); print(f'line 4, sitting after the {n} round:',y,'of',len(a),round(p,1),'MET' if p>=70 else 'NOT MET' if p<=50 else 'NOT DECIDED')
except FileNotFoundError as x: print('line 4: no file',x.filename)
w=csv.writer(open(S+'e92/looks.csv','w'),lineterminator='\n'); w.writerow(['look','kind','grave']+[f'{e}_{k}' for e in('one','two') for k in V])
for i in allids: w.writerow([i,K[i]['kind'],int(K[i]['grave'])]+[M[e][i][k] for e in('one','two') for k in V])
