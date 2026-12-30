"""cut.py JOBS DIR OUT: for jobs with "cut", keeps only what is said after the pause in the middle: the words before it are a run-up."""
import os, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf
from common import read_jobs


def cut(job):
    f, to = job; x, sr = sf.read(f, dtype='float32'); n = sr // 100; k = len(x) // n
    e = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-7); on = e > max(-50, np.percentile(e, 95) - 38); at = np.where(on)[0]
    if len(at) < 5: return False
    edge = np.where(np.diff(at) > 1)[0]
    if not len(edge): return False
    g = max(edge, key=lambda i: at[i + 1] - at[i])
    if at[g + 1] - at[g] < 23: return False
    sf.write(to, x[max(0, at[g + 1] - 6) * n:], sr, subtype='PCM_16'); return True


if __name__ == '__main__':
    jobs = {j['id']: j for j in read_jobs(sys.argv[1])}; out = pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True); todo = []
    for f in sorted(pathlib.Path(sys.argv[2]).glob('*.wav')):
        id = f.stem.rsplit('.', 1)[0]; to = out / f.name
        if id not in jobs or to.exists(): continue
        if jobs[id].get('cut'): todo.append((f, to))
        else: os.link(f, to)
    with ProcessPoolExecutor(8) as pool: ok = list(pool.map(cut, todo, chunksize=32))
    print('CUT', len(ok), 'no clear pause in', ok.count(False))
