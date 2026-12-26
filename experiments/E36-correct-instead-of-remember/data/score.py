"""E36. Joins the marks of the readers with the arms and applies the rule written before the talks. Written before any mark was seen.
   python3 score.py marks.csv        columns: business,arm,talk,rule,reader,mark"""
import csv, sys, collections as C

rows = list(csv.DictReader(open(sys.argv[1])))
ARMS = ['plain', 'propose']
one = [r for r in rows if r['reader'] == '1']
businesses = sorted({r['business'] for r in one})

def share(rs, mark='said'):
    return 100 * sum(r['mark'] == mark for r in rs) / len(rs)

print('arm      said  part  wrong absent  | said, by business:', ' '.join(businesses))
over = {}; by = {}
for a in ARMS:
    rs = [r for r in one if r['arm'] == a]
    over[a] = share(rs); by[a] = {b: share([r for r in rs if r['business'] == b]) for b in businesses}
    print(f'{a:8}', ' '.join(f'{share(rs, m):5.1f}' for m in ('said', 'part', 'wrong', 'absent')), ' |', ' '.join(f'{by[a][b]:5.1f}' for b in businesses))
print('talks:', {f'{a} {b} {t}': round(share([r for r in one if (r['arm'], r['business'], r['talk']) == (a, b, t)])) for a in ARMS for b in businesses for t in '12'})
gain, wrong = over['propose'] - over['plain'], sum(share([r for r in one if r['arm'] == a], 'wrong') * k for a, k in (('propose', 1), ('plain', -1)))
wins = sum(by['propose'][b] > by['plain'][b] for b in businesses)
print(f"points more {gain:.1f}, more in {wins} of {len(businesses)} businesses, points more of wrong {wrong:.1f} | taken: {'propose' if gain >= 10 and wins >= 3 and wrong <= 5 else 'plain'}")
two = {(r['business'], r['arm'], r['talk'], r['rule']): r['mark'] for r in rows if r['reader'] == '2'}
if two:
    pairs = [(r, two[k]) for r in one if (k := (r['business'], r['arm'], r['talk'], r['rule'])) in two]
    print('two readers:', len(pairs), 'pairs, same mark', sum(r['mark'] == m for r, m in pairs), ', same on said or not', sum((r['mark'] == 'said') == (m == 'said') for r, m in pairs))
    for a in ARMS:
        ps = [(r, m) for r, m in pairs if r['arm'] == a]
        print(f"  {a:8} said, reader 1 {100*sum(r['mark']=='said' for r,_ in ps)/len(ps):.1f}  reader 2 {100*sum(m=='said' for _,m in ps)/len(ps):.1f}")
