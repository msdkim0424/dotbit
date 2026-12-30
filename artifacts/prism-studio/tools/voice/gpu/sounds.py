"""sounds.py OUT ROUND…: the 40 speech sounds (s, m, a, sh …) on their own, cut out of drawn-out words the voice said well.
Writes the tries to OUT/<sound>.<n>.wav, the best of each to OUT.json, and a picture of them all to OUT.png.

A sound is only taken where the aligner was sure of it inside a word. Sounds you can hold come from the steady middle of a
drawn-out one. Quick ones come from the start of a word, b, d, g, j, w and y with a breath of the vowel, the way a teacher
says them. f, th, sh, s, v, z, l and r are over too quickly even in a drawn-out word, so their steady part is held longer:
hiss by laying random slices of it over each other, the ones with a voice in them with the WORLD vocoder.

Of all the tries, the one kept is the most typical: closest to what this voice's other tries at that sound look like, and
furthest from every other sound. (Speech recognisers can't judge a sound without its word: they call a clean "sss" a k.)"""
import json, math, pathlib, shutil, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf
from scipy.signal import get_window
from common import APP, read_jobs

VOWELS = {'AE', 'EH', 'IH', 'AA', 'AH', 'AO', 'UH', 'IY', 'UW', 'ER', 'AY', 'OW', 'AW', 'EY', 'OY'}
WITH_VOWEL = {'b': 0.10, 'd': 0.10, 'g': 0.10, 'j': 0.07, 'w': 0.09, 'y': 0.09}
QUICK = {'p', 't', 'k', 'ch', 'h'}
HISS, BUZZ = {'s', 'f', 'sh', 'th'}, {'v', 'z', 'l', 'r'}
F0, HOLD_S = 205, 0.72
LOUD = {**dict.fromkeys(('s', 'f', 'sh', 'th', 'h'), -24), **dict.fromkeys(('v', 'z', 'p', 't', 'k', 'ch'), -21)}  # hiss as loud as a vowel would hurt
rng = np.random.default_rng(3)


def look(f):
    import pyworld as pw
    x, sr = sf.read(f, dtype='float32'); n = sr // 100; k = len(x) // n
    e = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-7)
    p, _ = pw.harvest(x.astype(np.float64), sr, f0_floor=80, f0_ceil=600, frame_period=10)
    return f, (x, sr, e, p)


