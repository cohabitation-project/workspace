"""hear.py VIDEO OUT_DIR: write down every word. Runs on an ordinary CPU, no account and no API.
Model: NVIDIA Parakeet TDT 0.6b v2 (CC BY 4.0, English) through sherpa-onnx (Apache 2.0). LINE_SPEECH_MODEL is its folder."""
import json, os, re, subprocess, sys
import numpy as np, sherpa_onnx

def lines(words):
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w); nxt = words[i + 1] if i + 1 < len(words) else None
        if nxt is None or re.search(r'[.?!]$', w['w']) or nxt['start'] - w['end'] > 1.5 or len(cur) >= 45:
            out.append({'start': cur[0]['start'], 'end': cur[-1]['end'], 'text': ' '.join(x['w'] for x in cur)}); cur = []
    return out

def main(video, out):
    d = os.environ['LINE_SPEECH_MODEL']; f = lambda n: os.path.join(d, n)
    rec = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f('encoder.int8.onnx'), decoder=f('decoder.int8.onnx'), joiner=f('joiner.int8.onnx'), tokens=f('tokens.txt'), num_threads=2, model_type='nemo_transducer')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x, sr, words, at = np.frombuffer(raw, np.float32), 16000, [], 0
    while at < len(x):  # pieces of up to a minute, split at the quietest spot in the last 15 seconds so no word is halved
        end = min(len(x), at + 60 * sr)
        if end < len(x):
            tail = x[end - 15 * sr:end]; n = sr // 5; e = [float(np.square(tail[i:i + n]).mean()) for i in range(0, len(tail) - n, n)]; end = end - 15 * sr + int(np.argmin(e)) * n + n // 2
        s = rec.create_stream(); s.accept_waveform(sr, x[at:end]); rec.decode_stream(s); off = at / sr
        for tok, ts in zip(s.result.tokens, s.result.timestamps):
            t = round(float(ts) + off, 2)
            if tok[0] in ' \u2581' or not words or t - words[-1]['end'] > 1: words.append({'w': tok.strip(' \u2581'), 'start': t, 'end': round(t + .08, 2)})
            else: words[-1]['w'] += tok; words[-1]['end'] = round(t + .08, 2)
        at = end
    L, total = lines(words), len(x) / sr
    if not L or L[-1]['end'] < total * .8: L.append({'start': L[-1]['end'] if L else 0, 'end': round(total, 2), 'text': '[no speech]'})
    os.makedirs(out, exist_ok=True)
    for n, v in (('words.json', words), ('transcript.json', L)): json.dump(v, open(os.path.join(out, n), 'w'), indent=0)
    print(f'{len(words)} words in {total:.0f} seconds')

if __name__ == '__main__': main(*sys.argv[1:3])
