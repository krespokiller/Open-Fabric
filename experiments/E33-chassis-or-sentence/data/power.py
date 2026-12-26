import random,math
from functools import lru_cache
random.seed(33)
C=math.comb
@lru_cache(None)
def dist(ks,n):  # null dist of sum treated successes, strata totals ks, n per arm
    d={0:1.0}
    for k in ks:
        t=C(2*n,k); e={}
        for x in range(max(0,k-n),min(n,k)+1):
            p=C(n,x)*C(n,k-x)/t
            for a,b in d.items(): e[a+x]=e.get(a+x,0)+b*p
        d=e
    return d
def sup(T,Cc,n):
    ks=tuple(sorted(a+b for a,b in zip(T,Cc))); d=dist(ks,n); s=sum(T)
    return sum(p for a,p in d.items() if a>=s-1e-9)
def wilson(k,n,z=1.645):
    p=k/n;dn=1+z*z/n;c=(p+z*z/2/n)/dn;h=z*math.sqrt(p*(1-p)/n+z*z/4/n/n)/dn;return c-h,c+h
def upper(t,c,N): # Newcombe 95% one-sided upper of diff
    p,q=t/N,c/N; l1,u1=wilson(t,N); l2,u2=wilson(c,N)
    return p-q+math.sqrt((u1-p)**2+(q-l2)**2)
def run(pt,pc,n,dstar,spread,R=4000):
    s=r=0
    for _ in range(R):
        T=[];K=[]
        for i in range(6):
            o=spread*(i-2.5)/2.5
            f=lambda p:min(1,max(0,1/(1+math.exp(-(math.log(p/(1-p))+o))))) if p<1 else 1
            a,b=f(pt),f(pc)
            T.append(sum(random.random()<a for _ in range(n)));K.append(sum(random.random()<b for _ in range(n)))
        ref=upper(sum(T),sum(K),6*n)<dstar
        su=sup(T,K,n)<=0.05
        if su and not ref: s+=1
        elif ref: r+=1
    return s/R,r/R
for n in (4,5,6,8):
    for ds in (.2,.25):
        print(n,ds,[(pc,pt,*(round(x,2) for x in run(pt,pc,n,ds,1))) for pc,pt in ((.95,.97),(.85,.9),(.8,.97),(.7,.95),(.6,.97),(.5,.5))])
