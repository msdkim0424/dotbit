"""Chooses the best drawn-out take of every slow word.  pick_slow.py JOBS OUT.json ROUND …
Both listeners have to agree on the word: Whisper free to write anything, and Whisper choosing between it and the 80 words that sound
most like it. Then the take that sounds best and longest wins. Words that came out short or rough go to OUT.redo.jsonl."""
import collections, json, math, re, sys
from common import RUDE, avoided, read_jobs, write_jobs
from score import plain

F0 = 205
SAME = {'ate': ['eight'], 'rode': ['road'], 'pecks': ['pecs', 'pex'], 'mat': ['matt'], 'hum': ['hmm'], 'bee': ['b', 'be'], 'see': ['c', 'sea'], 'sea': ['c', 'see'], 'nose': ['knows'], 'sun': ['son'], 'two': ['to', 'too'],
        'four': ['for'], 'key': ['ki'], 'wave': ['waive'], 'waves': ['waives'], 'sail': ['sale'], 'tail': ['tale'], 'rain': ['reign'], 'bear': ['bare'], 'pear': ['pair', 'pare'], 'ball': ['bawl'], 'blue': ['blew'], 'one': ['won'],
        'red': ['read'], 'some': ['sum'], 'plane': ['plain'], 'jen': ['gen'], 'ben': ['benn'], 'kim': ['kym'], 'rests': ['wrests'], 'horse': ['hoarse'], 'no': ['know'], 'eight': ['ate'], 'tents': ['tense'], 'main': ['maine'],
        'tea': ['t', 'tee'], 'meat': ['meet'], 'hers': ['hurs'], 'not': ['knot'], 'maps': ['mapps'], 'in': ['inn'], 'plum': ['plumb'], 'rob': ['robb'], 'hay': ['hey'], 'reads': ['reeds'], 'corn': ['korn'], 'week': ['weak'],
        'road': ['rode'], 'pam': ['pamm'], 'pets': ['petts'], 'pack': ['pac'], 'an': ['ann'], 'ants': ['aunts'], 'ant': ['aunt'], 'by': ['bye', 'buy'], 'sam': ['samm'], 'yum': ['yumm'], 'fills': ['phils'], 'its': ['it s'], 'locks': ['lox'],
        'after': ['afta'], 'last': ['laste'], 'mum': ['mom']}


def rate(r):
    """(score, seconds it is held) of one take, or None when it can't be used."""
    w = plain(r['say']); h = plain(r.get('heard') or ''); c = r['choice']; a = r['align']
    same = r['right'] or h in SAME.get(w, []) or h.replace(' ', '') == w.replace(' ', '')
    if RUDE.search(h) or r.get('clipped', 1) or not r.get('mos') or not r.get('f0') or not a.get('seg'): return None
    if c.get('rank') != 1 and not (c.get('rank') == 2 and c['picked'] in SAME.get(w, [])): return None
    if not same and not (c['margin'] > 1.5 and len(h.split()) <= 1): return None
    off = abs(math.log2(r['f0'] / F0))
    if off > 0.55: return None
    long = a['span'] if a['weak'] > -1.2 else r['dur'] - r['gap']
    return round(r['mos'] + 0.9 * min(long, 1.7) - max(0, off - 0.15) + 0.35 * same + 0.05 * min(6, c['margin']) - 2 * (r['gap'] > 0.3)
                 - 0.15 * min(3, max(0, -a['weak'] - 0.5)) - 0.5 * max(0, long - 2.4), 3), round(long, 2)


if __name__ == '__main__':
    jobs, out, rounds = read_jobs(sys.argv[1]), sys.argv[2], sys.argv[3:]
    by = collections.defaultdict(list)
    for d in rounds:
        align, choice = ({(r['id'], r['take']): r for r in read_jobs(f'{d}.{x}.jsonl')} for x in ('align', 'choice'))
        for r in read_jobs(f'{d}.scores.jsonl'):
            k = (r['id'], r['take']); r.update(align=align.get(k, {}), choice=choice.get(k, {}), wav=f"{d}/{r['id']}.{r['take']}.wav"); got = rate(r)
            if got: by[r['say']].append((*got, r))
    best, redo, avoid = {}, [], avoided()
    for w in sorted({j['say'] for j in jobs}):
        score, long, r = max([g for g in by[w] if g[2]['wav'] not in avoid] or by[w], key=lambda g: g[0], default=(0, 0, None))
        if r:
            seg = r['align']['seg']
            best[f'slow|{w}'] = {'value': score, 'long': long, 'wav': r['wav'], 'say': w, 'aloud': plain(w), 'kind': 'slow', 'a': max(0, round(seg[0][1] / 100 - 0.06, 2)), 'b': round(seg[-1][2] / 100 + 0.2, 2), 'mos': r['mos'], 'heard': r['heard']}
        if not r or long < 0.8 or r['mos'] < 3.7: redo += [j for j in jobs if j['say'] == w]
    json.dump(best, open(out, 'w'), ensure_ascii=False)
    write_jobs(out.replace('.json', '.redo.jsonl'), redo)
    v = sorted(b['long'] for b in best.values()) or [0]
    print('PICKED', len(best), 'slow words; held, half over', v[len(v) // 2], 's; to say again', len({j['say'] for j in redo}))
