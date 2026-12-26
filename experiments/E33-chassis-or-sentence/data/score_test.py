import sys,os,json,tempfile,subprocess,itertools; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import score as s
# exact test against brute force on a small case
from math import comb
def brute(T,K,n):
    ks=[a+b for a,b in zip(T,K)]; tot=0
    for xs in itertools.product(*[range(max(0,k-n),min(n,k)+1) for k in ks]):
        if sum(xs)>=sum(T):
            p=1
            for x,k in zip(xs,ks): p*=comb(n,x)*comb(n,k-x)/comb(2*n,k)
            tot+=p
    return tot
for T,K in (([6,6,5],[3,4,5]),([6,6,6],[6,6,6]),([2,3,1],[4,4,4])): assert abs(s.exact(T,K,6)-brute(T,K,6))<1e-12
assert s.verdict([6]*6,[6]*6)[0]=='refuted'; assert s.verdict([6]*6,[3]*6)[0]=='supported'; assert s.verdict([5]*6,[4]*6)[0]=='undecidable', s.verdict([5]*6,[4]*6)
def build(d,skip=None,sent_fail=0,unj=0,short=0):
    R=d+'/r';G=d+'/g';os.makedirs(G);i=0
    for b in s.BIZ:
        for h in 'ab':
            for tail,arms,n in (('',['workshop-sentence','workshop-chassis'],3),('-scratch',['workshop'],1)):
                for a in arms:
                    for k in range(1,n+1):
                        run=f'nextjs__{a}__{k}';p=f'{R}/E33-{b}-{h}{tail}/runs/{run}';os.makedirs(p);i+=1
                        if skip==i: continue
                        bad=a=='workshop-sentence' and k<=sent_fail
                        json.dump(dict(arm=a,run=k,builtFinal=True,costUsd=.2,wallMs=6e4,hiddenPassed=10,hiddenTotal=10,hidden2Passed=2-bad,hidden2Total=2,hidden2=[dict(name='x',ok=True),dict(name='a date y',ok=not bad)]),open(p+'/metrics.json','w'))
                        open(f'{G}/{b}-{h}{tail}__{run}.jsonl','w').write('\n'.join(json.dumps(dict(**{'pass':x})) for x in ([True]*(19-short)+[None if unj and a=='workshop-chassis' else True])))
    return R,G
for kw,want in ((dict(),'-> refuted'),(dict(sent_fail=2),'-> supported'),(dict(skip=5),'NOT COMPLETE'),(dict(unj=1),'chassis 0/36'),(dict(short=1),'NOT COMPLETE')):
    with tempfile.TemporaryDirectory() as d:
        r=subprocess.run([sys.executable,s.__file__,*build(d,**kw)],capture_output=True,text=True); head='\n'.join(r.stdout.split('\n')[:3]); assert want in head,(kw,r.stdout,r.stderr); print('ok',kw)
        if kw==dict(sent_fail=2): print(r.stdout)
