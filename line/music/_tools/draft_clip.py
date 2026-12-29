"""draft_clip.py AUDIO ART START TITLE ARTIST ALBUM OUT.mp4: one 20-second upright draft from a song and its cover.
Titles come from the release record, never from the file name. It makes a draft for a person to judge; it posts nothing."""
import subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
a, art, st, ti, ar, al, out = sys.argv[1:8]; st = float(st)
W,H,FPS,D=1080,1920,30,20.0
F=lambda s,b=1:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
def fit(d,t,y,mx,b,col):
    s=mx
    while d.textlength(t,font=F(s,b))>W-140: s-=2
    d.text((W//2,y),t,font=F(s,b),anchor='mm',fill=col)
im=cv2.imread(art); sm=cv2.GaussianBlur(cv2.resize(im,(270,270)),(0,0),14); big=cv2.convertScaleAbs(cv2.resize(sm,(H+200,H+200)),alpha=.42)
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(st),'-t',str(D),'-i',a,'-ac','1','-ar','22050','-f','f32le','-'],capture_output=True).stdout,np.float32)
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).reshape(-1,3); v=hsv[(hsv[:,1]>90)&(hsv[:,2]>120)]; h=int(np.median(v[:,0])) if len(v)>500 else 20
col=tuple(int(c) for c in cv2.cvtColor(np.uint8([[[h,120,245]]]),cv2.COLOR_HSV2BGR)[0,0])
ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
fit(d,ti,1330,72,1,'#f6f1e7'); fit(d,ar,1412,42,0,col[::-1]); fit(d,'from “%s”'%al,1474,32,0,'#cfc8bb'); fit(d,'full song at cohabi.org/label',1700,34,0,'#cfc8bb')
ov=np.array(ov); al_=ov[...,3:].astype(np.uint16); rgb=ov[...,:3][...,::-1].astype(np.uint16)
n=48; N=int(D*FPS); fr=np.geomspace(60,7000,n+1); lv=np.zeros((N,n)); win=np.hanning(2048)
px=np.pad(x,(1024,4096))
for i in range(N):
    m=np.abs(np.fft.rfft(px[int(i*22050/FPS):][:2048]*win)); q=(fr/22050*2048).astype(int)
    lv[i]=[m[q[j]:max(q[j]+1,q[j+1])].mean() for j in range(n)]
lv=np.log1p(lv); lv=np.clip((lv-np.percentile(lv,8,0))/(np.percentile(lv,98,0)-np.percentile(lv,8,0)+1e-6),0,1)
for i in range(1,N): lv[i]=np.maximum(lv[i],lv[i-1]*.86)
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-ss',str(st),'-t',str(D),'-i',a,'-af',f'afade=t=in:d=0.08,afade=t=out:st={D-1.2}:d=1.2','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out],stdin=subprocess.PIPE)
for i in range(N):
    t=i/N; ox=int(40+860*t*.25)+200; c=big[100:100+H,ox:ox+W].copy()
    e=lv[i,:10].mean(); s=int(860*(1+.018*e)); y0=250+(860-s)//2; x0=(W-s)//2
    c[y0:y0+s,x0:x0+s]=cv2.resize(im,(s,s),interpolation=cv2.INTER_AREA if im.shape[0]>s else cv2.INTER_LINEAR)
    for j in range(n):
        hh=int(6+90*lv[i,j]); xx=120+j*((W-240)//n)+4; cv2.rectangle(c,(xx,1590-hh//2),(xx+9,1590+hh//2),col,-1)
    r=slice(1270,1760); c[r]=((c[r].astype(np.uint16)*(255-al_[r])+rgb[r]*al_[r])//255).astype(np.uint8)
    p.stdin.write(c.tobytes())
p.stdin.close(); p.wait()
