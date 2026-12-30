"""Shared by the recording scripts. Runs on the GPU machine."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent
MODELS = ROOT / 'models'
AVOID = ROOT / 'out' / 'avoid.txt'  # takes that sounded wrong once they were MP3s (verify.py)

# The app's names for speech sounds (src/session/content.ts), and what they are made of.
APP = {'a': ['AE'], 'e': ['EH'], 'i': ['IH'], 'o': ['AA'], 'u': ['AH'], 'uh': ['AH'], 'ee': ['IY'], 'ie': ['AY'], 'oa': ['OW'], 'oo': ['UW'], 'ow': ['AW'], 'ai': ['EY'],
       'ar': ['AA', 'R'], 'or': ['AO', 'R'], 'er': ['ER'], 'air': ['EH', 'R'], 'oi': ['OY'], 'yoo': ['Y', 'UW'], 's': ['S'], 'm': ['M'], 'n': ['N'], 'f': ['F'], 'v': ['V'],
       'z': ['Z'], 'l': ['L'], 'r': ['R'], 'sh': ['SH'], 'th': ['TH'], 'ng': ['NG'], 'b': ['B'], 'd': ['D'], 'g': ['G'], 'k': ['K'], 'p': ['P'], 't': ['T'], 'ch': ['CH'], 'j': ['JH'],
       'h': ['HH'], 'w': ['W'], 'y': ['Y']}
MORE = {'pecks': 'P EH K S', 'mends': 'M EH N D Z', 'yo-yo': 'Y OW Y OW'}  # words CMUdict doesn't have
# Never keep a clip that could be heard as one of these, even when it is only the listener's mistake.
RUDE = re.compile(r'\b(sex\w*|suck\w*|shit\w*|f[u*]ck\w*|ass|arse|cock\w*|dick\w*|bitch\w*|damn\w*|crap|piss\w*|tits?|cum|slut|whore|bastard|rape\w*|naked|nazi|hell|penis|butt|boob\w*|porn|drugs?|dying|suicide|murder\w*|idiot|stupid|dumb|hate|kill\w*)\b', re.I)
_cmu = {}


def sounds_of(word):
    """The ways to say a word, each a list of sounds."""
    if not _cmu:
        for w, p in MORE.items(): _cmu[w] = [p.split()]
        for l in open(MODELS / 'cmudict.dict'):
            w, *p = l.split('#')[0].split()
            _cmu.setdefault(re.sub(r'\(\d\)$', '', w), []).append([re.sub(r'\d', '', x) for x in p])
    return _cmu[word.lower().strip('.!?')]


def avoided():
    return set(AVOID.read_text().split('\n')) - {''} if AVOID.exists() else set()


def read_jobs(path):
    return [json.loads(l) for l in open(path) if l.strip()]


def write_jobs(path, jobs):
    pathlib.Path(path).write_text(''.join(json.dumps(j, ensure_ascii=False) + '\n' for j in jobs))
