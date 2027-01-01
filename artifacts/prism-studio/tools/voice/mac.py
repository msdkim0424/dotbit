# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["mlx-audio[tts,stt]==0.6.13", "torch==2.9.1", "torchaudio==2.9.1", "librosa", "pandas", "soundfile", "pyloudnorm", "scipy"]
# ///
"""Says a few lines in the same voice on a Mac, without the GPU that we rent.

    node tools/film/shoot.mjs --lines | uv run tools/voice/mac.py films tools/film/lines    what she tells in the films
    node tools/voice/enumerate.ts --missing | uv run tools/voice/mac.py app DIR             for the app, then publish.ts DIR

MOSS-TTS-Nano (Apache 2.0) copies gpu/voice/host-33.wav, as the big one does on the GPU. It is small, so most of its takes are
worse than the clips in the app, and a few are as good. So it says every line many times, and a take counts only if it sounds
as natural (UTMOS) and as much like her (a speaker embedding) as the app's own clips do, and if Whisper writes down the very
words. Whisper mends sentences that are wrong on purpose ("Last week, Mom bake a cake"), and "mom" and "mum" are one word to it.
So for the app a second listener, who only knows letters, has to find the line likelier than either.

English only: nobody could understand its Korean. Whole lines only: words alone and single sounds need the GPU. A line that none
of 96 takes is good enough for may still work with MOST=300.
It wants FFMPEG=/path/to/ffmpeg if there is none on the PATH."""
import hashlib, json, os, pathlib, random, re, subprocess, sys
import librosa, mlx.core as mx, numpy as np, soundfile as sf, torch, torchaudio
from mlx_audio.stt import load as load_ears
from mlx_audio.tts import load as load_voice

here = pathlib.Path(__file__).parent
sys.dont_write_bytecode = True; sys.path.insert(0, str(here / 'gpu'))
from finish import VOICE, tidy

FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
AT_ONCE, MOST = 16, int(os.environ.get('MOST', 96))
# How natural a line has to sound, and how much like her, by its words: nine in ten of the app's own clips do about as well. Less
# is asked of a short one, because there is less to tell her by. She speaks at 219 Hz.
BAR, PITCH = {1: (4.0, 0.58), 2: (4.2, 0.6), 3: (4.25, 0.6), 4: (4.25, 0.68), 5: (4.25, 0.68)}, 219
SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()