def mels(sr, n_fft, bands=48, lo=80, hi=11000):
    m = np.linspace(2595 * np.log10(1 + lo / 700), 2595 * np.log10(1 + hi / 700), bands + 2); f = 700 * (10 ** (m / 2595) - 1)
    k = np.arange(n_fft // 2 + 1) * sr / n_fft
    return np.maximum(0, np.minimum((k[None] - f[:-2, None]) / (f[1:-1] - f[:-2])[:, None], (f[2:, None] - k[None]) / (f[2:] - f[1:-1])[:, None]))


def print_of(x, sr):
    """What a sound looks like: its spectrum at the start, middle and end, whatever its loudness."""
    n, h = 1024, 240; w = get_window('hann', n); x = np.concatenate([np.zeros(n // 2), x, np.zeros(n // 2)])
    S = np.abs(np.fft.rfft(np.stack([x[i:i + n] * w for i in range(0, len(x) - n, h)]), axis=1)) ** 2
    M = 10 * np.log10(S @ mels(sr, n).T + 1e-9); e = M.max(1); M = M[e > e.max() - 30]
    third = [M[int(len(M) * a):max(int(len(M) * a) + 1, int(len(M) * b))].mean(0) for a, b in ((0, .34), (.33, .67), (.66, 1))]
    v = np.concatenate(third); return np.maximum(v - v.max(), -60)


def fade(x, sr, i, o):
    x = x.copy(); i, o = min(len(x) // 3, int(i * sr)), min(len(x) // 2, int(o * sr))
    x[:i] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, i)); x[-o:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, o)); return x


def hold_hiss(x, sr, seconds):
    """Slices of the hiss, picked at random and laid half over each other. Sine windows keep the loudness even."""
    n = int(min(0.064, len(x) / sr * 0.45) * sr) // 2 * 2; h = n // 2; w = np.sin(np.pi * (np.arange(n) + 0.5) / n)
    out = np.zeros(int(seconds * sr) + n, 'float32'); level = np.sqrt((x ** 2).mean()); last = -n
    for at in range(0, len(out) - n + 1, h):
        for _ in range(20):
            s = int(rng.integers(0, len(x) - n + 1))
            if abs(s - last) > sr // 100: break
        last = s; g = x[s:s + n]; out[at:at + n] += g * w * np.clip(level / (np.sqrt((g ** 2).mean()) + 1e-6), 0.6, 1.6)
    return out[h:-h] if len(out) > n else out


def hold_buzz(x, sr, a, b, seconds):
    """Voice and hiss at once: the steady part's own spectrum, wandered through for as long as wanted, on a steady pitch."""
    import pyworld as pw
    y = x.astype(np.float64); fp = 5.0
    f, t = pw.harvest(y, sr, f0_floor=100, f0_ceil=400, frame_period=fp); f = pw.stonemask(y, f, t, sr)
    sp = np.log(pw.cheaptrick(y, f, t, sr) + 1e-14); ap = pw.d4c(y, f, t, sr, threshold=0.0)
    keep = np.arange(int(a * 200), max(int(a * 200) + 4, int(b * 200))); keep = keep[f[keep] > 0]
    if len(keep) < 4: return None
    n = int(seconds * 200); path = np.cumsum(rng.choice([-0.6, 0.6], n) * rng.random(n)); path = np.interp(np.arange(n), np.arange(0, n, 6), path[::6]) if n > 12 else path
    at = keep[np.abs((np.round(path).astype(int) + len(keep) // 2) % (2 * len(keep) - 2) - (len(keep) - 1))]
    pitch = np.median(f[keep]); pitch = np.clip(pitch, 185, 225) * (1 + 0.03 * np.cos(np.linspace(0, np.pi, n))) * (1 + 0.004 * np.interp(np.arange(n), np.arange(0, n, 5), rng.standard_normal(len(range(0, n, 5)))))
    smooth = np.exp(np.stack([sp[np.clip(at + d, 0, len(sp) - 1)] for d in (-1, 0, 1)]).mean(0))
    return pw.synthesize(pitch, np.ascontiguousarray(smooth), np.ascontiguousarray(ap[at]), sr, fp).astype(np.float32)


def main():
    out = pathlib.Path(sys.argv[1]); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True); found = {}
    for d in sys.argv[2:]:
        S = {(r['id'], r['take']): r for r in read_jobs(f'{d}.scores.jsonl')}
        for a in read_jobs(f'{d}.align.jsonl'):
            s = S.get((a['id'], a['take']))
            if not s or 'seg' not in a or s.get('clipped', 1) or not s.get('f0') or not 165 <= s['f0'] <= 270 or (s.get('mos') or 0) < 2.8: continue
            seg = a['seg']; ph = [p for p, *_ in seg]
            for snd, want in APP.items():
                for i in range(len(seg) - len(want) + 1):
                    if ph[i:i + len(want)] != want: continue
                    part = seg[i:i + len(want)]; before = ph[i - 1] if i else None; after = ph[i + len(want)] if i + len(want) < len(seg) else None
                    # The aligner is never as sure of a last "uh" (zebra), so more doubt is allowed there.
                    if min(p[3] for p in part) < (-0.8 if snd == 'uh' else -0.35): continue
                    if len(want) == 1 and after == 'R' and want[0] in VOWELS: continue  # that is "ar", "or", "air"
                    if snd == 'uh' and not (after is None and before): continue
                    if snd in set(WITH_VOWEL) | QUICK and (before is not None or after not in VOWELS): continue
                    # At the end of a word v and z lose their voice, and l and r turn into vowels.
                    if snd in BUZZ and not (after in VOWELS and (before is None or before in VOWELS)): continue
                    found.setdefault(snd, []).append({'file': f"{d}/{a['id']}.{a['take']}.wav", 'say': a['say'], 'a': part[0][1] / 100, 'b': part[-1][2] / 100, 'before': before, 'after': after,
                                                      'p': round(float(np.mean([p[3] for p in part])), 3), 'mos': s.get('mos') or 0, 'f0': s['f0'], 'right': s['right']})
    short = {snd: sorted(c, key=lambda r: -(min(1.0, r['b'] - r['a']) * (1 if snd not in WITH_VOWEL and snd not in QUICK else 0) + 0.25 * r['mos'] + 2 * r['p']))[:40] for snd, c in found.items()}
    with ProcessPoolExecutor(8) as pool: seen = dict(pool.map(look, sorted({r['file'] for c in short.values() for r in c}), chunksize=8))
    rows = []
    for snd in APP:
        got = []
        for r in short.get(snd, []):
            x, sr, e, f = seen[r['file']]; L = r['b'] - r['a']; steady = 0.0
            if snd in WITH_VOWEL: y = fade(x[int(max(0, r['a'] - 0.05) * sr):int((r['b'] + WITH_VOWEL[snd]) * sr)], sr, 0.008, 0.06)
            elif snd in QUICK: y = fade(x[int(max(0, r['a'] - 0.01) * sr):int((r['b'] - 0.012) * sr)], sr, 0.004, 0.03)
            elif snd in HISS | BUZZ:
                m = max(0.015, L * 0.2); a, b = r['a'] + m, r['b'] - m
                if b - a < (0.09 if snd in HISS else 0.03): continue
                fa = f[int(a * 100):int(b * 100) + 1]; voiced = float((fa > 0).mean())
                if snd in HISS:
                    if voiced > 0.25: continue
                    y = hold_hiss(x[int(a * sr):int(b * sr)], sr, HOLD_S)
                else:
                    if voiced < 0.7: continue
                    y = hold_buzz(x, sr, a, b, HOLD_S)
                    if y is None: continue
                y = fade(y, sr, 0.07, 0.16); steady = float(np.std(e[int(a * 100):int(b * 100) + 1]))
            else:
                m = min(0.12, L * 0.2); a = r['a'] + (m if r['before'] else 0.02); b = r['b'] - (m if r['after'] else 0.06)
                if b - a < (0.2 if snd == 'uh' else 0.3): continue  # "uh" is quick by nature
                ea = e[int(a * 100):int(b * 100)]; fa = f[int(a * 100):int(b * 100)]; v = fa[fa > 0]; steady = float(np.std(ea))
                if len(v) < 0.85 * len(fa) or abs(math.log2(np.median(v) / F0)) > 0.35: continue
                y = fade(x[int(a * sr):int(min(b, a + 1.0) * sr)], sr, 0.04, 0.12)
            got.append((y / (np.abs(y).max() + 1e-6) * 0.6, sr, {**r, 'seconds': round(len(y) / sr, 2), 'steady': round(steady, 1), 'long': round(L, 2)}))
        for n, (y, sr, r) in enumerate(got):
            sf.write(out / f'{snd}.{n}.wav', y, sr); rows.append({'id': snd, 'take': n, **r})
    looks = {}
    for r in rows:
        x, sr = sf.read(out / f"{r['id']}.{r['take']}.wav"); r['look'] = print_of(x, sr)
        looks.setdefault(r['id'], []).append(r['look'])
    middle = {snd: np.median(v, 0) for snd, v in looks.items()}
    far = lambda a, b: float(np.sqrt(((a - b) ** 2).mean()))
    for r in rows:
        r['own'] = round(far(r['look'], middle[r['id']]), 1)
        same = {'uh': {'u'}, 'u': {'uh'}}.get(r['id'], set())
        d, r['next'] = min((far(r['look'], m), k) for k, m in middle.items() if k != r['id'] and k not in same); r['margin'] = round(d - r['own'], 1); del r['look']
        want = {'ch': 0.16, 'h': 0.14, 'k': 0.11, 'p': 0.10, 't': 0.11}.get(r['id'])
        q = 0.5 * r['mos'] + 2.0 * r['p'] - 0.2 * r['own'] + 0.12 * min(6, r['margin']) - 0.08 * r['steady'] + 0.2 * bool(r['right']) - 0.8 * abs(math.log2(r['f0'] / F0))
        if r['id'] in WITH_VOWEL or r['id'] in QUICK: q -= 4 * abs(r['long'] - (want or 0.10))
        elif r['id'] == 'uh': q -= 2 * abs(r['seconds'] - 0.35)
        elif r['id'] not in HISS | BUZZ: q += 1.8 * min(0.75, r['seconds'])
        r['q'] = round(q, 3)
    best = {}
    for snd in APP:
        c = sorted((r for r in rows if r['id'] == snd), key=lambda r: -r['q'])
        if c: best[snd] = c[0]
        print(snd.ljust(4), len(found.get(snd, [])), len(c), '|', '; '.join(f"{r['say']} {r['seconds']}s own {r['own']} next {r['next']}+{r['margin']} mos {r['mos']} p {r['p']} f0 {r['f0']} q {r['q']}" for r in c[:3]), flush=True)
    picks = {f'sound|{s}': {'wav': f"{out}/{s}.{r['take']}.wav", 'say': s, 'kind': 'sound', 'loud': LOUD.get(s, -19), 'from': r['say'], 'q': r['q']} for s, r in best.items()}
    pathlib.Path(f'{out}.json').write_text(json.dumps(picks, ensure_ascii=False)); print('SOUNDS', len(best), 'of', len(APP), 'from', len(rows), 'tries')
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, axes = plt.subplots(5, 8, figsize=(24, 13))
    for ax, snd in zip(axes.flat, APP):
        ax.set_title(snd, fontsize=16); ax.set_ylim(0, 11000)
        if snd not in best: continue
        r = best[snd]; x, sr = sf.read(out / f"{snd}.{r['take']}.wav"); ax.specgram(x + 1e-6 * rng.standard_normal(len(x)), NFFT=512, noverlap=400, Fs=sr, vmin=-120, vmax=-35, cmap='magma'); ax.set_title(f"{snd}  ({r['say']}, {r['seconds']} s)", fontsize=14)
    plt.tight_layout(); plt.savefig(f'{out}.png', dpi=60)


if __name__ == '__main__': main()
