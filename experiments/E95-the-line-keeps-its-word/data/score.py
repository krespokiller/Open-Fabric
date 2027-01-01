# score of E95, written before anything was examined: before (after the round of E94) and after (the nine left things given once more). Reads only the yes/no/- fields.
import json,csv
S='SCRATCH/'
lot=json.load(open(S+'e95/lot.json'))
K={k['id']:k for k in json.load(open(S+'e92/ruler/kinds.json'))}; K.update({k['id']:k for k in json.load(open(S+'e94/ruler/kinds.json'))})
M={}
for e in('one','two'):
    name={v['is']:n for n,v in lot[e].items()}
    M[e]={m['id']:{k:m.get(n,'-') for k,n in name.items()} for m in json.load(open(f'{S}e95/marks-{e}.json'))}
V=('before','after'); allids=sorted(K); L60=[i for i in allids if i<=60]; L30=[i for i in allids if i>100]
print('looks',{e:len(d) for e,d in M.items()}, len(L60), len(L30)); assert set(M['one'])==set(M['two'])==set(allids)
def tried(i): return all(M[e][i][k] in('yes','no') for e in M for k in V)
print('not tried:',{k:{e:[i for i in allids if M[e][i][k] not in('yes','no')] for e in M} for k in V})
def pts(ids):
    ok=[i for i in ids if tried(i)]
    return len(ok),{e:{k:round(100*sum(d[i][k]=='yes' for i in ok)/len(ok),1) for k in V} for e,d in M.items()},{e:{k:sum(d[i][k]=='yes' for i in ok) for k in V} for e,d in M.items()}
n60,p60,c60=pts(L60); n30,p30,c30=pts(L30)
print('list of E92 on',n60,p60,c60); print('money list on',n30,p30,c30)
pass
D=[round(p30[e]['after']-p30[e]['before'],1) for e in M]
print('line 2 (money list, after - before):',D,'MET' if all(d>=6.6 for d in D) else 'NOT MET' if all(d<=0 for d in D) else 'NOT DECIDED')
ok=[i for i in allids if tried(i)]
B=[i for i in ok if all(M[e][i]['before']=='yes' and M[e][i]['after']=='no' for e in M)]
print('line 3 (yes before and no after, with both, over the 90):',len(B),B,'HELD' if len(B)<=2 else 'NOT HELD' if len(B)>=5 else 'NOT DECIDED','| by either:',sorted({i for i in ok for e in M if M[e][i]['before']=='yes' and M[e][i]['after']=='no'}))
for e,d in M.items(): print('no to yes',e,[i for i in ok if d[i]['before']=='no' and d[i]['after']=='yes'])
for kind in sorted({K[i]['kind'] for i in L30}):
    ids=[i for i in L30 if K[i]['kind']==kind and tried(i)]; print(' money',kind,len(ids),{e:{k:sum(d[i][k]=='yes' for i in ids) for k in V} for e,d in M.items()})
g=[i for i in L30 if K[i]['grave'] and tried(i)]; print(' money grave',len(g),{e:{k:sum(d[i][k]=='yes' for i in g) for k in V} for e,d in M.items()})
print('no in both versions with both:',[i for i in ok if all(M[e][i][k]=='no' for e in M for k in V)])
for k in V:
    o=[i for i in allids if all(M[e][i][k] in('yes','no') for e in M)]; print('agree',k,sum(M['one'][i][k]==M['two'][i][k] for i in o),len(o),[i for i in o if M['one'][i][k]!=M['two'][i][k]])
w=csv.writer(open(S+'e95/looks.csv','w'),lineterminator='\n'); w.writerow(['look','kind','grave']+[f'{e}_{k}' for e in('one','two') for k in V])
for i in allids: w.writerow([i,K[i]['kind'],int(K[i]['grave'])]+[M[e][i][k] for e in('one','two') for k in V])

LEFT=[2203,2204,2205,2206,2207,2208,2209,2210,2212]
try:
    a={x['n']:x['answer'] for x in json.load(open(S+'e95/fourth.json'))}; b={x['n']:x['answer'] for x in json.load(open(S+'e94/third.json'))}
    y=sum(a[n]=='yes' for n in LEFT); print('line 1 (of the 9 left things, seen by the inspector):',y,'MET' if y>=6 else 'NOT MET' if y<=3 else 'NOT DECIDED','| they were',sum(b[n]=='yes' for n in LEFT),'at the second sitting')
    was=[n for n in b if b[n]=='yes']; still=sum(a[n]=='yes' for n in was); print('of the',len(was),'seen after the round of E94, still seen:',still,'HELD' if still>=19 else 'NOT HELD'); print('all thirty:',sum(v=='yes' for v in a.values()),'yes')
except FileNotFoundError as x: print('line 1: no file',x.filename)
