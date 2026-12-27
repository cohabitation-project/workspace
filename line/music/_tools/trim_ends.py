"""trim_ends.py AUDIO_DIR [--write]: find dead air after the last sound in each MP3. With --write, cut it.
Keeps 1.5 s after the last sound. Copies the audio, never re-encodes, so what stays is exactly what was there.
Without --write it only reports. Songs that would lose under 3 s are left alone."""
import sys, os, glob, subprocess
import numpy as np
FLOOR, KEEP, WORTH, SR = -72.0, 1.5, 3.0, 16000

def pcm(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)

def last_sound(x):
    n = SR // 10; k = len(x) // n
    db = 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-9); on = np.where(db > FLOOR)[0]
    return (on[-1] + 1) / 10 if len(on) else None

if __name__ == '__main__':
    write = '--write' in sys.argv
    for f in sorted(glob.glob(sys.argv[1] + '/**/*.mp3', recursive=True)):
        x = pcm(f); end = last_sound(x)
        if end is None: print('no sound at all:', f); continue
        if len(x) / SR - (end + KEEP) < WORTH: continue
        print(f'{os.path.basename(f)}: {len(x) / SR:.1f} s, sound ends at {end:.1f} s')
        if not write: continue
        out = f + '.cut.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-map', '0', '-c', 'copy', '-map_metadata', '0', '-id3v2_version', '3', '-t', f'{end + KEEP:.2f}', out], check=True)
        y = pcm(out); n = int(end * SR)
        if len(y) < n or np.abs(x[:n] - y[:n]).max() > 1e-4: os.remove(out); sys.exit(f'STOP: the kept part changed in {f}')
        os.replace(out, f)
