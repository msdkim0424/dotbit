"""verify.py FINAL WORK: turns the finished MP3s back into sound and has the listeners go over exactly what ships.
A take that sounds wrong as an MP3 goes on the list to avoid (common.avoided) and in WORK.wrong, and record.sh picks another one.
An MP3 that was listened to before isn't listened to again."""
import collections, json, pathlib, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from common import AVOID, RUDE, avoided, read_jobs, write_jobs
from judge import judge, ok
from pick_slow import SAME

final, work = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); shutil.rmtree(work, ignore_errors=True); work.mkdir(parents=True)
made, picks = json.load(open(final / 'made.json'))['clips'], {k: p for k, p in json.load(open(final / 'masters.json')).items() if p['kind'] != 'sound'}
name = lambda key: pathlib.Path(made[key]['file']).stem
store = pathlib.Path(f'{work}.heard.json'); heard = json.load(open(store)) if store.exists() else {}
jobs = [{'id': name(k), 'say': p['say'], 'kind': p['kind']} for k, p in picks.items() if name(k) not in heard]
if jobs:
    decode = lambda j: subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(final / f"{j['id']}.mp3"), '-ac', '1', '-ar', '24000', str(work / f"{j['id']}.0.wav")], check=True)
    with ThreadPoolExecutor(8) as pool: list(pool.map(decode, jobs))
    write_jobs(f'{work}.jsonl', jobs)
    subprocess.run([sys.executable, '-u', 'score.py', f'{work}.jsonl', str(work), f'{work}.scores.jsonl'], check=True)
    subprocess.run([sys.executable, '-u', 'choose_word.py', f'{work}.jsonl', str(work), f'{work}.choice.jsonl'], check=True)
    choice = {r['id']: r for r in read_jobs(f'{work}.choice.jsonl')}; aloud = {name(k): p['aloud'] for k, p in picks.items()}
    new = [{**r, 'aloud': aloud[r['id']], **{k: v for k, v in choice.get(r['id'], {}).items() if k in ('rank', 'margin', 'picked')}} for r in read_jobs(f'{work}.scores.jsonl')]
    judge(new); heard.update({r['id']: r for r in new}); store.write_text(json.dumps(heard, ensure_ascii=False))


def fine(r):
    if r['kind'] != 'slow': return ok(r)
    # The sounds of a drawn-out word are written down any which way, so only the words count.
    return not RUDE.search(r.get('heard') or '') and (r['same'] or r['rank'] == 1 or r['picked'] in SAME.get(r['say'], []))


by, wrong = collections.defaultdict(list), []
for k in picks:
    r = heard[name(k)]; by[r['kind']].append(r)
    if not fine(r): wrong.append((k, r))
for kind, rows in by.items():
    mos = sorted(r.get('mos') or 0 for r in rows)
    print(f"VERIFIED {kind}: {len(rows)} clips, {100 * sum(r['same'] for r in rows) / len(rows):.1f}% heard word for word; sounds like {mos[len(mos) // 20]} at worst (1 in 20), {mos[len(mos) // 2]} in the middle, of 5")
print(len(wrong), 'sound wrong')
for k, r in wrong[:40]: print('   ', r['kind'], '|', r['say'], '| heard:', r.get('heard'))
pathlib.Path(f'{work}.wrong').write_text(''.join(k + '\n' for k, _ in wrong))
AVOID.write_text('\n'.join(sorted(avoided() | {picks[k]['take'] for k, _ in wrong})))
