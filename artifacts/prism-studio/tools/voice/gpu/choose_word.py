"""For single words: a listener who has to choose between this word and the ones that sound most like it.
choose_word.py JOBS DIR OUT.jsonl   (words.txt: the words the choice is made from, the ones young children know)"""
import glob, json, pathlib, re, subprocess, sys, time
import soundfile as sf, torch, torchaudio
from common import MODELS, read_jobs
from score import edits, plain

jobs = {j['id']: j for j in read_jobs(sys.argv[1]) if j.get('kind') in ('word', 'slow') and plain(j['say'])}
words = [w.strip() for w in open('words.txt') if w.strip()]
clean = lambda s: plain(s).replace('mum', 'mom') if 'mom' in s.lower() else plain(s)
targets = sorted({clean(j['say']) for j in jobs.values()})
pool = sorted(set(words) | set(targets))
ipa = {}
for s in range(0, len(pool), 400):
    part = pool[s:s + 400]
    out = subprocess.run(['espeak-ng', '-q', '-v', 'en-us', '--ipa'], input='\n'.join(part) + '\n', text=True, capture_output=True).stdout.strip('\n').split('\n')
    if len(out) != len(part):  # one line each, or ask one by one
        out = [subprocess.run(['espeak-ng', '-q', '-v', 'en-us', '--ipa', w], text=True, capture_output=True).stdout.strip() for w in part]
    for w, p in zip(part, out): ipa[w] = re.sub(r'[ˈˌ\s]', '', p)
near = {}
for t in targets:
    d = sorted((edits(ipa[t], ipa[w]) / max(len(ipa[t]), 1), w) for w in pool if w != t and ipa[w] != ipa[t])
    near[t] = [w for _, w in d[:80]]
from transformers import WhisperForConditionalGeneration, WhisperProcessor
wp = WhisperProcessor.from_pretrained(MODELS / 'whisper-turbo')
wm = WhisperForConditionalGeneration.from_pretrained(MODELS / 'whisper-turbo', dtype=torch.float16, attn_implementation='sdpa').cuda().eval()
tok = wp.tokenizer
prefix = [tok.convert_tokens_to_ids(x) for x in ('<|startoftranscript|>', '<|en|>', '<|transcribe|>', '<|notimestamps|>')]
eot = tok.convert_tokens_to_ids('<|endoftext|>')
enc_cache = {}
def ids_of(w):
    if w not in enc_cache:
        W = w[0].upper() + w[1:]
        enc_cache[w] = [tok.encode(f' {W}{end}', add_special_tokens=False) + [eot] for end in ('.', '!', '')]
    return enc_cache[w]
rows, t0 = [], time.time()
files = [f for f in sorted(glob.glob(f'{sys.argv[2]}/*.wav')) if pathlib.Path(f).stem.rsplit('.', 1)[0] in jobs]
for n, f in enumerate(files):
    id, take = pathlib.Path(f).stem.rsplit('.', 1)
    t = clean(jobs[id]['say'])
    x, sr = sf.read(f, dtype='float32')
    w = torchaudio.functional.resample(torch.from_numpy(x), sr, 16000).numpy()
    feats = wp.feature_extractor(w, sampling_rate=16000, return_tensors='pt').input_features.cuda().half()
    cands = [t] + near[t]
    seqs = [(c, s) for c in cands for s in ids_of(c)]
    L = max(len(s) for _, s in seqs)
    inp = torch.full((len(seqs), len(prefix) + L), eot); tgt = torch.full((len(seqs), len(prefix) + L), -100)
    for i, (_, s) in enumerate(seqs):
        full = prefix + s
        inp[i, :len(full)] = torch.tensor(full); tgt[i, len(prefix) - 1:len(full) - 1] = torch.tensor(s)
    with torch.inference_mode():
        enc = wm.model.encoder(feats).last_hidden_state
        lp = []
        for s in range(0, len(seqs), 128):
            h = wm.model.decoder(input_ids=inp[s:s + 128].cuda(), encoder_hidden_states=enc.expand(min(128, len(seqs) - s), -1, -1), use_cache=False).last_hidden_state
            g = wm.proj_out(h).float().log_softmax(-1)
            y = tgt[s:s + 128].cuda()
            lp.append((g.gather(-1, y.clamp(min=0)[..., None])[..., 0] * (y >= 0)).sum(1).cpu())
    lp = torch.cat(lp)
    score = {}
    for (c, _), v in zip(seqs, lp.tolist()): score[c] = max(score.get(c, -1e9), v)
    rank = sorted(score, key=score.get, reverse=True)
    other = next(c for c in rank if c != t)
    rows.append({'id': id, 'take': int(take), 'say': t, 'picked': rank[0], 'rank': rank.index(t) + 1, 'margin': round(score[t] - score[other], 2), 'next': other})
    if n % 500 == 499: print(n + 1, len(files), f'{time.time()-t0:.0f}s', flush=True)
pathlib.Path(sys.argv[3]).write_text('\n'.join(json.dumps(r) for r in rows) + '\n')
print('CHOSE', len(rows), f'{time.time()-t0:.0f}s')
