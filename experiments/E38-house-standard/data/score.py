"""E38. Applies the rule written before the builds. Written before any result was seen.
   python3 score.py tests.csv builds.csv
   tests.csv: business,order,arm,exam,test,nature,pass    builds.csv: business,order,arm,usd,minutes,rough_passed,rough_judged,..."""
import csv, sys, collections as C

T, B = (list(csv.DictReader(open(f))) for f in sys.argv[1:3])
mean = lambda xs: sum(xs) / len(xs) if xs else float('nan')
share = lambda rs: 100 * mean([r['pass'] == '1' for r in rs])
pairs = sorted({(r['business'], r['order']) for r in T if r['arm'] in ('order', 'house')})
of = lambda arm, p=None, **k: [r for r in T if r['arm'] == arm and (p is None or (r['business'], r['order']) == p) and all(r[a] in b for a, b in k.items())]
print('pair                 order  house   rules only: order house')
for p in pairs: print(f'{p[0]:12} {p[1]:>4}', f'{share(of("order", p)):9.1f} {share(of("house", p)):6.1f}', f'{share(of("order", p, exam=["rules"])):15.1f} {share(of("house", p, exam=["rules"])):6.1f}')
m = {a: mean([share(of(a, p)) for p in pairs]) for a in ('order', 'house')}
rules = {a: mean([share(of(a, p, exam=['rules'])) for p in pairs]) for a in m}
print('mean', {a: round(x, 1) for a, x in m.items()}, 'rules only', {a: round(x, 1) for a, x in rules.items()})
for n in ('own', 'trade', 'sense', 'system'): print(f'  {n:7}', {a: round(share(of(a, nature=[n])), 1) for a in m}, 'tests', len(of('order', nature=[n])))
was = {(r['business'], r['order'], r['exam'], r['test']): r['pass'] == '1' for r in of('order')}
now = {(r['business'], r['order'], r['exam'], r['test']): r['pass'] == '1' for r in of('house')}
broke = [k for k in was if was[k] and not now[k]]; mended = [k for k in was if not was[k] and now[k]]
broken = 100 * len(broke) / max(1, sum(was.values()))
print('mended', len(mended), 'broken', len(broke), f'({broken:.1f}% of what passed)')
usd = {a: mean([float(b['usd']) for b in B if b['arm'] == a]) for a in m}
rough = {a: 100 * sum(int(b['rough_passed']) for b in B if b['arm'] == a) / max(1, sum(int(b['rough_judged']) for b in B if b['arm'] == a)) for a in m}
wins = sum(share(of('house', p)) > share(of('order', p)) for p in pairs)
print('dollars', {a: round(x, 3) for a, x in usd.items()}, f'x{usd["house"] / usd["order"]:.2f}', '| rough', {a: round(x, 1) for a, x in rough.items()})
c = {'8 points': m['house'] - m['order'] >= 8, '6 of 8 pairs': wins >= 6, 'rough not worse': rough['house'] >= rough['order'], 'cost': usd['house'] <= 1.5 * usd['order'], 'breaks 3% at most': broken <= 3}
print(f'house better in {wins} of {len(pairs)} pairs |', c, '| taken:', all(c.values()), '| goal of 90% of the rules:', rules['house'] >= 90)
