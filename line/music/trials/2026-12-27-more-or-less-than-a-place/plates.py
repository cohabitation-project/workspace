import torch,cv2,numpy as np,time
torch.set_num_threads(2); L=torch.jit.load('w/big-lama.pt',map_location='cpu').eval()
A=cv2.imread('/tmp/lab/label/art/mickee-mickee-mouse-crustacean.png'); B=cv2.imread('/tmp/lab/label/art/sinanemia.png')
def lama(im,m,size):
    a=cv2.resize(im,(size,size),interpolation=cv2.INTER_AREA); k=(cv2.resize(m,(size,size))>20).astype(np.float32)
    with torch.no_grad(): o=L(torch.from_numpy(a[:,:,::-1].copy().astype(np.float32)/255).permute(2,0,1)[None],torch.from_numpy(k)[None,None])[0]
    return (o.permute(1,2,0).numpy()[:,:,::-1]*255).clip(0,255).astype(np.uint8)
def put(m,png,box):
    al=cv2.imread(png,-1)[...,3]; x0,y0,x1,y1=box; m[y0:y1,x0:x1]=np.maximum(m[y0:y1,x0:x1],(al>15).astype(np.uint8)*255)
def comp(im,m,size):
    f=cv2.resize(lama(im,m,size),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_CUBIC); s=cv2.GaussianBlur(m,(0,0),7)[...,None]/255.; s=np.clip(s*1.6,0,1); o=im*(1-s)+f*s
    g=im.astype(np.float32)-cv2.GaussianBlur(im,(0,0),2); return (o).clip(0,255).astype(np.uint8)
mA=np.zeros(A.shape[:2],np.uint8); put(mA,'a/front.png',(400,600,1100,1600)); mA[:, :]=cv2.dilate(mA,np.ones((45,45))); mA[60:235,650:1600]=255; cv2.ellipse(mA,(470,400),(420,480),0,0,360,255,-1); mA[600:950,120:900]=255
A1=comp(A,mA,800); cv2.imwrite('a/plateA_church.png',A1)
mc=np.zeros_like(mA); cv2.fillPoly(mc,[np.array([[1030,1190],[1030,1080],[1080,1040],[1100,840],[1140,680],[1180,680],[1230,860],[1300,920],[1380,1010],[1460,1070],[1530,1160],[1530,1195]])],255); mc=cv2.dilate(mc,np.ones((21,21)))
A2=comp(A1,mc,800); cv2.imwrite('a/plateA.png',A2)
mB=np.zeros(B.shape[:2],np.uint8); put(mB,'a/seat.png',(380,600,1080,1700)); cv2.fillPoly(mB,[np.array([[720,1130],[1030,1180],[1030,1340],[990,1360],[970,1600],[720,1600]])],255); mB=cv2.dilate(mB,np.ones((41,41))); mB[40:400,380:1440]=255; mB[1610:1800,1540:1800]=255; mB[480:1170,800:1720]=255; mB[360:520,1330:1500]=255
B1=comp(B,mB,896); cv2.imwrite('a/plateB.png',B1)
cv2.imwrite('sheet.png',np.hstack([cv2.resize(x,(640,640)) for x in (A1,A2,B1)]))
