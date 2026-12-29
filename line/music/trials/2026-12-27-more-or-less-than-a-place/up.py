import torch,cv2,numpy as np,torch.nn as nn
torch.set_num_threads(2)
class N(nn.Module):
    def __init__(s,f=64,c=32):
        super().__init__(); b=[nn.Conv2d(3,f,3,1,1),nn.PReLU(f)]
        for _ in range(c): b+=[nn.Conv2d(f,f,3,1,1),nn.PReLU(f)]
        s.body=nn.ModuleList(b+[nn.Conv2d(f,48,3,1,1)]); s.u=nn.PixelShuffle(4)
    def forward(s,x):
        o=x
        for l in s.body: o=l(o)
        return s.u(o)+nn.functional.interpolate(x,scale_factor=4,mode='nearest')
m=N(); m.load_state_dict(torch.load('w/realesr-general-x4v3.pth',weights_only=True,map_location='cpu')['params']); m.eval()
def up(im,out):
    H,W=im.shape[:2]; r=np.zeros((H*4,W*4,3),np.uint8); T=400;p=16
    for y in range(0,H,T):
        for x in range(0,W,T):
            y0,x0=max(0,y-p),max(0,x-p); t=im[y0:min(H,y+T+p),x0:min(W,x+T+p)]
            with torch.no_grad(): o=m(torch.from_numpy(t[:,:,::-1].copy().astype(np.float32)/255).permute(2,0,1)[None])[0].permute(1,2,0).numpy()
            o=(o[:,:,::-1]*255).clip(0,255).astype(np.uint8); h=min(T,H-y)*4; w=min(T,W-x)*4; r[y*4:y*4+h,x*4:x*4+w]=o[(y-y0)*4:(y-y0)*4+h,(x-x0)*4:(x-x0)*4+w]
    return cv2.resize(r,out,interpolation=cv2.INTER_AREA)
for n in('plateA','plateB'):
    im=cv2.imread(f'a/{n}.png'); im=cv2.resize(im,(1200,1200),interpolation=cv2.INTER_AREA); cv2.imwrite(f'a/{n}_hi.png',up(im,(2400,2400)))
im=cv2.imread('/tmp/lab/label/art/sinanemia.png')
s=cv2.imread('a/seat.png',-1); al=s[...,3].copy(); g=np.zeros_like(al)
P=lambda *q:np.array([[x-380,y-600] for x,y in q]); cv2.fillPoly(g,[P((800,1150),(900,1165),(970,1185),(1000,1215),(1008,1260),(985,1310),(970,1340),(975,1390),(950,1500),(945,1585),(885,1585),(878,1340),(840,1280),(800,1230))],255); cv2.fillPoly(g,[P((715,1300),(805,1300),(800,1400),(790,1580),(740,1580),(735,1420))],255)
s[...,3]=np.maximum(al,cv2.GaussianBlur(g,(0,0),2.5)); cv2.imwrite('a/seat.png',s)
f=cv2.imread('a/front.png',-1); a=f[...,3].astype(np.float32); a[:305,:205]=0; a[a<40]=0; h=a.shape[0]; a[h-70:]*=np.linspace(1,0,70)[:,None]; f[...,3]=a; cv2.imwrite('a/front.png',f)
c=cv2.imread('a/church.png',-1); a=c[...,3].astype(np.float32); a[:,:62]=0; a[a<30]=0; a[455:]*=np.linspace(1,0,a.shape[0]-455)[:,None]; c[...,3]=a; cv2.imwrite('a/church.png',c)
for n,k in(('front',2),('seat',2),('church',3)):
    s=cv2.imread(f'a/{n}.png',-1); w,h=s.shape[1]*k,s.shape[0]*k; o=up(s[...,:3],(w,h)); cv2.imwrite(f'a/{n}_hi.png',np.dstack([o,cv2.resize(s[...,3],(w,h),interpolation=cv2.INTER_CUBIC)]))
def show(n,h=900,bg=(90,60,40)):
    s=cv2.imread(f'a/{n}_hi.png',-1); s=cv2.resize(s,(int(s.shape[1]*h/s.shape[0]),h),interpolation=cv2.INTER_AREA); k=s[...,3:]/255.; return (s[...,:3]*k+np.array(bg)*(1-k)).astype(np.uint8)
cv2.imwrite('sheet.png',np.hstack([show('front'),show('seat'),show('church')]))
