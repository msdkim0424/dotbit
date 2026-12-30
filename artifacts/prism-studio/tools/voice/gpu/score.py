"""Listens to every clip and writes what it found, one line each.
score.py JOBS DIR OUT.jsonl [--parts asr,phones,mos]
Whisper writes down the words, wav2vec2 the speech sounds, and UTMOS guesses how natural a person would call it (1 to 5).
Job: {id, say, kind: line|word|slow}. Clips: DIR/<id>.<take>.wav"""
import argparse, glob, json, pathlib, re, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf, torch, torchaudio
from common import MODELS, read_jobs

SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()


def number(n):
    if n < 20: return SMALL[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else ' ' + SMALL[n % 10])
    if n < 1000: return SMALL[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + number(n % 100))
    return str(n)


def plain(text):
    t = text.lower().replace('’', "'").replace('%', ' percent ').replace('&', ' and ')
    t = re.sub(r'(\d+):(\d\d)', r'\1 \2', t)
    t = re.sub(r'\d+', lambda m: ' ' + number(int(m[0])) + ' ', t)
    t = re.sub(r"[-–—]", ' ', t).replace("'", '')
    t = re.sub(r'[^a-z ]+', ' ', t)
    t = re.sub(r'\bmom\b', 'mum', t)
    t = re.sub(r'\ball together\b', 'altogether', t)
    return re.sub(r'\s+', ' ', t).strip()


