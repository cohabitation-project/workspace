"""find_moments.py AUDIO_DIR OUT.json: measure each song and suggest 3 places a short clip could start. No model, no network.
A suggestion is where a strong part begins that also comes back later in the song (a chorus, usually). It knows nothing about
what the words mean, so a person picks."""
import sys, os, json, glob, warnings; warnings.filterwarnings('ignore')
from multiprocessing import Pool
import numpy as np, librosa
SEC = 22
def one(f):
    y, sr = librosa.load(f, sr=11025, mono=True); hop = 512; dur = len(y) / sr
    rms = librosa.feature.rms(y=y, hop_length=hop)[0]; db = librosa.amplitude_to_db(rms, ref=np.max)
    tempo, beats = librosa.beat.beat_track(y=y, sr=sr, hop_length=hop); bt = librosa.frames_to_time(beats, sr=sr, hop_length=hop)
    ch = librosa.feature.chroma_stft(y=y, sr=sr, hop_length=hop, n_fft=2048); mf = librosa.feature.mfcc(y=y, sr=sr, hop_length=hop, n_mfcc=13)[1:]
    n = int(dur); at = lambda M, i: M[:, int(i * sr / hop):int((i + 1) * sr / hop) + 1].mean(1)
    F = np.array([np.r_[at(ch, i) * 1.5, at((mf - mf.mean(1, keepdims=True)) / (mf.std(1, keepdims=True) + 1e-6), i) * .3] for i in range(n)]); F -= F.mean(0); F /= np.linalg.norm(F, axis=1, keepdims=True) + 1e-9; S = F @ F.T
    e = np.array([rms[int(i * sr / hop):int((i + 1) * sr / hop) + 1].mean() for i in range(n)]); e = (e - e.min()) / (np.ptp(e) + 1e-9); L = 10; c = []
    for i in range(4, n - SEC):
        d = [np.mean([S[i + k, j + k] for k in range(L)]) for j in range(0, n - L) if abs(j - i) > SEC]
        rep = float(np.sort(d)[-2:].mean()) if len(d) > 2 else 0; lift = e[i:i + 6].mean() - e[max(0, i - 6):i].mean(); c.append((.5 * rep + .3 * e[i:i + SEC].mean() + .4 * max(0, lift), i, rep, lift))
    c.sort(reverse=True); pick = []
    for s, i, rep, lift in c:
        if all(abs(i - p['start']) > SEC for p in pick):
            b = float(bt[np.argmin(np.abs(bt - i))]) if len(bt) else float(i); t = b if abs(b - i) <= 1.5 else float(i); pick.append({'start': round(max(0, t - .04), 2), 'end': round(t + SEC, 2), 'score': round(float(s), 3), 'comes_back': round(rep, 2), 'lift': round(float(lift), 2)})
        if len(pick) == 3: break
    return {'file': os.path.basename(f), 'seconds': round(dur, 1), 'bpm_guess': round(float(np.atleast_1d(tempo)[0]), 1), 'quiet_to_loud_db': round(float(np.percentile(db, 95) - np.percentile(db, 10)), 1), 'moments': pick}
if __name__ == '__main__':
    with Pool(2) as p: out = p.map(one, sorted(glob.glob(sys.argv[1] + '/*.mp3')), chunksize=1)
    json.dump(out, open(sys.argv[2], 'w'), indent=1); print(len(out), 'songs', round(sum(o['seconds'] for o in out) / 60), 'minutes')
