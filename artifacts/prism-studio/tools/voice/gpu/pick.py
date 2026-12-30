"""Chooses the best take of every line.  pick.py JOBS OUT.json ROUND …  (a folder of takes, ROUND.scores.jsonl and ROUND.choice.jsonl)
Of the takes that say the line (judge.py), those that Whisper heard word for word come first. Among them the one that sounds best wins,
less a little for a jumpy pitch, a long stop, or an abrupt end.
Lines nobody got right, or that only came out so-so, go to OUT.redo.jsonl to be said again."""
import collections, json, math, sys
from common import avoided, read_jobs, write_jobs
from judge import aloud, judge, ok

jobs = {j['id']: j for j in read_jobs(sys.argv[1])}
OUT, ROUNDS, GOOD, F0 = sys.argv[2], sys.argv[3:], 4.0, 215  # the voice's usual pitch
rows = []
for d in ROUNDS:
    choice = {(r['id'], r['take']): r for r in read_jobs(f'{d}.choice.jsonl')}
    for r in read_jobs(f'{d}.scores.jsonl'):
        if r['id'] not in jobs: continue
        c = choice.get((r['id'], r['take']))
        if c: r['rank'], r['margin'] = c['rank'], c['margin']
        rows.append({**r, 'aloud': aloud(jobs[r['id']]), 'wav': f"{d}/{r['id']}.{r['take']}.wav"})
judge(rows)


def value(r):
    v = r['mos'] - 2 * r['per']
    v -= 1.2 * max(0, abs(math.log2((r.get('f0') or F0) / F0)) - 0.2)
    v -= 0.8 * max(0, r['gap'] - (0.75 if r['kind'] == 'line' else 0.12))
    v -= 0.4 * (r['clipped'] > 0) + 0.3 * (r['end'] > -35)
    if r['kind'] == 'line' and len(r['say']) > 14:
        pace = len(r['say']) / max(0.2, r['dur'] - max(0, r['gap'] - 0.3)); v -= 0.12 * max(0, pace - 11.5) + 0.15 * max(0, 7 - pace)
    if 'margin' in r: v += 0.04 * min(8, r['margin'])
    return round(v, 3)


by, avoid = collections.defaultdict(list), avoided()
for r in rows: by[r['id']].append(r)
best, redo = {}, []
for id, j in jobs.items():
    good = [r for r in by[id] if ok(r)]; fresh = [r for r in good if r['wav'] not in avoid] or good
    r = max([r for r in fresh if r['same']] or fresh, key=value, default=None)
    if r: best[j['key']] = {'value': value(r), **{k: r.get(k) for k in ('wav', 'say', 'aloud', 'kind', 'mos', 'f0', 'heard', 'same')}}
    if not r or value(r) < GOOD - 0.1 or r['wav'] in avoid: redo.append(j)
json.dump(best, open(OUT, 'w'), ensure_ascii=False)
write_jobs(OUT.replace('.json', '.redo.jsonl'), redo)
v = sorted(b['value'] for b in best.values()) or [0]
print('PICKED', len(best), 'of', len(jobs), 'from', len(rows), 'takes; value, worst 1%:', v[len(v) // 100], 'half over:', v[len(v) // 2], '; not word for word', sum(not b['same'] for b in best.values()), '; to say again', len(redo))
for j in redo:
    if j['key'] not in best: print('  nobody said it right:', j['say'], '| heard', [r.get('heard') for r in by[j['id']]][:3])
