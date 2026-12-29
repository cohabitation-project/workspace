import cv2,numpy as np,cairocffi as cairo,subprocess,sys,os,math,json
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1)
W,H,FPS=1080,1920,30; SONG='/tmp/lab/label/audio/mickee-mickee-mouse-crustacean/08-its-more-or-less-than-a-place.mp3'
D=json.load(open('music.json')); BT=np.array(D['beats']); LO,HI,ALL=[np.array(D[k]) for k in('lo','hi','all')]; END=D['end']
fi=lambda t:min(len(LO)-1,max(0,int(t*FPS)))
def since(t):
    i=np.searchsorted(BT,t+1e-6)-1; return t-BT[i] if i>=0 else 9.
def hit(t,k=7): return math.exp(-since(t)*k)
def beatn(t): return int(np.searchsorted(BT,t+1e-6)-1)
cl=lambda x,a=0.,b=1.:max(a,min(b,x))
def ease(x): x=cl(x); return x*x*(3-2*x)
def lerp(a,b,x): return a+(b-a)*x
def rd(n): return cv2.imread(f'a/{n}.png',-1)
def pre(s):
    s=s.copy(); s[...,:3]=(s[...,:3].astype(np.uint16)*s[...,3:]//255).astype(np.uint8); return s
# ---- pieces
F=rd('front_hi'); S=rd('seat_hi'); C=rd('church_hi'); PA=rd('plateA_hi')[...,:3]; PB=rd('plateB_hi')[...,:3]
def name_on_chair(s):
    im=Image.fromarray(s[...,:3][...,::-1]); d=Image.new('RGBA',im.size,(0,0,0,0)); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf',74)
    patch=s[770:1040,175:700,:3]; m=((patch.max(2)>70)*255).astype(np.uint8); m=cv2.dilate(m,np.ones((9,9))); patch[:]=cv2.inpaint(patch.copy(),m,9,cv2.INPAINT_TELEA); im=Image.fromarray(s[...,:3][...,::-1])
    t=Image.new('RGBA',(560,230),(0,0,0,0)); q=ImageDraw.Draw(t); q.text((280,60),'CHURCH',font=f,anchor='mm',fill=(205,200,190,235)); q.text((280,150),'SEARCHER',font=f,anchor='mm',fill=(205,200,190,235))
    t=t.rotate(-5.2,expand=True,resample=Image.BICUBIC); im.paste(t,(165,785),t); s[...,:3]=np.array(im)[...,::-1]; return s
S=name_on_chair(S)
def split(s,boxes):   # lights off + lights only
    b=s[...,:3]; hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); m=(((hsv[...,0]>8)&(hsv[...,0]<36)&(hsv[...,1]>70)&(hsv[...,2]>165))|(hsv[...,2]>196)).astype(np.float32); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((41,41))); k=np.zeros_like(m)
    for x0,y0,x1,y1 in boxes: k[y0:y1,x0:x1]=1
    m=cv2.GaussianBlur(cv2.dilate(m*k,np.ones((5,5))),(0,0),2.5)[...,None]; off=s.copy(); off[...,:3]=(b*(1-.86*m)).astype(np.uint8); on=np.dstack([(b*m).astype(np.uint8),np.zeros(b.shape[:2],np.uint8)]); return off,on
_m=np.zeros(F.shape[:2],np.uint8); _m[318:402,728:792]=255; F[...,:3]=cv2.inpaint(F[...,:3].copy(),_m,7,cv2.INPAINT_TELEA)
FO,FL=split(F,[(715,150,1070,510),(505,235,612,335),(1118,228,1208,318),(740,700,980,930)]); SO,SL=split(S,[(570,140,780,420)])
FACE=(886,330); CHEST=(858,816); STAFF=(246,622)
def mip(s): 
    o=[s]
    while min(o[-1].shape[:2])>60: o.append(cv2.pyrDown(o[-1]))
    return o
class Sp:
    def __init__(q,s,add=False): q.m=mip(s if add else pre(s)); q.h,q.w=s.shape[:2]; q.add=add
FOs,FLs,SOs,SLs,Cs=Sp(FO),Sp(FL,1),Sp(SO),Sp(SL,1),Sp(C)
g=cv2.GaussianBlur(cv2.cvtColor(C[...,:3],cv2.COLOR_BGR2GRAY),(0,0),1.6).astype(np.float32); al=C[...,3].astype(np.float32)/255
ed=np.abs(g-cv2.GaussianBlur(g,(0,0),5))*al*9+cv2.morphologyEx(cv2.GaussianBlur(al,(0,0),2),cv2.MORPH_GRADIENT,np.ones((5,5)))*230*(np.linspace(1,0,len(al))[:,None]**.35); ed=np.clip(ed-28,0,255)
CL=np.dstack([ed*.42,ed*.76,ed,ed*0]).clip(0,255).astype(np.uint8); CLs=Sp(CL,1)
def place(cv,sp,x,y,sc,rot=0,a=1.,tint=None,anchor=None,flip=False,wipe=None):
    if a<=.004 or sc<=0: return
    ax,ay=anchor or (sp.w/2,sp.h/2); L=0
    while sc*2**L<.5 and L<len(sp.m)-1: L+=1
    im=sp.m[L]; k=sc*2**L; f=1/2**L; c,s=math.cos(rot),math.sin(rot); fx=-1 if flip else 1
    M=np.array([[k*c*fx,-k*s],[k*s*fx,k*c]]); A=np.array([ax*f,ay*f]); T=np.array([x,y])-M@A
    P=np.array([[0,0],[im.shape[1],0],[0,im.shape[0]],[im.shape[1],im.shape[0]]])@M.T+T; x0,y0=np.floor(P.min(0)).astype(int); x1,y1=np.ceil(P.max(0)).astype(int); x0,y0=max(0,x0),max(0,y0); x1,y1=min(cv.shape[1],x1),min(cv.shape[0],y1)
    if x1<=x0 or y1<=y0: return
    if wipe is not None: im=im.copy(); im[:int(im.shape[0]*(1-wipe))]=0
    o=cv2.warpAffine(im,np.c_[M,T-[x0,y0]],(x1-x0,y1-y0),flags=cv2.INTER_LINEAR); r=cv[y0:y1,x0:x1]; col=o[...,:3]
    if tint is not None: col=cv2.multiply(col,tuple(float(v) for v in tint)+(0,))
    if a<1: col=cv2.convertScaleAbs(col,alpha=a)
    if sp.add: cv2.add(r,col,r); return
    al=o[...,3]; al=cv2.convertScaleAbs(al,alpha=a) if a<1 else al; inv=cv2.merge([255-al]*3); cv2.add(cv2.multiply(r,inv,scale=1/255.),col,r)