def number(n):
    if n < 20: return SMALL[n]
    if n < 100: return TENS[n // 10] + (f' {SMALL[n % 10]}' if n % 10 else '')
    return f'{number(n // 100)} {number(n % 100)}' if n > 1999 else f'{number(n // 100)} hundred' + (f' {number(n % 100)}' if n % 100 else '')


def plain(text):
    t = re.sub(r'\d+', lambda m: f' {number(int(m[0]))} ', text.lower().replace('’', "'")).replace("'", '')
    return ' '.join(re.sub(r'[^a-z ]+', ' ', t).split())


def heard_as(path_or_wave, sr=None):
    """Mono at 16 kHz, as everything that listens wants it."""
    if sr is None:
        raw = subprocess.run([FFMPEG, '-v', 'error', '-i', str(path_or_wave), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
        return torch.from_numpy(np.frombuffer(raw, np.float32).copy())
    return torchaudio.functional.resample(torch.from_numpy(path_or_wave.astype(np.float32)), sr, 16000)


def small(x, sr, what):
    """An MP3 as the app's other clips are (gpu/finish.py), or a better one for a film, which is made into something else again."""
    return subprocess.run([FFMPEG, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', 'alimiter=limit=0.84:attack=2:release=40:level=0', '-ar', '24000' if what == 'app' else '48000', '-ac', '1',
                           '-c:a', 'libmp3lame', '-b:a', '32k' if what == 'app' else '96k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), check=True, capture_output=True).stdout


def pitch(x):
    f0 = librosa.yin(x, fmin=100, fmax=450, sr=16000, frame_length=1024); loud = librosa.feature.rms(y=x, frame_length=1024, hop_length=256)[0][:len(f0)]
    return float(np.median(f0[loud > loud.max() * 0.25]))


def likelier(listener, labels, x, text, others):
    """Is it this line, letter by letter, and none of the others?"""
    with torch.inference_mode(): heard = listener(x[None])[0].log_softmax(-1).transpose(0, 1)
    def sure(t):
        ids = torch.tensor([labels.index(c) for c in t.upper().replace(' ', '|')])
        return -float(torch.nn.functional.ctc_loss(heard, ids[None], [heard.shape[0]], [len(ids)], reduction='sum'))
    return all(sure(text) > sure(other) for other in others)


def main(what, out):
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
    rows = [r.rstrip('\n') for r in sys.stdin if r.strip()]
    # In front of a line is how fast it is for the app, and for a film how many seconds there are for it.
    lines = {text: first for first, text in (r.split('\t', 1) for r in rows)}
    if what == 'app' and (odd := [t for t, speed in lines.items() if speed != 'normal' or len(t.split()) < 2]): sys.exit(f'Only the GPU can say these: {odd}')
    slug = lambda text: re.sub(r'[^a-z0-9]+', '-', text.lower().replace("'", '').replace('’', '')).strip('-')
    longest = lambda text: float(lines[text]) if what == 'films' else 1e9

    natural = torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True).eval()
    who = torch.hub.load('RF5/simple-speaker-embedding', 'convgru_embedder', trust_repo=True, device='cpu').eval()
    def face(x):
        with torch.inference_mode(): v = who(x[None])[0]
        return v / v.norm()
    clips = json.load(open(here / '../../src/session/clips.json'))['clips']
    some = random.Random(33).sample([f for k, f in clips.items() if k.startswith('normal|') and 3 < len(k.split()) < 12], 24)
    her = torch.stack([face(heard_as(here / '../../public/voice' / f)) for f in some]).mean(0); her = her / her.norm()

    voice = load_voice('mlx-community/MOSS-TTS-Nano-100M')
    ears = load_ears('mlx-community/whisper-large-v3-turbo-asr-fp16')
    spelling = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H if what == 'app' else None
    spells = spelling and spelling.get_model().eval()
    def right(text, heard, x):
        want, got = plain(text), plain(heard)
        if not spells: return want == got
        if len(want.split()) != len(got.split()) or sum(a != b for a, b in zip(want.split(), got.split())) > 2: return False
        others = ({got} if got != want else set()) | ({re.sub(r'\bmom\b', 'mum', want)} if re.search(r'\bmom\b', want) else set())
        return likelier(spells, spelling.get_labels(), x, want, others)
    sample = voice.encode_reference_audio(str(here / 'gpu/voice/host-33.wav'), num_quantizers=voice.config.n_vq)
    mx.random.seed(33)
    made, failed = {}, []
    for text in lines:
        takes, pick = [], None
        natural_enough, her_enough = BAR.get(len(text.split()), (4.3, 0.7))
        while pick is None and len(takes) < MOST:
            fresh = []
            for _ in range(AT_ONCE):
                r = next(voice.generate(text=text, prompt_audio_codes=sample, max_tokens=40 + 9 * len(text.split())))
                x = np.array(r.audio); x = x.mean(1) if x.ndim > 1 else x
                if len(x) < 0.3 * r.sample_rate or np.abs(x).max() < 0.01: continue
                x = tidy(x.astype(np.float64), r.sample_rate, 'line', -18.0); w = heard_as(x, r.sample_rate)
                with torch.inference_mode(): mos = float(natural(w[None], 16000))
                f0 = pitch(w.numpy())
                take = {'x': x, 'sr': r.sample_rate, 'mos': mos, 'her': float(face(w) @ her), 'f0': f0, 'long': len(x) / r.sample_rate}
                take['score'] = mos + take['her'] - 2 * max(0, abs(np.log2(max(f0, 1) / PITCH)) - 0.12)
                fresh.append(take)
            takes += fresh
            for t in sorted((t for t in takes if 'heard' not in t and t['mos'] >= natural_enough and t['her'] >= her_enough and t['long'] <= longest(text)), key=lambda t: -t['score']):
                sf.write(out / '.take.wav', t['x'], t['sr']); t['heard'] = ears.generate(str(out / '.take.wav'), language='en').text.strip()
                if not right(text, t['heard'], heard_as(t['x'], t['sr'])): continue
                # Once more, the way it will be heard.
                mp3 = small(t['x'], t['sr'], what); (out / '.take.mp3').write_bytes(mp3)
                if right(text, ears.generate(str(out / '.take.mp3'), language='en').text, heard_as(out / '.take.mp3')): pick = t; break
        if pick is None:
            best = max(takes, key=lambda t: t['score']); failed.append(text)
            print(f'  NO   {text}  ({len(takes)} takes, the best {best["mos"]:.2f} and {best["her"]:.2f} in {best["long"]:.2f} s, heard: {best.get("heard")})', flush=True); continue
        file = f'{hashlib.sha1(mp3).hexdigest()[:12] if what == "app" else slug(text)}.mp3'; (out / file).write_bytes(mp3)
        made[f'normal|{text}'] = {'file': file, 'seconds': round(pick['long'], 2)}
        print(f'  ok   {text}  ({len(takes)} takes, natural {pick["mos"]:.2f}, like her {pick["her"]:.2f}, {pick["f0"]:.0f} Hz, {pick["long"]:.2f} s)', flush=True)
    for name in ('.take.wav', '.take.mp3'): (out / name).unlink(missing_ok=True)
    if what == 'app': json.dump({'voice': VOICE, 'clips': made}, open(out / 'made.json', 'w'), ensure_ascii=False)
    print(len(made), 'said,', len(failed), 'not good enough')


if __name__ == '__main__': main(*sys.argv[1:])