def edits(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[-1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def shape(path):
    """Edges, level and pitch of one clip. Returns the trimmed bounds too."""
    x, sr = sf.read(path, dtype='float32')
    if x.ndim > 1: x = x.mean(1)
    n = sr // 100
    k = len(x) // n
    if k < 3: return {'dur': 0.0, 'lead': 0, 'tail': 0}
    e = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-7)
    top = np.percentile(e, 95)
    on = np.where(e > max(-50, top - 35))[0]
    if len(on) == 0: return {'dur': 0.0, 'lead': 0, 'tail': 0}
    a, b = on[0], on[-1] + 1
    r = {'dur': round((b - a) / 100, 2), 'lead': round(a / 100, 2), 'tail': round((k - b) / 100, 2),
         'level': round(float(top), 1), 'floor': round(float(np.percentile(e[a:b], 3)), 1),
         'end': round(float(e[-3:].max()), 1), 'peak': round(float(np.abs(x).max()), 3), 'clipped': int((np.abs(x) > 0.985).sum())}
    # Longest quiet stretch inside the clip.
    q = e[a:b] < top - 35; best = run = 0
    for v in q:
        run = run + 1 if v else 0; best = max(best, run)
    r['gap'] = round(best / 100, 2)
    try:
        import pyworld as pw
        y = x[a * n:b * n].astype(np.float64)
        f, t = pw.dio(y, sr, f0_floor=75, f0_ceil=650, frame_period=10)
        f = pw.stonemask(y, f, t, sr)
        v = f[f > 0]
        if len(v) > 5:
            r.update(f0=round(float(np.median(v))), f0lo=round(float(np.percentile(v, 10))), f0hi=round(float(np.percentile(v, 90))), voiced=round(len(v) / len(f), 2))
    except Exception as err:
        r['f0err'] = str(err)[:60]
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('jobs'); ap.add_argument('dir'); ap.add_argument('out')
    ap.add_argument('--parts', default='asr,phones,mos'); ap.add_argument('--batch', type=int, default=96)
    a = ap.parse_args()
    parts = set(a.parts.split(','))
    jobs = {j['id']: j for j in read_jobs(a.jobs)}
    rows = []
    for f in sorted(glob.glob(f'{a.dir}/*.wav')):
        id, take = pathlib.Path(f).stem.rsplit('.', 1)
        if id in jobs: rows.append({'id': id, 'take': int(take), 'file': f, 'say': jobs[id]['say'], 'kind': jobs[id].get('kind', 'line')})
    t0 = time.time()
    with ProcessPoolExecutor(8) as pool:
        for r, s in zip(rows, pool.map(shape, [r['file'] for r in rows], chunksize=32)): r.update(s)
    print(f'{len(rows)} clips, shape {time.time()-t0:.0f}s', flush=True)
    waves = []
    for r in rows:
        x, sr = sf.read(r['file'], dtype='float32')
        waves.append(torchaudio.functional.resample(torch.from_numpy(x), sr, 16000).numpy())
    order = sorted(range(len(rows)), key=lambda i: len(waves[i]))
    batches = [order[s:s + a.batch] for s in range(0, len(order), a.batch)]

    if 'asr' in parts:
        from transformers import WhisperForConditionalGeneration, WhisperProcessor
        wp = WhisperProcessor.from_pretrained(MODELS / 'whisper-turbo')
        wm = WhisperForConditionalGeneration.from_pretrained(MODELS / 'whisper-turbo', dtype=torch.float16, attn_implementation='sdpa').cuda().eval()
        t = time.time()
        for b in batches:
            feats = wp.feature_extractor([waves[i] for i in b], sampling_rate=16000, return_tensors='pt').input_features.cuda().half()
            with torch.inference_mode():
                ids = wm.generate(feats, language='en', task='transcribe', max_new_tokens=100, do_sample=False, num_beams=1)
            for i, txt in zip(b, wp.batch_decode(ids, skip_special_tokens=True)):
                want, got = plain(rows[i]['say']), plain(txt)
                rows[i].update(heard=txt.strip(), right=want == got or want.replace(' ', '') == got.replace(' ', ''),
                               wer=round(edits(want.split(), got.split()) / max(1, len(want.split())), 3))
        del wm; torch.cuda.empty_cache()
        print(f'words {time.time()-t:.0f}s', flush=True)

    if 'phones' in parts:
        from transformers import Wav2Vec2FeatureExtractor, Wav2Vec2ForCTC
        vocab = {v: k for k, v in json.load(open(MODELS / 'phones' / 'vocab.json')).items()}
        fe = Wav2Vec2FeatureExtractor.from_pretrained(MODELS / 'phones')
        pm = Wav2Vec2ForCTC.from_pretrained(MODELS / 'phones', dtype=torch.float32).cuda().eval()
        blank = pm.config.pad_token_id
        t = time.time()
        for s in range(0, len(order), 32):
            b = order[s:s + 32]
            f = fe([waves[i] if len(waves[i]) > 1600 else np.pad(waves[i], (0, 1600)) for i in b], sampling_rate=16000, return_tensors='pt', padding=True, return_attention_mask=True)
            with torch.inference_mode(), torch.autocast('cuda', dtype=torch.bfloat16):
                lg = pm(f.input_values.cuda(), attention_mask=f.attention_mask.cuda()).logits
            best = lg.argmax(-1).cpu().numpy()
            for i, seq in zip(b, best):
                out, last = [], None
                for c in seq:
                    if c != last and c != blank and vocab[int(c)] not in ('<s>', '</s>', '<unk>', '<pad>'): out.append(vocab[int(c)])
                    last = c
                rows[i]['phones'] = ' '.join(out)
        del pm; torch.cuda.empty_cache()
        print(f'phones {time.time()-t:.0f}s', flush=True)

    if 'mos' in parts:
        mos = torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True).cuda().eval()
        t = time.time()
        with torch.inference_mode():
            for i, w in enumerate(waves):
                if len(w) > 3200: rows[i]['mos'] = round(float(mos(torch.from_numpy(w)[None].cuda(), 16000)), 2)
        del mos; torch.cuda.empty_cache()
        print(f'quality {time.time()-t:.0f}s', flush=True)

    for r in rows: r.pop('file')
    pathlib.Path(a.out).write_text('\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n')
    print('SCORED', len(rows), f'{time.time()-t0:.0f}s')


if __name__ == '__main__': main()