def glowsprite(n,col,p=2.2):
    y,x=np.mgrid[-1:1:n*1j,-1:1:n*1j]; r=np.clip(1-np.hypot(x,y),0,1)**p; return Sp(np.dstack([r*col[0],r*col[1],r*col[2],r*0]).astype(np.uint8),1)
WARM=glowsprite(512,(70,150,255)); WHITE=glowsprite(512,(255,245,235),3); COOL=glowsprite(512,(255,190,120))
def shell(sz,base,seed):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,sz,sz); c=cairo.Context(s); c.scale(sz,sz); n=9; pts=[]
    for i in range(n*8+1):
        u=i/(n*8); a=math.radians(200+140*u); r=.62+.035*abs(math.sin(u*n*math.pi)); pts.append((.5+r*math.cos(a)*.78,.86+r*math.sin(a)*1.2))
    c.move_to(.44,.9); [c.line_to(*p) for p in pts]; c.line_to(.56,.9); c.curve_to(.64,.96,.36,.96,.44,.9); c.close_path(); g=cairo.RadialGradient(.42,.4,.05,.5,.86,.85); b=np.array(base)
    g.add_color_stop_rgba(0,*np.clip(b*1.25,0,1),1); g.add_color_stop_rgba(.6,*b,1); g.add_color_stop_rgba(1,*(b*.35),1); c.set_source(g); c.fill_preserve(); c.set_line_width(.012); c.set_source_rgba(*(b*.25),1); c.stroke_preserve(); c.clip()
    for i in range(n+1):
        p=pts[min(i*8,len(pts)-1)]; c.move_to(.5,.9); c.line_to(*p); c.set_line_width(.016); c.set_source_rgba(*(b*.35),.75); c.stroke(); c.move_to(.51,.9); c.line_to(p[0]+.022,p[1]); c.set_line_width(.012); c.set_source_rgba(1,.97,.92,.35); c.stroke()
    for k in range(5): c.save(); c.translate(.5,.9); c.scale(.78,1.2); c.arc(0,0,.2+k*.09,math.pi,2*math.pi); c.restore(); c.set_line_width(.008); c.set_source_rgba(*(b*.4),.3); c.stroke()
    return np.frombuffer(s.get_data(),np.uint8).reshape(sz,sz,4).copy()
class PSp(Sp):
    def __init__(q,s): q.m=mip(s); q.h,q.w=s.shape[:2]; q.add=False
