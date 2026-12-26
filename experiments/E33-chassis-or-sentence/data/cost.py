import json,glob,statistics as st,collections,sys
R=sys.argv[1]
D=collections.defaultdict(list);err=[]
for h in ('a','b','a-scratch','b-scratch'):
  for f in glob.glob(f'{R}/E33-*-{h}/runs/*/metrics.json'):
    m=json.load(open(f));seen={}
    for l in open(f.replace('metrics.json','transcript.jsonl')):
        for e in json.loads(l).get('events',[]):
            if isinstance(e,str):
                try:e=json.loads(e)
                except:continue
            g=e.get('message') if isinstance(e,dict) else None
            if isinstance(g,dict) and g.get('usage') and g.get('id'): seen[g['id']]=g['usage']
    rows=[]
    for u in seen.values():
        i,r,w=u.get('input_tokens',0),u.get('cache_read_input_tokens',0),u.get('cache_creation_input_tokens',0)
        o=(u.get('cache_creation') or {}).get('ephemeral_1h_input_tokens',0)
        rows.append((i+r+w,i*.1+r*.01+(w-o)*.125+o*.2))
    over=[x for x in rows if x[0]>1e5]
    inp_base=sum(x[1] for x in rows)/1e6; inp=sum(x[1]*(5 if x[0]>1e5 else 1) for x in rows)/1e6
    # output per request is not logged finally in the stream: solve the share of the output that was charged at the high price
    out=m['completionTokens']; rest=m['costUsd']-inp; hi=(rest-out*.5e-6)/(out*2e-6)
    D[m['arm'][9:] or 'scratch'].append(dict(cost=m['costUsd'],base=inp_base+out*.5e-6,inp=inp,hi=hi,over=len(over)/len(rows),n=len(rows),crossed=bool(over),peak=max(x[0] for x in rows)))
for a in ('sentence','chassis','scratch'):
    v=D[a];q=lambda k:st.median(x[k] for x in v)
    print(a,'n',len(v),'median cost',round(q('cost'),3),'median at the low price',round(q('base'),3),'services over 100k',sum(x['crossed'] for x in v),'median share of requests over 100k',round(q('over'),2),'median peak',q('peak'),'implied share of output at the high price: min',round(min(x['hi'] for x in v),2),'max',round(max(x['hi'] for x in v),2))
s,c=(st.median(x['base'] for x in D[a]) for a in ('sentence','chassis'));print('ratio at the low price',round(c/s,2))
