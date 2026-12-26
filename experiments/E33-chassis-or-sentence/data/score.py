"""Scores E33 by the rules of its record. Written while the builds ran, before any result was split by arm.
   python3 score.py RESULTS_DIR ROUGH_PASS_DIR [--csv FILE]
RESULTS_DIR holds E33-<business>-<half>[-scratch]/; ROUGH_PASS_DIR holds <business>-<half>[-scratch]__<run>.jsonl.
Refuses to print anything while a service or its rough treatment is missing. Prints counts, never a name of a check."""
import csv, json, math, os, random, re, statistics, sys
from collections import defaultdict
from functools import lru_cache
BIZ = ['lending', 'collections', 'payouts', 'marketplace', 'salon', 'rides']
ARMS = {'workshop-sentence': ('sentence', 36), 'workshop-chassis': ('chassis', 36), 'workshop': ('scratch', 12)}
DSTAR, CHECKS, C = 0.20, 20, math.comb

def exact(T, K, n):
    """One-sided p of the exact test stratified by business, n services per arm in each."""
    d = {0: 1.0}
    for k in (a + b for a, b in zip(T, K)):
        e = defaultdict(float)
        for x in range(max(0, k - n), min(n, k) + 1):
            for a, p in d.items(): e[a + x] += p * C(n, x) * C(n, k - x) / C(2 * n, k)
        d = e
    return sum(p for a, p in d.items() if a >= sum(T))
def wilson(k, n, z=1.6448536):
    p = k / n; dn = 1 + z * z / n; c = (p + z * z / 2 / n) / dn; h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / dn
    return c - h, c + h
def limits(t, c, n):
    """Newcombe 95% one-sided lower and upper limits of t/n - c/n."""
    p, q = t / n, c / n; (l1, u1), (l2, u2) = wilson(t, n), wilson(c, n)
    return p - q - math.sqrt((p - l1) ** 2 + (u2 - q) ** 2), p - q + math.sqrt((u1 - p) ** 2 + (q - l2) ** 2)
def verdict(T, K, n=6):
    lo, up = limits(sum(T), sum(K), n * len(T)); p = exact(T, K, n)
    return ('refuted' if up < DSTAR else 'supported' if p <= 0.05 else 'undecidable'), lo, up, p

def load(results, rough):
    rows, missing = [], []
    for b in BIZ:
        for h in 'ab':
            for tail in ('', '-scratch'):
                d = f'{b}-{h}{tail}'; folder = os.path.join(results, 'E33-' + d, 'runs')
                for run in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
                    f = os.path.join(folder, run, 'metrics.json')
                    if not os.path.exists(f): missing.append(f'{d} {run}: no result'); continue
                    m = json.load(open(f)); arm = ARMS[m['arm']][0]
                    bad2 = [t for t in m.get('hidden2') or [] if not t.get('ok', t.get('pass'))]
                    r = dict(business=b, half=h, arm=arm, run=m['run'], built=bool(m['builtFinal']), cost_usd=round(m['costUsd'], 4), minutes=round(m['wallMs'] / 6e4, 1),
                             rules=m.get('hiddenPassed') or 0, rules_of=m.get('hiddenTotal') or 0, hazards=m.get('hidden2Passed') or 0, hazards_of=m.get('hidden2Total') or 0,
                             date_hazards_failed=sum(bool(re.search(r'\bdates?\b|calendar|\bday\b', str(t.get('name', '')), re.I)) for t in bad2))
                    g = os.path.join(rough, f'{d}__{run}.jsonl')
                    if os.path.exists(g):
                        c = [json.loads(l)['pass'] for l in open(g) if l.strip()]
                        if len(c) != CHECKS: missing.append(f'{d} {run}: {len(c)} checks of {CHECKS}'); continue
                        r.update(rough=c.count(True), rough_failed=c.count(False), rough_unjudged=c.count(None))
                    elif not r['built']: r.update(rough=0, rough_failed=0, rough_unjudged=0)
                    else: missing.append(f'{d} {run}: no rough treatment'); continue
                    two = r['built'] and r['rules_of'] > 0 and r['rules'] == r['rules_of'] and r['hazards_of'] > 0 and r['hazards'] == r['hazards_of']
                    r['whole_two'] = two
                    r['whole_judged'] = two and r['rough'] > 0 and r['rough_failed'] == 0
                    r['whole'] = r['whole_judged'] and r['rough_unjudged'] == 0
                    rows.append(r)
    for _, (arm, n) in ARMS.items():
        have = sum(r['arm'] == arm for r in rows)
        if have != n: missing.append(f'{arm}: {have} of {n}')
    return rows, missing

def main():
    rows, missing = load(sys.argv[1], sys.argv[2])
    if missing: print('NOT COMPLETE, nothing is scored:', *missing, sep='\n  '); sys.exit(1)
    if '--csv' in sys.argv:
        with open(sys.argv[sys.argv.index('--csv') + 1], 'w', newline='') as f:
            w = csv.DictWriter(f, rows[0].keys(), lineterminator='\n'); w.writeheader(); w.writerows(rows)
    def by(arm, key): return [sum(bool(r[key]) for r in rows if r['arm'] == arm and r['business'] == b) for b in BIZ]
    for key, label in (('whole', 'THE RULE: rules, hazards and rough treatment'), ('whole_two', 'beside it: without the rough treatment'), ('whole_judged', 'beside it: unjudged checks left out')):
        T, K, Z = (by(a, key) for a in ('chassis', 'sentence', 'scratch')); v, lo, up, p = verdict(T, K)
        print(f'{label}\n  chassis {sum(T)}/36 {T}  sentence {sum(K)}/36 {K}  scratch {sum(Z)}/12 {Z}\n  difference {100 * (sum(T) - sum(K)) / 36:.1f} points, limits {100 * lo:.1f} to {100 * up:.1f}, p {p:.4f} -> {v}')
    for arm in ('sentence', 'chassis', 'scratch'):
        R = [r for r in rows if r['arm'] == arm]; s = lambda k: sum(r[k] for r in R)
        print(f"{arm}: built {s('built')}/{len(R)}, rules {s('rules')}/{s('rules_of')}, hazards {s('hazards')}/{s('hazards_of')}, rough {s('rough')} passed {s('rough_failed')} failed {s('rough_unjudged')} unjudged, "
              f"services that fail a hazard of dates {sum(r['date_hazards_failed'] > 0 for r in R)}, median cost {statistics.median(r['cost_usd'] for r in R):.3f}, total {s('cost_usd'):.2f}")
    m = [statistics.median(r['cost_usd'] for r in rows if r['arm'] == a) for a in ('chassis', 'sentence')]
    print(f'median cost, chassis over sentence: {m[0] / m[1]:.2f} (at most 1.5: {m[0] / m[1] <= 1.5})')
if __name__ == '__main__': main()
