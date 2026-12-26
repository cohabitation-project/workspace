"""listen_back.py WORDS_DIR LONG_DIR: hear the finished edit again and compare it with the words that were meant to stay.
Writes heard.json. This is how we know a cut didn't clip a word."""
import difflib, json, os, re, sys, tempfile
import hear
bare = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())

def main(src, long):
    rd = lambda d, n: json.load(open(os.path.join(d, n))); keep = rd(long, 'cuts.json')
    want = [bare(w['w']) for w in rd(src, 'words.json') if any(k['start'] - .1 <= w['start'] < k['end'] for k in keep)]
    with tempfile.TemporaryDirectory() as t: hear.main(next(f for f in (os.path.join(long, n) for n in ('long.mp4', 'long.m4a')) if os.path.exists(f)), t); got = [bare(w['w']) for w in rd(t, 'words.json')]
    m = difflib.SequenceMatcher(None, want, got, autojunk=False); lost = [' '.join(want[a:b]) for op, a, b, _, _ in m.get_opcodes() if op in ('delete', 'replace')]
    json.dump({'match': round(m.ratio(), 3), 'lost_or_changed': lost}, open(os.path.join(long, 'heard.json'), 'w'), indent=1); print(open(os.path.join(long, 'heard.json')).read())

if __name__ == '__main__': main(*sys.argv[1:3])
