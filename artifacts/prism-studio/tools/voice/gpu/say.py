"""Says every job with MOSS-TTS v1.5 in a cloned voice.  say.py JOBS OUT [--takes 4] [--temp 1.2] [--seed 1] [--batch 128]
A job: {id, text, ref, tokens?}: ref is a sample of the voice, tokens how long it should take in steps of 80 ms.
Writes OUT/<id>.<take>.wav. Ones already there are kept. A batch of 128 needs about 60 GB of GPU memory."""
import argparse, pathlib, time
import numpy as np, soundfile as sf, torch
from transformers import AutoModel, AutoProcessor
from common import MODELS, read_jobs

SR = 24000


class Moss:
    def __init__(self):
        torch.backends.cuda.enable_cudnn_sdp(False)
        p = str(MODELS / 'tts')
        self.proc = AutoProcessor.from_pretrained(p, trust_remote_code=True, codec_path=str(MODELS / 'codec'))
        self.proc.audio_tokenizer = self.proc.audio_tokenizer.to('cuda').eval()
        self.model = AutoModel.from_pretrained(p, trust_remote_code=True, attn_implementation='sdpa', dtype=torch.bfloat16).to('cuda').eval()
        self.refs = {}

    def message(self, j):
        if j['ref'] not in self.refs:
            x, sr = sf.read(j['ref'], dtype='float32'); self.refs[j['ref']] = self.proc.encode_audios_from_wav([torch.from_numpy(x)[None]], sr)[0]
        return self.proc.build_user_message(text=j['text'], language='English', reference=[self.refs[j['ref']]], **({'tokens': int(j['tokens'])} if j.get('tokens') else {}))

    def codes(self, ids):
        """The first unbroken stretch of sound in what the model wrote."""
        ac = self.proc.apply_de_delay_pattern(ids[:, 1:])
        at = torch.nonzero((ac != self.proc.model_config.audio_pad_code).all(dim=1)).squeeze(1)
        if at.numel() < 2: return None
        stop = torch.where(at[1:] != at[:-1] + 1)[0]
        return ac[at[:int(stop[0]) + 1] if stop.numel() else at].cpu()

    @torch.inference_mode()
    def speak(self, jobs, longest, **how):
        batch = self.proc([[self.message(j)] for j in jobs], mode='generation')
        out = self.model.generate(input_ids=batch['input_ids'].to('cuda'), attention_mask=batch['attention_mask'].to('cuda'), max_new_tokens=longest, **how)
        codes = [self.codes(ids) for _, ids in out]; waves = [None] * len(codes)
        have = sorted((i for i, c in enumerate(codes) if c is not None), key=lambda i: len(codes[i]))
        for s in range(0, len(have), 32):
            for i, w in zip(have[s:s + 32], self.decode([codes[i] for i in have[s:s + 32]])): waves[i] = w
        return waves

    def decode(self, codes):
        """Many at once: the codec only looks back, so padding at the end changes nothing."""
        n, longest = len(codes), max(map(len, codes))
        ac = torch.zeros(codes[0].shape[1], n, longest, dtype=torch.long, device='cuda'); mask = torch.zeros(n, longest, dtype=torch.bool, device='cuda')
        for i, c in enumerate(codes): ac[:, i, :len(c)] = c.T.to('cuda'); mask[i, :len(c)] = True
        d = self.proc.audio_tokenizer.decode(ac, padding_mask=mask, return_dict=True)
        return [d.audio[i, 0, :int(d.audio_lengths[i])].float().cpu().numpy() for i in range(n)]


def seconds(j):
    """About how long it will be, so jobs of one length can be said together."""
    if j.get('tokens'): return j['tokens'] / 12.5
    return 0.45 + 0.36 * len(j['text'].split()) + 0.25 * sum(j['text'].count(c) for c in '.!?,')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('jobs'); ap.add_argument('out')
    ap.add_argument('--takes', type=int, default=4); ap.add_argument('--temp', type=float, default=1.2); ap.add_argument('--seed', type=int, default=1); ap.add_argument('--batch', type=int, default=128)
    a = ap.parse_args(); out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
    todo = [(j, f) for j in read_jobs(a.jobs) for take in range(a.takes) if not (f := out / f"{j['id']}.{take}.wav").exists()]
    todo.sort(key=lambda x: seconds(x[0]))
    if todo: m = Moss(); torch.manual_seed(a.seed)
    t0, said = time.time(), 0.0
    for s in range(0, len(todo), a.batch):
        part = todo[s:s + a.batch]
        waves = m.speak([j for j, _ in part], int(40 + 12.5 * (seconds(part[-1][0]) * 2.2 + 1.5)), audio_temperature=a.temp, audio_top_p=0.8, audio_top_k=25)
        for (_, f), w in zip(part, waves):
            if w is not None: sf.write(f, np.clip(w, -1, 1), SR, subtype='PCM_16'); said += len(w) / SR
        t = time.time() - t0; print(f'{s + len(part)}/{len(todo)}  {said / 60:.1f} min of speech in {t:.0f} s', flush=True)
    print('SAID', len(todo))
