"""E38. Turns the exams and sessions into tests.csv. python3 collect.py RAW IDEAS OUT.csv"""
import csv, glob, json, os, re, sys
raw, ideas, out = sys.argv[1:4]
w = csv.writer(open(out, 'w'), lineterminator='\n'); w.writerow(['business', 'order', 'arm', 'exam', 'test', 'nature', 'pass'])
for f in sorted(glob.glob(f'{raw}/*.exam.txt')):
    b, r, arm = os.path.basename(f)[:-9].split('-')
    tests = json.load(open(f'{ideas}/{b}/tests.json'))
    text = open(f).read()
    for exam, suite in (('rules', 'exam'), ('hazards', 'dangers')):
        m = re.search(rf'{b}-{suite}: (\d+) of (\d+)(?:, fails (.*))?', text)
        assert m, f'{f}: no {suite}'
        fails = set((m[3] or '').split()); mine = [t for t in tests if t['exam'] == exam]
        assert len(mine) == int(m[2]) and len(fails) == int(m[2]) - int(m[1]) and fails <= {t['test'] for t in mine}, f
        for t in mine: w.writerow([b, r, arm, exam, t['test'], t['nature'], int(t['test'] not in fails)])