SH=[Sp(rd(f'shell{i}')) for i in range(8)]
rng=np.random.default_rng(7)
# ---- moving plates: sky drifts, sea runs
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def plate(P,hor,t,cx,cy,z,flip=False,sea=1.,sky=1.):  # cx,cy in 0..1 of plate; z = plate px per screen px (smaller = closer)
    n=P.shape[0]; w,h=W*z,H*z; x0=cl(cx*n-w/2,0,n-w-1); y0=cl(cy*n-h/2,0,n-h-1); X=xx*z+x0; Y=yy*z+y0
    if flip: X=(n-1)-X
    d=np.clip((Y/n-hor)/(1-hor),-1,1); s=np.clip(d*14,0,1)*np.clip((.62-d)*5,0,1); k=np.clip(-d*6,0,1); wob=np.sin(Y*.021+X*.006+t*1.3)*s; out=None
    for ph in(0.,.5):
        p=(t*.42+ph)%1; u=(t*.05+ph)%1; w_=1-abs(2*p-1); a=cv2.remap(P,X+wob*5+(p-.5)*10*s*sea+(u-.5)*70*k*sky,Y+(p-.5)*(8+46*np.clip(d,0,1))*s*sea+np.cos(X*.012+t*1.7)*s*3,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        if ph==0: out=(a,w_,1-abs(2*u-1))
    a0,wp,wu=out; sk=(Y[:,0]/n<hor); hy=int(sk.sum()); f=np.empty_like(a0); 
    if hy>0: cv2.addWeighted(a0[:hy],wu,a[:hy],1-wu,0,f[:hy])
    if hy<H: cv2.addWeighted(a0[hy:],wp,a[hy:],1-wp,0,f[hy:])
    toS=lambda px,py:(((n-1-px*n if flip else px*n)-x0)/z,(py*n-y0)/z); return f,toS
def grade(im,mul=(1,1,1),sat=1.,gam=1.,add=(0,0,0)):
    if sat!=1: g=cv2.cvtColor(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR); im=cv2.addWeighted(im,sat,g,1-sat,0)
    x=np.arange(256)/255.; L=np.stack([np.clip((x**gam)*mul[i]*255+add[i],0,255) for i in range(3)],1).astype(np.uint8).reshape(256,1,3); return cv2.LUT(im,L)
VIG=(1-.62*np.clip(np.hypot((xx-W/2)/(W*.85),(yy-H/2)/(H*.66))-.25,0,1)**1.6); VIG=cv2.merge([(VIG*255).astype(np.uint8)]*3); NOI=[cv2.resize(rng.normal(128,15,(H//2+40,W//2+40)).clip(0,255).astype(np.uint8),(W+80,H+80)) for _ in range(5)]
def finish(im,t,bloom=.55,grain=1.):
    q=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA); b=cv2.subtract(q,(188,188,188,0)); b=cv2.addWeighted(cv2.GaussianBlur(b,(0,0),5),1.8,cv2.GaussianBlur(b,(0,0),22),2.2,0); im=cv2.scaleAdd(cv2.resize(b,(W,H)),bloom,im); im=cv2.multiply(im,VIG,scale=1/255.)
    i=int(t*FPS); n=NOI[i%5]; ox,oy=(i*37)%80,(i*53)%80; n=cv2.cvtColor(n[oy:oy+H,ox:ox+W],cv2.COLOR_GRAY2BGR); return cv2.addWeighted(im,1,n,.26*grain,-33.3*grain)
# ---- space
STX=rng.uniform(-1,1,(900,3)); STX[:,2]=rng.uniform(.15,1,900); SC=rng.uniform(.4,1,900)
NEB=np.zeros((480,270,3),np.float32)
for o in(3,6,12,24,48,96): _q=rng.random((o*2,o)); NEB+=cv2.resize(np.dstack([_q,_q*.5+rng.random((o*2,o))*.5,_q*.4+rng.random((o*2,o))*.6]).astype(np.float32),(270,480),interpolation=cv2.INTER_CUBIC)/o**.8*3
NEB=np.clip(NEB/NEB.max()-.42,0,1); NEB=cv2.resize((NEB*np.array([120,62,46])).astype(np.float32),(W,H)).clip(0,255).astype(np.uint8)
def space(t,v=.02,neb=1.,drift=0.):
    im=cv2.convertScaleAbs(NEB,alpha=neb); z=(STX[:,2]-t*v)%.85+.15; x=(STX[:,0]*W*.62/z+W/2+drift*W/z*.2); y=STX[:,1]*H*.62/z+H/2; 
    for a,b,c,d in zip(x,y,z,SC):
        if -4<a<W+4 and -4<b<H+4: e=cl((1-c)*1.5+.25)*d*cl((1-c)*6); r=.8+1.9*(1-c)*d; cv2.circle(im,(int(a*16),int(b*16)),int(r*16),(int(255*e),int(240*e),int(225*e)),-1,cv2.LINE_AA,4)
    return im
def person(cv,x,y,sc,t,lights=1.,tint=(1,1,1),walk=0.,rot=0.,lamp=1.,a=1.,anchor=(858,1960),flip=False):
    i=fi(t); pu=lights*(.55+.55*LO[i]+.25*hit(t)); b=beatn(t); s=since(t)
    if walk: rot+=walk*.035*math.sin(math.pi*(b+min(1,s/.5))); y-=walk*abs(math.sin(math.pi*min(1,s/.51)))*46*sc
    c,q=math.cos(rot),math.sin(rot); fx=-1 if flip else 1; pt=lambda p:(x+((p[0]-anchor[0])*c*fx-(p[1]-anchor[1])*q)*sc,y+((p[0]-anchor[0])*q*fx+(p[1]-anchor[1])*c)*sc); kw=dict(rot=rot,anchor=anchor,flip=flip)
    X,Y=pt(FACE); place(cv,WARM,X,Y,sc*4.2,a=.35*pu*a)
    place(cv,FOs,x,y,sc,tint=tint,a=a,**kw); place(cv,FLs,x,y,sc,a=min(1,pu)*a,**kw)
    if pu>1: place(cv,FLs,x,y,sc,a=(pu-1)*a,**kw)
    place(cv,WARM,X,Y,sc*2.6,a=.5*pu*a); X2,Y2=pt(CHEST); place(cv,WARM,X2,Y2,sc*1.3,a=.45*pu*a)
    X3,Y3=pt(STAFF); 
    if lamp: place(cv,WARM,X3,Y3-70*sc,sc*1.9,a=.75*lamp*pu*a); place(cv,SH[2],X3,Y3-60*sc,sc*1.0,rot=rot-.12,a=a,tint=(.8,1.1,1.5)); place(cv,WARM,X3,Y3-70*sc,sc*.7,a=.6*lamp*pu*a)
    return (X,Y),(X2,Y2),(X3,Y3)
def sitter(cv,x,y,sc,t,rot=0.,tint=(1,1,1),lights=1.):
    p=lights*(.6+.6*LO[fi(t)]); place(cv,SOs,x,y,sc,rot,tint=tint); place(cv,SLs,x,y,sc,rot,a=min(1,p)); c,s=math.cos(rot),math.sin(rot); dx,dy=(690-SOs.w/2)*sc,(280-SOs.h/2)*sc; X,Y=x+dx*c-dy*s,y+dx*s+dy*c; place(cv,WARM,X,Y,sc*1.6,a=.7*p); return X,Y
def beam(cv,x,y,ang,L,spread,a):
    q=np.zeros((H//4,W//4),np.uint8); p=[(x,y)]+[(x+L*math.cos(ang+e),y+L*math.sin(ang+e)) for e in np.linspace(-spread,spread,9)]; cv2.fillPoly(q,[np.array([[int(u*4),int(v*4)] for u,v in p])],255,cv2.LINE_AA,4)
    d=np.hypot(xx[::4,::4]-x,yy[::4,::4]-y); q=cv2.GaussianBlur(q,(0,0),2)*np.clip(1-d/L*.75,0,1)**1.3*a; q=cv2.resize(q.astype(np.float32),(W,H)); cv2.add(cv,np.dstack([q*.72,q*.86,q]).clip(0,255).astype(np.uint8),cv)
SP=rng.uniform(0,1,(160,6))
def shells(cv,t,n,cx,cy,rx,ry,sp=.25,size=.35,tint=(1,1,1),a=1.,front=None,tilt=.35,ex=1.):
    q=[]
    for i in range(n):
        s=SP[i]; r=(.35+.65*s[0]**.5)*ex; th=s[1]*6.283+t*sp*(1.6-r*.6); x,y=r*math.cos(th)*rx,r*math.sin(th)*ry; q.append((math.sin(th),cx+x*math.cos(tilt)-y*math.sin(tilt)*.5,cy+y+x*math.sin(tilt)*.5+(s[2]-.5)*ry*.5,i))
    for z,x,y,i in sorted(q):
        if front is not None and (z>0)!=front: continue
        s=SP[i]; k=size*(.45+.7*s[3])*(1+.38*z); l=.55+.45*(z+1)/2; place(cv,SH[i%8],x,y,k,rot=s[4]*6.283+t*(s[5]-.5)*2.4,a=a,tint=tuple(v*l for v in tint))
def nave(cv,t,grow,cx,cy,sc,a=1.,push=0.,col=(1.,.74,.36)):   # arches of light, drawn one by one
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(s); c.set_line_cap(1); N=9; pr=None
    for k in range(N):
        g=cl(grow-k*.8); 
        if g<=0: break
        z=1+(k-push%1)*.52
        if z<.45: continue
        q=sc/z; w,h=560*q,1020*q; base=cy+420*q; e=cl(1.25/z)*a*cl((z-.45)*4); L=[(cx-w,base),(cx-w,base-h*.42)]; R=[(cx+w,base),(cx+w,base-h*.42)]
        for off,lw,al in((0,5,1),(.055,2.2,.75),(.11,1.6,.5)):
            W2=w*(1-off); c.set_line_width(max(1,lw*q**.5)); c.set_source_rgba(*col,al*e); lng=h*1.3+w*.9
            for sg in(-1,1):
                c.move_to(cx+sg*W2,base); c.line_to(cx+sg*W2,base-h*.42); c.curve_to(cx+sg*W2,base-h*.78,cx+sg*W2*.42,base-h*.97,cx,base-h*(1.06-off*.8)); c.set_dash([lng*ease(g),lng*3]); c.stroke()
        c.set_dash([]); c.set_line_width(max(.8,1.5*q)); c.set_source_rgba(*col,.55*e*cl(g*2-1))
        for sg in(-1,1):
            for u in(.33,.66): c.move_to(cx+sg*w*u*.98,base-h*(1.02-.55*u**2.2)); c.line_to(cx+sg*w*u*.98,base-h*.42); c.stroke()
            c.arc(cx+sg*w*.5,base-h*.62,w*.13,0,6.283); c.stroke()
            if pr: 
                for f in(0,.42): c.move_to(cx+sg*w,base-h*f); c.line_to(cx+sg*pr[0],pr[1]-pr[2]*f); c.stroke()
        if pr: c.move_to(cx,base-h*1.06); c.line_to(cx,pr[1]-pr[2]*1.06); c.stroke()
        pr=(w,base,h)
    o=np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)[...,:3]; cv2.add(cv,o,cv); q=cv2.GaussianBlur(cv2.resize(o,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),4); cv2.add(cv,cv2.resize(cv2.convertScaleAbs(q,alpha=1.1),(W,H)),cv)
def rose(cv,x,y,r,t,g,a=1.):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(s); P=[(1.,.70,.22),(.90,.22,.16),(.20,.42,.95),(.16,.70,.48),(.62,.26,.80),(.95,.45,.16)]; c.translate(x,y); c.rotate(t*.05); gold=(1,.80,.42); pt=lambda R,th:(R*r*math.cos(th),R*r*math.sin(th))
    def pane(R0,R1,th,hw,k,e):
        if e<=0: return
        R1=R0+(R1-R0)*ease(e); m=lerp(R0,R1,.62); c.new_path(); c.move_to(*pt(R0,th-hw*.72)); c.line_to(*pt(m,th-hw)); c.curve_to(*pt(lerp(m,R1,.6),th-hw),*pt(lerp(m,R1,.92),th-hw*.35),*pt(R1,th)); c.curve_to(*pt(lerp(m,R1,.92),th+hw*.35),*pt(lerp(m,R1,.6),th+hw),*pt(m,th+hw)); c.line_to(*pt(R0,th+hw*.72)); c.close_path()
        b=.42+.30*math.sin(t*2.1+k*1.9)+.28*hit(t)*(1 if (k+beatn(t))%3==0 else 0); q=P[k%6]; gr=cairo.RadialGradient(0,0,R0*r,0,0,R1*r); gr.add_color_stop_rgba(0,*q,a*b*1.1); gr.add_color_stop_rgba(1,*q,a*b*.55); c.set_source(gr); c.fill_preserve(); c.set_source_rgba(*gold,a*.95); c.set_line_width(3.2); c.stroke()
    for i in range(12): pane(.36,.70,6.2832*i/12,.215,i,cl(g*3))
    for i in range(24): pane(.72,.97,6.2832*(i+.5)/24,.108,i*5+2,cl(g*3-1))
    for R,w_,e in((.345,3,0),(.71,3,.8),(.99,6,1.6),(1.04,2,1.8)):
        e=cl(g*3-e); c.new_path(); c.arc(0,0,R*r,-1.57,-1.57+6.2832*e); c.set_source_rgba(*gold,a); c.set_line_width(w_); c.stroke()
    o=np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)[...,:3]; cv2.add(cv,o,cv)
def dust(cv,t,n,seed,col=(150,200,255),v=(6,-22),a=1.,sz=1.6):
    r=np.random.default_rng(seed); p=r.uniform(0,1,(n,4))
    for q in p:
        x=(q[0]*W+v[0]*t*(.5+q[2])*4+22*math.sin(t*.8+q[3]*6))%W; y=(q[1]*H+v[1]*t*(.5+q[2])*4)%H; e=a*(.35+.65*q[3])*(.6+.4*math.sin(t*3+q[1]*40)); bg=cv[int(y),int(x)]; cv2.circle(cv,(int(x*16),int(y*16)),int((sz*(.4+q[2]))*16),tuple(min(255,int(bg[c_])+max(0,int(col[c_]*e*.8))) for c_ in(0,1,2)),-1,cv2.LINE_AA,4)
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans-ExtraLight.ttf'; FONT=FONT if os.path.exists(FONT) else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def words(cv,lines,a):
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)
    for txt,y,s,sp in lines:
        f=ImageFont.truetype(FONT,s); w=sum(d.textlength(ch,font=f)+sp for ch in txt)-sp; x=W/2-w/2
        for ch in txt: d.text((x,y),ch,font=f,fill=235,anchor='lm'); x+=d.textlength(ch,font=f)+sp
    cv2.add(cv,cv2.convertScaleAbs(cv2.merge([np.array(im)]*3),alpha=a),cv)
def planet(cv,x,y,R,t):
    x0,y0,x1,y1=max(0,int(x-R)),max(0,int(y-R)),min(W,int(x+R)+1),min(H,int(y+R)+1)
    if x1<=x0 or y1<=y0: return
    u=(xx[y0:y1,x0:x1]-x)/R; v=(yy[y0:y1,x0:x1]-y)/R; r2=u*u+v*v; z=np.sqrt(np.clip(1-r2,0,1)); lon=np.arctan2(u,z+1e-4)/3.1416; lat=np.arcsin(np.clip(v,-1,1))/3.1416
    sea=cv2.remap(PB,(lon*.9+.5+t*.006)%1*2000+150,((lat+.5)*300+1480).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT); cl_=cv2.remap(PA,((lon*1.1+.5+t*.012)%1*2100+100).astype(np.float32),((lat+.5)*1300+60).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    cm=np.clip((cl_[...,2].astype(np.float32)-92)/70,0,1)[...,None]; o=sea*np.array([1.5,1.25,.8])*(1-cm)+np.array([235,225,215])*cm; li=np.clip(-u*.55-v*.45+z*.55,0.02,1.2)[...,None]; rim=(1-z)**3; o=o*li+rim[...,None]*np.array([255,170,90])*np.clip(li,0,1)*1.3
    m=np.clip((1-np.sqrt(r2))*R/1.5,0,1)[...,None]; q=cv[y0:y1,x0:x1]; q[:]=(q*(1-m)+np.clip(o,0,255)*m).astype(np.uint8)
def black(): return np.zeros((H,W,3),np.uint8)
HA,HB=.733,.622
# ---- the shots
def wake(t,u,d):
    im=black(); k=lerp(1.08,1.3,ease(u)); on=cl((t-.55)*2.2); fl=on*(.4+.9*hit(t,5)) if t<4.2 else 1.; person(im,540+(-FACE[0]+858)*k,900+(1960-330)*k,k,t,lights=fl,tint=tuple(v*(.05+.5*fl*ease(u*1.6)) for v in(1,.9,.9)),lamp=0,rot=0); dust(im,t,50,1,a=.6*on); words(im,[("IT'S MORE OR LESS",1640,50,13),("THAN A PLACE",1712,50,13),("church searcher",1806,34,6)],cl((t-2.2)*1.2)*cl((d-t)*1.6)); return finish(im,t,.8)
def alone(t,u,d):
    im=space(t,.018); w=math.sin(t*.5)*.05; x,y=390+14*math.sin(t*.4),1260+22*math.sin(t*.7); k=lerp(.27,.40,ease(u)); g=.55+.45*math.sin(t*9)*.2+.3*LO[fi(t)]; gx,gy=735,560; bx,by=x+(690-700)*k*1+30*k,y-(1100-280)*k; a=cl((t-7.4)/2)*cl((d-t)*1.5)
    beam(im,bx+60*k,by,math.atan2(gy-by,gx-bx),1000,.50,.9*a*g); place(im,CLs,gx+2*math.sin(t*13),gy,.36*lerp(.92,1.05,u),a=1.3*a*g,wipe=ease((t-8)/6)); place(im,COOL,gx,gy,1.6,a=.22*a); X=sitter(im,x,y,k,t,rot=w,tint=(.95,.85,.8)); return finish(im,t,.7)
def approach(t,u,d):
    im=space(t,.04,.8); R=lerp(150,1500,ease(u)**2.2); planet(im,lerp(620,560,u),lerp(760,1900,ease(u)**1.5),R,t); place(im,COOL,lerp(620,560,u),lerp(760,1900,ease(u)**1.5),R/170,a=.25); sitter(im,lerp(500,540,u),lerp(1180,820,ease(u)),lerp(.24,.13,u),t,rot=.1*math.sin(t*.8),tint=(.8,.7,.65)); return finish(im,t,.6)
def fall(t,u,d):
    im,ts=plate(PA,HA,t,.45,.26,lerp(1.2,.7,u),sky=3); im=grade(im,(1.0,.9,.82),1,1.2)
    r=np.random.default_rng(5)
    for i in range(46):
        q=r.uniform(0,1,5); z=.35+q[2]*1.5; place(im,SH[i%8],q[0]*1300-110+30*math.sin(t*2+i),((q[1]*2600+t*1100*z*.8)%2600)-300,.26*z,rot=q[3]*6+t*(q[4]-.5)*7,tint=(.75,.8,.85) if z<1 else (1,1,1))
    person(im,560+25*math.sin(t*3),1560-120*ease(u),.42,t,rot=.10*math.sin(t*2.2),tint=(.95,.9,.85),anchor=(858,1000)); w=ease((u-.82)/.18); im=cv2.addWeighted(im,1-w,np.full_like(im,245),w,0); return finish(im,t,.6)
def church_at(im,ts,px,py,sc,t,tint=(1,1,1),a=1.,flip=False,win=0.): X,Y=ts(px,py); place(im,Cs,X,Y,sc,a=a,tint=tint,anchor=(700,1390),flip=flip); 
def shore(t,u,d):
    fl=cl(1-(t-d+ (d-T0))*4); im,ts=plate(PB,HB,t,lerp(.55,.6,u),.56,lerp(1.22,1.1,u)); im=grade(im,(.86,.80,.74),1.05,1.35); church_at(im,ts,.72,HB+.012,.36,t,(1.25,1.05,.9)); sc=lerp(.30,.52,u); person(im,lerp(400,430,u),lerp(1560,1800,u),sc,t,walk=1,tint=(.95,.88,.82)); dust(im,t,30,2,a=.5); return finish(im,t,.6)
def mid(t,u,d):
    im,ts=plate(PB,HB,t,.45,.5,lerp(.82,.76,u)); im=grade(im,(.86,.80,.74),1.05,1.35); shells(im,t,34,540,1130,620,330,sp=1.1,size=.42,front=False); person(im,540,2560,1.0,t,walk=.35,tint=(.95,.88,.82)); shells(im,t,34,540,1130,620,330,sp=1.1,size=.55,front=True); return finish(im,t,.6)
def feet(t,u,d):   # shells jump to him
    im,ts=plate(PB,HB,t,.35,.8,.62); im=grade(cv2.GaussianBlur(im,(0,0),5),(.86,.8,.74),1.05,1.35); person(im,520,1720,1.12,t,tint=(1,.92,.86),anchor=(858,1500),rot=.02*math.sin(t*4)); r=np.random.default_rng(3); 
    for i in range(30):
        q=r.uniform(0,1,5); p=cl((u*1.5-q[0]*.6)/.55); e=ease(p); x0,y0=q[1]*1400-160,2050+q[2]*200; x1,y1=350+q[3]*330,760+q[4]*760; x=lerp(x0,x1,e); y=lerp(y0,y1,e)-math.sin(p*3.14)*260; 
        if p<1: place(im,SH[i%8],x,y,.62*(1-.4*e),rot=q[0]*6+t*6*(1-e))
        elif p>=1: place(im,WHITE,x1,y1,.32,a=cl(1-(u*1.5-q[0]*.6-.55)*6))
    return finish(im,t,.6)
WD=[dict(P='A',f=0,m=(.55,.62,1.55),px=.70,ch=[(.80,.46,0)],n='red'),dict(P='B',f=1,m=(.55,1.05,1.45),px=.4,ch=[(.36,.30,1),(.52,.42,0),(.70,.27,1)]),dict(P='A',f=1,m=(1.5,.7,1.15),px=.45,ch=[(.45,.62,0)],hang=1),dict(P='B',f=0,m=(1.15,1.25,.55),px=.55,ch=[(.40,.2,0),(.5,.26,1),(.6,.22,0),(.7,.3,1),(.8,.2,0)]),dict(P='A',f=0,m=(.95,1.2,1.35),px=.6,ch=[(.6,.75,1)]),dict(P='B',f=1,m=(1.5,1.1,.75),px=.5,ch=[(.5,.5,0),(.5,.5,1)])]
def world(k):
    w=WD[k]
    def f(t,u,d):
        P,h=(PA,HA) if w['P']=='A' else (PB,HB); im,ts=plate(P,h,t,w['px']+.03*u,.55,lerp(1.18,1.04,ease(u)),flip=bool(w['f'])); im=grade(im,w['m'],1.1,1.4); fx=(lambda p:1-p) if w['f'] else (lambda p:p); tn=tuple(.85*v for v in w['m'])
        for i,(px,sc,fl) in enumerate(w['ch']):
            X,Y=ts(fx(px) if w['f'] else px,h+.012); pop=1+.05*hit(t,6)*(1 if (i+beatn(t))%2 else 0); place(im,Cs,X,Y,sc*pop,tint=tn,anchor=(700,1390),flip=bool(fl))
            if w.get('hang'): place(im,Cs,X-200,-60+40*u,sc*.9,rot=math.pi,tint=tuple(v*.8 for v in tn),anchor=(700,1390))
            place(im,WARM,X,Y-330*sc,sc*1.6,a=.35+.4*hit(t))
        s=[.40,.36,.5,.34,.38,.55][k]; person(im,[330,760,560,540,300,560][k]+[60,-60,0,0,50,0][k]*u,[1700,1740,1880,1760,1720,1900][k],s,t,walk=1,tint=tuple(cl(.9*v,.4,1.3) for v in w['m']),flip=k in(1,3)); dust(im,t,40,20+k,col=tuple(int(120*v) for v in w['m']),a=.6); fl=cl(1-u*7); im=cv2.addWeighted(im,1,np.full_like(im,255),.35*fl,0) if fl>0 else im; return finish(im,t,.65)
    return f
def before(t,u,d):
    im,ts=plate(PA,HA,t,.62,.6,lerp(.8,.62,ease(u))); im=grade(im,(1.05,.95,.85),.8); X,Y=ts(.62,HA+.02); place(im,Cs,X,Y,lerp(.95,1.25,ease(u)),tint=(1.2,1.1,1.0),anchor=(600,1390)); person(im,lerp(500,520,u),1840,.36,t,tint=(.42,.38,.36),lights=.5*(1-u*.4),lamp=.5); return finish(im,t,.45)
CH2=np.random.default_rng(9)
def gone(t,u,d):
    im,ts=plate(PA,HA,t,.62,.6,.62,sea=.6); im=grade(im,(1.05*(1-.2*u),.95*(1-.2*u),.85*(1-.25*u)),.8); X,Y=ts(.62,HA+.02); g=ease(u*1.15); s=Cs.m[1]; mk=s.copy(); n=NMAP; vis=np.clip((n-(g*1.25-.12))*7,0,1); mk=(mk*vis[...,None]).astype(np.uint8); q=PSp.__new__(PSp); q.m=[mk]; q.h,q.w=mk.shape[:2]; q.add=False; place(im,q,X,Y,2.5,tint=(1.2,1.1,1.0),anchor=(300,695))
    sc=1.25
    for a,b,th,v in DUST:
        p=(g*1.25-.12-th)
        if 0<p<.75: x=X+(a-600)*sc+p*900*v+60*math.sin(p*9+a); y=Y+(b-1390)*sc-p*420*v; e=(1-p/.75); cv2.circle(im,(int(x*16),int(y*16)),int((1.2+2.6*v*e)*16),(int(92*e+30),int(100*e+30),int(104*e+30)),-1,cv2.LINE_AA,4)
    person(im,520,1840,.36,t,tint=(.42,.38,.36),lights=.35*(1-u),lamp=.3*(1-u)); return finish(im,t,.45)
def bare(t,u,d):
    im,ts=plate(PB,HB,t,.45,.52,lerp(1.05,1.12,u),sea=.55,sky=.7); im=grade(im,(.72,.62,.55),.55,1.12); sitter(im,470,1440,.44,t,tint=(.6,.55,.52),lights=.12+.05*math.sin(t*2)); f=ease((u-.86)/.14); im=cv2.convertScaleAbs(im,alpha=1-f); return finish(im,t,.4)
def spark(t,u,d):
    im=black(); k=lerp(1.5,1.25,ease(u)); g=cl(u*2.2); person(im,540,900+(1960-816)*k,k,t,lights=.25+.95*g,tint=tuple(v*(.10+.45*g) for v in(1,.92,.9)),lamp=0); place(im,WARM,540,900,lerp(.5,4.4,ease(u)),a=.6*g); shells(im,t,40,540,900,900,760,sp=.8,size=.5,a=cl(u*2-.6),front=True,tint=(.7,.85,1.0)); return finish(im,t,.85)
def build(t,u,d):
    im=cv2.convertScaleAbs(space(t,.03,.5),alpha=.75); b=(t-T0)/.511; gr=(math.floor(b)+ease((b%1)*2.0))*.62; cy=lerp(1130,1080,u); nave(im,t,gr,540,cy,lerp(1.25,.98,ease(u)),push=0); place(im,WARM,540,cy-120,3.2,a=.35+.2*LO[fi(t)]); shells(im,t,44,540,cy,560,250,sp=.9,size=.30,front=False,a=cl(u*3),tint=(.7,.85,1)); person(im,540,1600,.46,t,tint=(.75,.82,.95),rot=.012*math.sin(t*3)); shells(im,t,44,540,cy,560,250,sp=.9,size=.38,front=True,a=cl(u*3),tint=(.8,.92,1.05)); return finish(im,t,.8)
def face(t,u,d):
    im=cv2.convertScaleAbs(NEB,alpha=.8); k=lerp(.66,.76,ease(u)); cy=820; rose(im,540,cy,lerp(520,600,u),t,cl(u*1.6),1.); place(im,WARM,540,cy,4.2,a=.5); person(im,540-(FACE[0]-858)*k,cy+(1960-330)*k,k,t,tint=(.85,.9,1.02),lights=1.15,rot=0); dust(im,t,70,31,a=.9); return finish(im,t,.8)
def lightchurch(t,u,d):   # the same church, made of light, on the same shore
    im,ts=plate(PA,HA,t,lerp(.56,.62,u),.58,lerp(.95,1.15,ease(u))); im=grade(im,(.78,.78,.95),1.1,1.05); X,Y=ts(.62,HA+.02); g=ease(.12+u*1.9); sc=lerp(1.02,.82,ease(u)); l=.8+.5*hit(t); place(im,WARM,X,Y-430*sc,4.6*sc,a=.55*g); 
    for e in(1,.7): place(im,CLs,X,Y,sc,a=l*e,anchor=(600,1390),wipe=.08+.92*g)
    person(im,X-60,Y+360*sc,.42*sc/.9,t,tint=(.95,.95,1.0)); shells(im,t,60,X,Y-420*sc,620,240,sp=.6,size=.26,a=g,tint=(.75,.95,1.15)); return finish(im,t,.8)
def through(t,u,d):   # flying down the nave of stars
    im=space(t,.14,.7); nave(im,t,20,540,1060,1.12,push=(t-T0)/1.022,col=(1.,.76,.42)); shells(im,t,70,540,1000,680,620,sp=.7,size=.34,front=False,tint=(.75,.9,1.1)); person(im,540,1540,.40,t,tint=(.85,.9,1.05),rot=.05*math.sin(t*1.7)); shells(im,t,70,540,1000,680,620,sp=.7,size=.42,front=True,tint=(.85,1.,1.15)); return finish(im,t,.8)
def carry(t,u,d):   # every world's church, small, going round him
    im=space(t,.03,1.); k=lerp(.62,.42,ease(u)); cy=1010; place(im,WARM,540,cy-200*k,6*k,a=.55); q=[]
    for i in range(6): th=i*1.047+t*.55; q.append((math.sin(th),540+math.cos(th)*455,cy+math.sin(th)*150-30,i))
    for z,x,y,i in sorted(q):
        if z<=0: m=WD[i]['m']; s=.26*(1+.35*z); place(im,CLs,x,y,s,a=.9+.5*hit(t),tint=(m[0]*1.1,m[1],m[2]*.95)); place(im,WARM,x,y,s*3,a=.22)
    shells(im,t,60,540,cy,760,330,sp=.5,size=.2,front=False,tint=(.75,.9,1.1)); person(im,540,cy+760*k+80,k,t,tint=(.88,.92,1.05),rot=.03*math.sin(t*1.6),lights=1.1)
    for z,x,y,i in sorted(q):
        if z>0: m=WD[i]['m']; s=.26*(1+.35*z); place(im,WARM,x,y,s*3,a=.22); [place(im,CLs,x,y,s,a=.9+.5*hit(t),tint=(m[0]*1.1,m[1],m[2]*.95)) for _ in(0,1)]
    shells(im,t,60,540,cy,760,330,sp=.5,size=.28,front=True); return finish(im,t,.8)
def home(t,u,d):
    im,ts=plate(PB,HB,t,.45,.52,1.12,sea=.7,sky=.7); im=grade(im,(.80,.84,.98),1.,1.12); place(im,WARM,ts(.8,.3)[0]-150,ts(.8,.52)[1],5,a=.35); sitter(im,470,1440,.44,t,tint=(.85,.92,1.05),lights=1.); f=ease((t-(END-1.9))/1.5); im=cv2.convertScaleAbs(im,alpha=1-f); words(im,[("church searcher",880,58,10),("It's More or Less Than a Place",970,34,3),("music by Geoffrey David Cooper",1660,27,2),("film made with Setu, an AI",1705,27,2)],ease((t-(END-1.7))/.9)); return finish(im,t,.55*(1-f)+.2)
_n=np.random.default_rng(2); NMAP=cv2.resize(_n.random((14,14)).astype(np.float32),(750,780),interpolation=cv2.INTER_CUBIC)*.45+cv2.resize(_n.random((60,60)).astype(np.float32),(750,780))*.15+np.linspace(0,.5,750)[None,:].astype(np.float32)[:,::-1]*0+np.linspace(.0,.5,780)[:,None].astype(np.float32)
_al=Cs.m[1][...,3]; _al=_al; NMAP=cv2.resize(NMAP,(_al.shape[1],_al.shape[0])); ys,xs=np.where(_al>150); _i=_n.choice(len(ys),2600); DUST=[(xs[i]*2,ys[i]*2,float(NMAP[ys[i],xs[i]]),.3+_n.random()*.7) for i in _i]
b=lambda x:float(BT[np.argmin(abs(BT-x))])
CUT=[(0,wake),(b(6.0),alone),(b(18.3),approach),(b(24.4),fall),(b(29.85),shore),(b(33.9),mid),(b(36),feet)]+[(b(38+2.045*k),world(k)) for k in range(6)]+[(b(50),before),(b(54.1),gone),(b(58),bare),(b(62),spark),(b(66),build),(b(78.2),face),(b(82.3),lightchurch),(b(90.4),through),(b(98.6),carry),(b(110.1),home)]
T0=0.
def frame(n):
    global T0
    t=n/FPS; i=max(k for k,(s,_) in enumerate(CUT) if s<=t+1e-6); T0=CUT[i][0]; d=CUT[i+1][0] if i+1<len(CUT) else END; return CUT[i][1](t,cl((t-T0)/(d-T0)),d)
def enc(a,z,out):
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-threads','1',out+'.part.mp4'],stdin=subprocess.PIPE)
    for n in range(a,z): p.stdin.write(frame(n).tobytes())
    p.stdin.close(); assert p.wait()==0; os.replace(out+'.part.mp4',out)
if __name__=='__main__':
    if sys.argv[1]=='still':
        import time; o=[]
        for s in sys.argv[3:]: q=time.time(); f=frame(int(float(s)*FPS)); print(s,round(time.time()-q,2),end='s | '); o.append(cv2.resize(f,(360,640),interpolation=cv2.INTER_AREA))
        n=5; o+=[np.zeros_like(o[0])]*((-len(o))%n); cv2.imwrite(sys.argv[2],np.vstack([np.hstack(o[i:i+n]) for i in range(0,len(o),n)]))
    elif sys.argv[1]=='scene':
        for k in map(int,sys.argv[2:]): z=int(round(CUT[k+1][0]*FPS)) if k+1<len(CUT) else int(END*FPS); a=int(math.ceil(CUT[k][0]*FPS-1e-6)); z=int(math.ceil(CUT[k+1][0]*FPS-1e-6)) if k+1<len(CUT) else int(END*FPS); enc(a,z,f'out/s{k:02d}.mp4'); print('scene',k,z-a,flush=True)
