"""Did a clip say its line? The two listeners back each other up: Whisper writes down words, wav2vec2 the speech sounds, and espeak gives
the sounds the line should have. So "or B." passes for "or bee?", and when Whisper mends the grammar of a line that is wrong on purpose
("Last week, Sam jump on the bed"), the sounds decide."""
import re, subprocess
from common import RUDE
from score import plain

# Measured on 6,527 lines: nine in ten that Whisper heard word for word had at most this share of their sounds written down wrong.
LIMIT = 0.08


def ipa(texts):
    out = {}
    texts = sorted(set(texts))
    ask = lambda text: subprocess.run(['espeak-ng', '-q', '-v', 'en-us', '--ipa', '--sep= '], input=text, text=True, capture_output=True).stdout
    for s in range(0, len(texts), 300):
        part = texts[s:s + 300]
        blocks = [' '.join(l.split()) for l in ask('\n\n'.join(part) + '\n').split('\n') if l.strip()]
        if len(blocks) != len(part): blocks = [' '.join(ask(t + '\n').split()) for t in part]
        out.update(zip(part, blocks))
    return out


SAME = {'ɐ': 'ə', 'ᵻ': 'ɪ', 'ɚ': 'ɹ', 'ɜː': 'ɹ', 'ɝ': 'ɹ', 'ɾ': 't', 'ʔ': 't', 'oː': 'ɔː', 'ɔ': 'ɔː', 'ɑ': 'ɑː', 'ɒ': 'ɑː', 'i': 'iː', 'u': 'uː', 'əl': 'l', 'n̩': 'n', 'ʌ': 'ə', 'r': 'ɹ', 'ɡ': 'g', 'ɑːɹ': 'ɑː ɹ', 'ɔːɹ': 'ɔː ɹ', 'oːɹ': 'ɔː ɹ',
        'ɛɹ': 'ɛ ɹ', 'ɪɹ': 'ɪ ɹ', 'ʊɹ': 'ʊ ɹ', 'aɪɚ': 'aɪ ɹ', 'aɪə': 'aɪ ə', 'iə': 'iː ə', 'ææ': 'æ', 'aː': 'ɑː', 'a': 'ɑː', 'e': 'eɪ', 'ɔ̃': 'ɔː', 'ɬ': 'l', 'ç': 'h', 'x': 'k', 'tː': 't', 'ɕ': 'ʃ', 'ts': 't s', 'dʑ': 'dʒ', 'tɕ': 'tʃ', 'aʊə': 'aʊ ə'}


def phones(s):
    s = re.sub(r'[ˈˌ\u0361]', '', s)
    return [q for p in s.split() for q in SAME.get(p, p).split()]


def compare(want, got):
    """(sounds wrong, longest run left out, longest run added)"""
    n, m = len(want), len(got)
    D = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1): D[i][0] = i
    for j in range(1, m + 1): D[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1): D[i][j] = min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (want[i - 1] != got[j - 1]))
    i, j, out, add, bo, ba = n, m, 0, 0, 0, 0
    while i or j:
        if i and j and D[i][j] == D[i - 1][j - 1] + (want[i - 1] != got[j - 1]): i -= 1; j -= 1; out = add = 0
        elif i and D[i][j] == D[i - 1][j] + 1: i -= 1; out += 1; add = 0; bo = max(bo, out)
        else: j -= 1; add += 1; out = 0; ba = max(ba, add)
    return D[n][m], bo, ba


def aloud(job):
    """The words as they were given to the voice ("You red it!"), without the run-up."""
    text = re.sub(r'.*\]', '', job.get('text') or job['say'])
    return plain(job['say'] if '/' in text else text)


def judge(rows):
    """Adds to every row (score.py's, with `aloud`): same, per, left, added, len, nearer."""
    P = ipa([r['aloud'] for r in rows] + [plain(r['heard']) for r in rows if not r['right'] and r.get('heard')])
    for r in rows:
        want, got = phones(P[r['aloud']]), phones(r.get('phones') or '')
        wrong, r['left'], r['added'] = compare(want, got); r['len'] = len(want); r['per'] = round(wrong / max(1, len(want)), 2)
        heard = want if r['right'] else phones(P.get(plain(r.get('heard') or ''), ''))
        r['same'] = heard == want
        r['nearer'] = r['same'] or wrong < compare(heard, got)[0]
        # Whisper writes "read" whether it was said as reed or as red.
        r['red'] = 'read' in plain(r['say']).split() and ' '.join(want).count('ɹ ɛ d') != ' '.join(got).count('ɹ ɛ d')


def ok(r):
    if r.get('mos') is None or r['dur'] < 0.12: return False
    if r['red'] or RUDE.search(r.get('heard') or '') and not RUDE.search(r['say']): return False
    if r['kind'] in ('word', 'slow') or len(r['say'].split()) == 1:
        # "Eight. What else?": nothing may come before or after the word.
        if r['added'] >= 3 or len(plain(r.get('heard') or '').split()) > len(plain(r['say']).split()): return False
        # "Tents" and "tense" sound the same to Whisper, so a second place counts when the sounds themselves are exactly right.
        if 'rank' in r: return r['rank'] == 1 or (r['rank'] == 2 and (r['same'] or r['per'] == 0))
        return r['same']
    if r['same']: return r['left'] < 5
    return r['nearer'] and r['len'] >= 8 and r['per'] <= LIMIT and r['left'] < 3 and r['added'] < 3
