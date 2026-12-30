"""jobs.py LINES.tsv OUT: how to say every line on the list. Writes OUT/lines.jsonl, OUT/slow.jsonl and OUT/extra.jsonl.
LINES.tsv is what `node tools/voice/enumerate.ts --missing` prints: normal, slow or sound, a tab, the words."""
import hashlib, json, pathlib, re, sys
from common import read_jobs, sounds_of, write_jobs

VOICE = 'voice/host-33.wav'
SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()
SAID = {  # words a reader could say two ways
    'You read that all by yourself!': 'You red that all by yourself!', 'You read it!': 'You red it!',
    'You read one of the words. Now read every word.': 'You red one of the words. Now, read every word.',
    'Is that in the words? Find the answer in what you read.': 'Is that in the words? Find the answer in what you red.',
    "Don't skip the r. It changes the sound of the vowel.": "Don't skip the R. It changes the sound of the vowel.",
    'Look at the end. That e makes the vowel say its name.': 'Look at the end. That E makes the vowel say its name.',
    'Look at the very end. Is it n g, or n k?': 'Look at the very end. Is it N G, or N K?',
    'Look for a little s at the end. How many are there?': 'Look for a little S at the end. How many are there?',
}


def number(n):
    if n < 20: return SMALL[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else '-' + SMALL[n % 10])
    return SMALL[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + number(n % 100))


def spoken(line):
    t = re.sub(r'\d+', lambda m: number(int(m[0])), SAID.get(line, line))
    t = re.sub(r'(^|[.!?]\s+)([a-z])', lambda m: m[1] + m[2].upper(), t)
    t = re.sub(r'\bbow\b', '/boʊ/', t, flags=re.I)
    t = re.sub(r'\b([Rr])ead\b', r'\1eed', t)  # "Read the story" came out as "Red the story" now and then
    return t if re.search(r'[.!?]$', t) else t + '.'


def syllables(word):
    w = re.sub(r'[^a-z]', '', word.lower())
    if len(w) <= 3: return min(1, len(w))
    return max(1, len(re.findall(r'[aeiouy]+', re.sub(r'(?:[^laeiouy]es|[^aeiouytd]ed|[^laeiouy]e)$', '', w) or w)))


def frames(text):
    """How long a line should take when said calmly to a young child. The model counts in steps of 80 ms."""
    n = sum(syllables(w) for w in re.split(r'[\s-]+', text))
    return max(6, round(12.5 * (0.3 + 0.35 * n + 0.55 * len(re.findall(r'[.!?:]+(?=\s)', text)) + 0.22 * text.count(','))))


HELD = {**dict.fromkeys('AE EH IH AA AH AO UH IY UW ER'.split(), 0.62), **dict.fromkeys('AY OW AW EY OY'.split(), 0.78),
        **dict.fromkeys('S F SH TH Z V M N NG DH ZH'.split(), 0.46), **dict.fromkeys('L R'.split(), 0.40), **dict.fromkeys('W Y HH'.split(), 0.195)}


def drawn_out(word):
    """Seconds a word takes when it is drawn out for sounding out: vowels and hisses are held, quick sounds stay quick."""
    s = sounds_of(word)[0]; k = 1.0 if len(s) <= 4 else 0.82 if len(s) <= 6 else 0.7
    return 0.12 + 1.12 * sum(min(0.585, max(0.13, HELD.get(p, 0) * (1 if p in ('W', 'Y', 'HH') else k))) for p in s)


# Single sounds are cut out of drawn-out words (sounds.py). These are for the ones that few of the buddy's words have where they can be cut.
EXTRA = """you few cute mule cube music use huge zoo zip buzz zebra fizz prize jazz van vet love give move dove vase thumb thin moth teeth bath math thick
ship wish shoe hush shop fish off leaf puff roof panda sofa pizza koala big hill miss sit pig coin boil toy joy oil leg ball fell lip lamb
sun sock kiss fork corn horse store egg bed web run rat ring up mud bus fun moon boot king song wing hat hop yes yell yak""".split()


def line_job(line):
    t = spoken(line); key = f'normal|{line}'; j = {'id': hashlib.sha1(key.encode()).hexdigest()[:12], 'key': key, 'say': line, 'ref': VOICE}
    # One word alone comes out rushed or odd, so it is said after a few others and cut off (cut.py).
    if len(re.sub(r"[^A-Za-z0-9 '-]", '', line).split()) == 1:
        lead = 'You did it:' if line.endswith('!') else 'The number is:' if re.fullmatch(r'\d+', line) else 'The word is:'
        return {**j, 'text': f'{lead} [pause 0.8s] {t}', 'cut': True, 'kind': 'word'}
    if re.fullmatch(r'or [a-z-]+\?', line): return {**j, 'text': f'Is it this one, [pause 0.8s] {t[0].lower()}{t[1:]}', 'cut': True, 'kind': 'line'}
    return {**j, 'text': t, 'tokens': frames(t), 'kind': 'line'}


def calmer(j):
    """Another way into a word that didn't come out well."""
    return {**j, 'text': f"You read it. It says: [pause 0.8s] {spoken(j['say']).replace('!', '.')}"} if j['kind'] == 'word' else j


def slow_jobs(word, key):
    """The voice draws a word out by itself when its sample is made of drawn-out words. Three samples, to have something to choose from."""
    id = hashlib.sha1(key.encode()).hexdigest()[:12]
    for sample, more in (('c', 1.3), ('b', 1.45), ('d', 1.3)):
        yield {'id': f'{id}-{sample}', 'key': key, 'say': word, 'ref': f'voice/drawn-{sample}.wav', 'text': spoken(word), 'tokens': max(15, round(drawn_out(word) * 12.5 * more)), 'kind': 'slow'}


if __name__ == '__main__':
    if sys.argv[1] == '--calmer': write_jobs(sys.argv[3], [calmer(j) for j in read_jobs(sys.argv[2])]); sys.exit()
    todo = [l.rstrip('\n').split('\t') for l in open(sys.argv[1]) if l.strip()]; out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    slow = [t for speed, t in todo if speed == 'slow']; sounds = [t for speed, t in todo if speed == 'sound']
    write_jobs(out / 'lines.jsonl', [line_job(t) for speed, t in todo if speed == 'normal'])
    write_jobs(out / 'slow.jsonl', [j for t in slow for j in slow_jobs(t, f'slow|{t}')])
    write_jobs(out / 'extra.jsonl', [j for t in EXTRA if sounds and t not in slow for j in slow_jobs(t, f'extra|{t}')])
    print('JOBS', len(todo) - len(slow) - len(sounds), 'lines and words,', len(slow), 'slow words,', len(sounds), 'sounds')
