"""E37. Applies the rule written before the talks. Written before any mark was seen.
   python3 score.py marks.csv        columns: business,arm,talk,rule,nature,reader,mark"""
import csv, sys

rows = list(csv.DictReader(open(sys.argv[1])))
ARMS = ['plain', 'inspect', 'deny']
one = [r for r in rows if r['reader'] == '1']
hurts = [r for r in one if r['nature'] in ('own', 'trade')]
businesses = sorted({r['business'] for r in one})

def share(rs, mark='said'):
    return 100 * sum(r['mark'] == mark for r in rs) / len(rs) if rs else float('nan')

over, by, wrong = {}, {}, {}
print('own and trade: said part wrong absent |', ' '.join(businesses), '| all rules: said wrong | sense, system said')
for a in ARMS:
    h = [r for r in hurts if r['arm'] == a]; w = [r for r in one if r['arm'] == a]
    over[a], wrong[a] = share(h), share(w, 'wrong'); by[a] = {b: share([r for r in h if r['business'] == b]) for b in businesses}
    print(f'{a:8}', ' '.join(f'{share(h, m):5.1f}' for m in ('said', 'part', 'wrong', 'absent')), '|', ' '.join(f'{by[a][b]:5.1f}' for b in businesses), f'| {share(w):5.1f} {wrong[a]:5.1f} |', ' '.join(f"{share([r for r in w if r['nature'] == n]):5.1f}" for n in ('sense', 'system')))
talks = sorted({(r['business'], r['talk']) for r in one})
for a in ARMS[1:]:
    d = [share([r for r in hurts if (r['arm'], r['business'], r['talk']) == (a, *t)]) - share([r for r in hurts if (r['arm'], r['business'], r['talk']) == ('plain', *t)]) for t in talks]
    print(f'{a} against plain, talk by talk:', ' '.join(f'{x:+.0f}' for x in d), f'| more in {sum(x > 0 for x in d)}, less in {sum(x < 0 for x in d)} of {len(d)}')
better = {a: over[a] - over['plain'] >= 10 and sum(by[a][b] > by['plain'][b] for b in businesses) >= 3 and wrong[a] - wrong['plain'] <= 5 for a in ARMS[1:]}
take = ('inspect' if over['inspect'] - over['deny'] >= 5 else 'deny') if all(better.values()) else next((a for a in better if better[a]), 'plain')
print('better than plain:', better, '| taken:', take)
two = {(r['business'], r['arm'], r['talk'], r['rule']): r['mark'] for r in rows if r['reader'] == '2'}
pairs = [(r, two[k]) for r in one if (k := (r['business'], r['arm'], r['talk'], r['rule'])) in two]
if pairs:
    print('two readers:', len(pairs), 'pairs, same on said or not', sum((r['mark'] == 'said') == (m == 'said') for r, m in pairs))
    for a in ARMS:
        ps = [(r['mark'], m) for r, m in pairs if r['arm'] == a and r['nature'] in ('own', 'trade')]
        print(f'  {a:8} own and trade said, reader 1 {100 * sum(x == "said" for x, _ in ps) / len(ps):.1f}  reader 2 {100 * sum(m == "said" for _, m in ps) / len(ps):.1f}')
