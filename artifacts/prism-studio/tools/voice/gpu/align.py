"""align.py JOBS DIR OUT.jsonl: where each speech sound starts and ends in a clip (10 ms steps), and how sure we are.
Uses the Charsiu frame-by-frame phone model, and CMUdict for the sounds of each word."""
import json, pathlib, sys
import numpy as np, soundfile as sf, torch
from transformers import Wav2Vec2Config, Wav2Vec2Model
from common import MODELS, read_jobs, sounds_of

class Phones:
    def __init__(self, dev='cuda'):
        d = MODELS / 'aligner'; self.names = json.load(open(MODELS / 'aligner-names/vocab.json'))
        cfg = Wav2Vec2Config.from_pretrained(d)
        sd = torch.load(d / 'pytorch_model.bin', map_location='cpu', weights_only=True)
        self.m = Wav2Vec2Model(cfg)
        w = {k[len('wav2vec2.'):]: v for k, v in sd.items() if k.startswith('wav2vec2.')}
        ren = {}
        for k, v in w.items():
            k = k.replace('pos_conv_embed.conv.weight_g', 'pos_conv_embed.conv.parametrizations.weight.original0').replace('pos_conv_embed.conv.weight_v', 'pos_conv_embed.conv.parametrizations.weight.original1')
            ren[k] = v
        miss, extra = self.m.load_state_dict(ren, strict=False)
        assert not [x for x in miss if 'masked' not in x], (miss[:4], extra[:4])
        self.head = torch.nn.Linear(cfg.hidden_size, cfg.vocab_size); self.head.load_state_dict({'weight': sd['lm_head.weight'], 'bias': sd['lm_head.bias']})
        self.m.eval().to(dev); self.head.eval().to(dev); self.dev = dev

    @torch.inference_mode()
    def post(self, x16):
        """log-probabilities, one row per 10 ms. x16: mono float at 16 kHz."""
        x = (x16 - x16.mean()) / (x16.std() + 1e-7)
        x = np.pad(x, 200)  # the model needs a little room at the ends
        h = self.m(torch.from_numpy(x.astype(np.float32))[None].to(self.dev)).last_hidden_state
        return torch.log_softmax(self.head(h)[0].float(), -1).cpu().numpy()


def to16(x, sr):
    import torchaudio.functional as F
    return F.resample(torch.from_numpy(x.astype(np.float32)), sr, 16000).numpy()


def align(logp, phones, names, min_len=2):
    """Best path through [quiet] p1 … pn [quiet]. Returns [(phone, start, end, mean logp)] in frames."""
    seq = ['[SIL]'] + phones + ['[SIL]']; ids = [names[p] for p in seq]
    T, N = len(logp), len(ids)
    if T < N * min_len: return None
    # every sound is min_len copies in a row, the last of which can repeat
    st = [(n, k) for n in range(N) for k in range(min_len if 0 < n < N - 1 else 1)]
    M = len(st); D = np.full((T, M), -1e9); B = np.zeros((T, M), int)
    first = {n: i for i, (n, k) in reversed(list(enumerate(st)))}; last = {n: i for i, (n, k) in enumerate(st)}
    D[0, 0] = logp[0, ids[0]]; D[0, first[1]] = logp[0, ids[1]]
    for t in range(1, T):
        for i, (n, k) in enumerate(st):
            c = []
            if i == last[n]: c.append((D[t - 1, i], i))
            if i > 0: c.append((D[t - 1, i - 1], i - 1))
            v, b = max(c) if c else (-1e9, 0)
            D[t, i] = v + logp[t, ids[n]]; B[t, i] = b
    end = max([M - 1, last[N - 2]], key=lambda i: D[T - 1, i])
    path = [end]
    for t in range(T - 1, 0, -1): path.append(B[t, path[-1]])
    path = [st[i][0] for i in reversed(path)]
    out = []
    for n in range(1, N - 1):
        at = [t for t, p in enumerate(path) if p == n]
        if not at: return None
        out.append((seq[n], at[0], at[-1] + 1, float(np.mean([logp[t, ids[n]] for t in at]))))
    return out


if __name__ == '__main__':
    jobs, d, out = sys.argv[1:4]; d = pathlib.Path(d)
    ph = Phones(); n = 0
    with open(out, 'w') as f:
        for j in read_jobs(jobs):
            alts = sounds_of(j['say'])
            for w in sorted(d.glob(j['id'] + '.*.wav')):
                x, sr = sf.read(w); lp = ph.post(to16(x, sr)); best = None
                for a in alts:
                    g = align(lp, a, ph.names)
                    if g and (best is None or np.mean([s[3] for s in g]) > np.mean([s[3] for s in best])): best = g
                r = {'id': j['id'], 'take': int(w.stem.rsplit('.', 1)[1]), 'say': j['say'], 'frames': len(lp)}
                if best: r.update(seg=[(p, a, b, round(m, 2)) for p, a, b, m in best], weak=round(min(s[3] for s in best), 2), span=round((best[-1][2] - best[0][1]) / 100, 2))
                f.write(json.dumps(r) + '\n'); n += 1
    print('ALIGNED', n)
