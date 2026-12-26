"""tidy.py VIDEO WORDS_DIR OUT_DIR [--plan] [--slow]: take out long pauses, "um"s and the takes listed in OUT_DIR/drop.json.
Cuts land in real silence, found in the sound itself, so no word is clipped.
--slow keeps longer breaths, for a story. Sound alone works too, and gives long.m4a. Standard library and ffmpeg only."""
import json, os, re, subprocess, sys
UM = {'um', 'umm', 'uh', 'uhm', 'er', 'erm', 'hmm'}
CUE = re.compile(r"\b(let me (say|try|do|start) (that|it|this)? ?(again|over)|start over|scratch that|take two)\b", re.I)
bare = lambda s: re.sub(r"[^a-z0-9' ]", '', s.lower())

def quiet(video, total, hop=.02, least=.12):
    """Where nobody is speaking. Every room hums, so the line between quiet and speech is set from this recording's own levels."""
    log = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vn', '-af', f'aresample=16000,highpass=f=120,asetnsamples=n={int(16000 * hop)},astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-', '-f', 'null', '-'], capture_output=True, text=True, check=True).stdout
    level = [max(-90.0, float(x)) if x not in ('-inf', 'nan') else -90.0 for x in re.findall(r'RMS_level=(\S+)', log)]
    smooth = [sum(level[max(0, i - 2):i + 3]) / len(level[max(0, i - 2):i + 3]) for i in range(len(level))]
    rank = sorted(smooth); floor, voice = rank[len(rank) // 20], rank[len(rank) * 8 // 10]; edge = floor + (voice - floor) * .35
    if voice - floor < 6: return []  # music or noise all the way through: don't guess
    out, start = [], None
    for i, v in enumerate(smooth + [0]):
        if v < edge and start is None: start = i
        elif v >= edge and start is not None:
            if (i - start) * hop >= least: out.append((start * hop, min(total, i * hop)))
            start = None
    return out

def plan(words, lines, silence, drop, total, longest=.5, beat=.32):
    cut = []
    for a, b in silence:
        if b - a > longest: cut.append([0 if a < .05 else a + beat / 2, total if b > total - .05 else b - beat / 2, 'pause'])
    for i, w in enumerate(words):
        if bare(w['w']) not in UM: continue
        before = [q for q in silence if q[0] <= w['start'] + .05 and (i == 0 or q[1] > words[i - 1]['end'] - .3)]; after = [q for q in silence if q[1] >= w['end'] and (i + 1 == len(words) or q[0] < words[i + 1]['start'] + .1)]
        if before and after:  # an "um" stuck to the words either side stays: cutting it would take part of them
            a, b = before[-1], after[0]; cut.append([max(a[0] + beat / 2, a[1] - .1) if a[1] - a[0] < beat else a[0] + beat / 2, b[1] - min(beat / 2, (b[1] - b[0]) / 2), w['w']])
    for d in drop:  # a dropped take starts and ends in the silence around it
        a = max([q for q in silence if q[0] <= d['start'] + .3], default=(d['start'],) * 2, key=lambda q: q[1]); b = min([q for q in silence if q[1] >= d['end'] - .3], default=(d['end'],) * 2, key=lambda q: q[0])
        cut.append([max(a[0] + beat / 2, 0) if a[0] else 0, max(b[1] - beat / 2, d['end']), d.get('why', 'dropped')])
    keep, at = [], 0
    for a, b, _ in sorted(cut):
        if a > at + .05: keep.append({'start': round(at, 3), 'end': round(a, 3)})
        at = max(at, b)
    if total > at + .05: keep.append({'start': round(at, 3), 'end': round(total, 3)})
    again = []
    for i, L in enumerate(lines):
        if CUE.search(L['text']): again.append({'start': lines[i - 1]['start'] if i else L['start'], 'end': L['end'], 'text': (lines[i - 1]['text'] + ' ' if i else '') + L['text'], 'then': lines[i + 1]['text'] if i + 1 < len(lines) else ''})
        elif i and bare(L['text']).split()[:4] == bare(lines[i - 1]['text']).split()[:4]: again.append({'start': lines[i - 1]['start'], 'end': lines[i - 1]['end'], 'text': lines[i - 1]['text'], 'then': L['text']})
    return keep, sorted(cut), again

def main(video, src, out, only_plan, slow=False):
    os.makedirs(out, exist_ok=True); rd = lambda d, n, z=None: json.load(open(os.path.join(d, n))) if os.path.exists(os.path.join(d, n)) else z
    total = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], capture_output=True, text=True, check=True).stdout)
    keep, cut, again = plan(rd(src, 'words.json'), rd(src, 'transcript.json'), quiet(video, total), rd(out, 'drop.json', []), total, *((1.0, .75) if slow else ()))
    json.dump({'seconds_before': round(total, 1), 'seconds_after': round(sum(k['end'] - k['start'] for k in keep), 1), 'cut': [{'start': round(a, 2), 'end': round(b, 2), 'why': w} for a, b, w in cut], 'maybe_said_twice': again}, open(os.path.join(out, 'plan.json'), 'w'), indent=1)
    if only_plan: return print(open(os.path.join(out, 'plan.json')).read())
    pic = 'video' in subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', video], capture_output=True, text=True).stdout
    f = ''.join((f"[0:v]trim={k['start']}:{k['end']},setpts=PTS-STARTPTS[v{i}];" if pic else '') + f"[0:a]atrim={k['start']}:{k['end']},asetpts=PTS-STARTPTS,afade=t=in:d=0.004[a{i}];" for i, k in enumerate(keep)) + ''.join((f'[v{i}]' if pic else '') + f'[a{i}]' for i in range(len(keep))) + f"concat=n={len(keep)}:v={int(pic)}:a=1{'[v]' if pic else ''}[a];" + '[a]highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[s]'
    script = os.path.join(out, 'cut.filter'); open(script, 'w').write(f); flag = '-filter_complex_script' if 'filter_complex_script' in subprocess.run(['ffmpeg', '-hide_banner', '-h', 'full'], capture_output=True, text=True).stdout else '-/filter_complex'  # renamed in newer ffmpeg
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', video, flag, script, *(['-map', '[v]', '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-pix_fmt', 'yuv420p'] if pic else []), '-map', '[s]', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', os.path.join(out, 'long.mp4' if pic else 'long.m4a')], check=True); os.remove(script)
    json.dump(keep, open(os.path.join(out, 'cuts.json'), 'w'), indent=0)

if __name__ == '__main__': main(*[a for a in sys.argv[1:] if not a.startswith('--')][:3], '--plan' in sys.argv, '--slow' in sys.argv)
