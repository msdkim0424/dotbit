"""finish.py OUT PICKS.json…: the chosen takes, tidied and saved as small MP3s, and OUT/made.json, the list of them.
PICKS: {key: {wav, kind, a?, b?, loud?}} (a, b: the seconds to keep).
Silence at the ends is trimmed, long stops inside a line are shortened, loudness is evened out, and the edges fade.
A file is named after what is in it, so a clip that changes gets a new name and no device keeps an old one.
What went into each MP3 is kept as FLAC in OUT/masters, with its own PICKS file, so changing the MP3s needs no new recording."""
import hashlib, json, pathlib, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pyloudnorm as pyln, soundfile as sf
from scipy.signal import butter, sosfiltfilt

VOICE = 'moss-tts-1.5:host-33:v1'
RATE = {'line': '32k'}  # 40k for the short ones, which suffer first: at 24k, listeners marked single words down from 4.2 to 4.0
LOUD, LONGEST_STOP, SHORTER = -18.0, 0.62, 0.5


def tidy(x, sr, kind, loud):
    x = sosfiltfilt(butter(2, 65, 'highpass', fs=sr, output='sos'), x)
    n = sr // 100; k = len(x) // n
    e = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-7)
    top = np.percentile(e, 95); on = np.where(e > max(-56, top - 42))[0]
    a, b = max(0, on[0] - 4), min(len(e), on[-1] + 10)
    if kind == 'line':  # shorten long stops
        quiet = e < top - 36; keep = np.ones(len(e), bool); i = on[0]
        while i < on[-1]:
            if not quiet[i]: i += 1; continue
            j = i
            while j < on[-1] and quiet[j]: j += 1
            if (j - i) / 100 > LONGEST_STOP:
                drop = (j - i) - int(SHORTER * 100); m = i + ((j - i) - drop) // 2; keep[m:m + drop] = False
            i = j
        parts, i = [], a
        while i < b:
            j = i
            while j < b and keep[j] == keep[i]: j += 1
            if keep[i]: parts.append(x[i * n:j * n])
            i = j
        x = parts[0]; f = int(0.01 * sr); r = np.linspace(0, 1, f)
        for p in parts[1:]: x = np.concatenate([x[:-f], x[-f:] * (1 - r) + p[:f] * r, p[f:]])  # a quiet join, so a short crossfade is enough
    else: x = x[a * n:b * n].copy()
    i, o = int(0.006 * sr), int(0.035 * sr)
    x[:i] *= np.linspace(0, 1, i); x[-o:] *= np.linspace(1, 0, o) ** 1.5
    short = len(x) <= 0.5 * sr
    l = pyln.Meter(sr, block_size=min(0.4, max(0.1, len(x) / sr)) if short else 0.4).integrated_loudness(np.concatenate([x, np.zeros(int(0.5 * sr) - len(x))]) if short else x)
    return x * 10 ** (np.clip(loud - l, -20, 24) / 20) if np.isfinite(l) else x


def one(job):
    key, p, out = job
    x, sr = sf.read(p['wav'], dtype='float64')
    if 'a' in p: x = x[int(p['a'] * sr):int(p['b'] * sr)]
    y = tidy(x, sr, p['kind'], p.get('loud', LOUD))
    mp3 = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', 'alimiter=limit=0.84:attack=2:release=40:level=0', '-ar', '24000', '-ac', '1',
                          '-c:a', 'libmp3lame', '-b:a', RATE.get(p['kind'], '40k'), '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=y.astype(np.float32).tobytes(), check=True, capture_output=True).stdout
    name = hashlib.sha1(mp3).hexdigest()[:12]; (out / f'{name}.mp3').write_bytes(mp3)
    # Turned down so nothing is cut off at the top. Finishing it again evens out the loudness anyway.
    sf.write(out / 'masters' / f'{name}.flac', y / 4, sr, subtype='PCM_24')
    return key, name, round(len(y) / sr, 2), len(mp3)


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); (out / 'masters').mkdir(parents=True, exist_ok=True); picks = {}
    for f in sys.argv[2:]: picks.update(json.load(open(f)))
    with ProcessPoolExecutor(8) as pool: rows = list(pool.map(one, [(k, p, out) for k, p in picks.items()], chunksize=16))
    json.dump({'voice': VOICE, 'clips': {k: {'file': f'{f}.mp3', 'seconds': s} for k, f, s, _ in rows}}, open(out / 'made.json', 'w'), ensure_ascii=False)
    json.dump({k: {**{x: v for x, v in picks[k].items() if x in ('say', 'aloud', 'kind', 'loud')}, 'wav': f'{out}/masters/{f}.flac', 'take': picks[k]['wav']} for k, f, _, _ in rows}, open(out / 'masters.json', 'w'), ensure_ascii=False)
    kept = {f for _, f, _, _ in rows}
    for f in [*out.glob('*.mp3'), *out.glob('masters/*.flac')]:
        if f.stem not in kept: f.unlink()
    print('FINISHED', len(rows), 'clips,', round(sum(r[2] for r in rows) / 60, 1), 'min,', round(sum(r[3] for r in rows) / 1e6, 1), 'MB')
