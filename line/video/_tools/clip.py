"""clip.py cut VIDEO CLIPS_DIR | captions WORDS_DIR CLIPS_DIR OUT_DIR | finish CLIPS_DIR CAPTIONS_DIR OUT_DIR. Standard library and ffmpeg only."""
import json, os, subprocess, sys
J = lambda *p: os.path.join(*p)
load = lambda *p: json.load(open(J(*p)))
ff = lambda *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
ENC = ['-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart']

def cut(video, d):
    for c in load(d, 'clips.json'):
        x = min(1, max(0, float(c.get('focus_x', .5))))  # full height, a 9:16 window centred on the speaker; never stretched
        ff('-ss', str(c['start']), '-i', video, '-t', str(c['end'] - c['start']), '-vf', f"crop='min(iw,ih*9/16)':'min(ih,iw*16/9)':'(iw-ow)*{x}':'(ih-oh)/2',scale=1080:1920,setsar=1", *ENC, J(d, os.path.basename(c['file'])))

def srt(words, a, b, widest=32):
    t = lambda s: f'{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{int(s % 60):02d},{int(round(s % 1 * 1000)) % 1000:03d}'; groups, cur = [], []
    for w in (w for w in words if w['start'] >= a - .05 and w['end'] <= b + .05 and w['w'].lower().strip('.,') not in ('um', 'uh', 'umm', 'er')):
        if cur and (len(' '.join(x['w'] for x in cur + [w])) > widest or w['start'] - cur[-1]['end'] > .8 or cur[-1]['w'][-1] in '.?!'): groups.append(cur); cur = []
        cur.append(w)
    if cur: groups.append(cur)
    out = []
    for i, g in enumerate(groups):
        s = max(0, g[0]['start'] - a); e = min(b - a, (groups[i + 1][0]['start'] - a) if i + 1 < len(groups) else 1e9, g[-1]['end'] - a + .6)
        if e > s: out.append(f"{len(out) + 1}\n{t(s)} --> {t(e)}\n{' '.join(x['w'] for x in g)}")
    return '\n\n'.join(out) + '\n'

def captions(src, clips, out):
    os.makedirs(out, exist_ok=True)
    for c in load(clips, 'clips.json'): open(J(out, os.path.splitext(os.path.basename(c['file']))[0] + '.srt'), 'w').write(srt(load(src, 'words.json'), c['start'], c['end']))

def finish(clips, caps, out):
    os.makedirs(out, exist_ok=True); L = load(clips, 'clips.json')
    for c in L:
        n = os.path.basename(c['file']); s = os.path.abspath(J(caps, os.path.splitext(n)[0] + '.srt')).replace('\\', '/').replace(':', '\\:').replace("'", "\\'")
        ff('-i', J(clips, n), '-vf', f"subtitles='{s}':force_style='Fontname=DejaVu Sans,Bold=1,Fontsize=15,Outline=1.6,Shadow=0,Alignment=2,MarginV=70'", '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', *ENC, J(out, n))
    json.dump([{'file': os.path.basename(c['file']), 'song': None} for c in L], open(J(out, 'music.json'), 'w'))

if __name__ == '__main__': {'cut': cut, 'captions': captions, 'finish': finish}[sys.argv[1]](*sys.argv[2:])
