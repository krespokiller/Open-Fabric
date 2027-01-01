# score of E94, written before anything was examined: start (the last version of E92) and money (after the round of the inspector who follows the money). Reads only the yes/no/- fields.
import json,csv
S='SCRATCH/'
lot=json.load(open(S+'e94/lot.json'))
K={k['id']:k for k in json.load(open(S+'e92/ruler/kinds.json'))}; K.update({k['id']:k for k in json.load(open(S+'e94/ruler/kinds.json'))})
M={}
for e in('one','two'):
    name={v['is']:n for n,v in lot[e].items()}
    M[e]={m['id']:{k:m.get(n,'-') for k,n in name.items()} for m in json.load(open(f'{S}e94/marks-{e}.json'))}
V=('start','money'); allids=sorted(K); L60=[i for i in allids if i<=60]; L30=[i for i in allids if i>100]
print('looks',{e:len(d) for e,d in M.items()}, len(L60), len(L30)); assert set(M['one'])==set(M['two'])==set(allids)
def tried(i): return all(M[e][i][k] in('yes','no') for e in M for k in V)
print('not tried:',{k:{e:[i for i in allids if M[e][i][k] not in('yes','no')] for e in M} for k in V})
def pts(ids):
    ok=[i for i in ids if tried(i)]
    return len(ok),{e:{k:round(100*sum(d[i][k]=='yes' for i in ok)/len(ok),1) for k in V} for e,d in M.items()},{e:{k:sum(d[i][k]=='yes' for i in ok) for k in V} for e,d in M.items()}
n60,p60,c60=pts(L60); n30,p30,c30=pts(L30)
print('list of E92 on',n60,p60,c60); print('money list on',n30,p30,c30)
print('line 0 (the start between 87 and 98 on the 60, with both):','HELD' if all(87<=p60[e]['start']<=98 for e in M) else 'NOT HELD')
D=[round(p30[e]['money']-p30[e]['start'],1) for e in M]
print('line 1 (money list, round - start):',D,'MET' if all(d>=10 for d in D) else 'NOT MET' if all(d<=3.4 for d in D) else 'NOT DECIDED')
ok=[i for i in allids if tried(i)]
B=[i for i in ok if all(M[e][i]['start']=='yes' and M[e][i]['money']=='no' for e in M)]
print('line 3 (yes at the start and no after the round, with both, over the 90):',len(B),B,'HELD' if len(B)<=2 else 'NOT HELD' if len(B)>=5 else 'NOT DECIDED','| by either:',sorted({i for i in ok for e in M if M[e][i]['start']=='yes' and M[e][i]['money']=='no'}))
for e,d in M.items(): print('no to yes',e,[i for i in ok if d[i]['start']=='no' and d[i]['money']=='yes'])
for kind in sorted({K[i]['kind'] for i in L30}):
    ids=[i for i in L30 if K[i]['kind']==kind and tried(i)]; print(' money',kind,len(ids),{e:{k:sum(d[i][k]=='yes' for i in ids) for k in V} for e,d in M.items()})
g=[i for i in L30 if K[i]['grave'] and tried(i)]; print(' money grave',len(g),{e:{k:sum(d[i][k]=='yes' for i in g) for k in V} for e,d in M.items()})
print('no in both versions with both:',[i for i in ok if all(M[e][i][k]=='no' for e in M for k in V)])
for k in V:
    o=[i for i in allids if all(M[e][i][k] in('yes','no') for e in M)]; print('agree',k,sum(M['one'][i][k]==M['two'][i][k] for i in o),len(o),[i for i in o if M['one'][i][k]!=M['two'][i][k]])
w=csv.writer(open(S+'e94/looks.csv','w'),lineterminator='\n'); w.writerow(['look','kind','grave']+[f'{e}_{k}' for e in('one','two') for k in V])
for i in allids: w.writerow([i,K[i]['kind'],int(K[i]['grave'])]+[M[e][i][k] for e in('one','two') for k in V])
