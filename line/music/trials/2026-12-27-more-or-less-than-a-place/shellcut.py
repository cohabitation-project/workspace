import cv2,numpy as np
A=cv2.imread('a/front_hi.png',-1)[...,:3]; o=[]
for i,(x,y,r) in enumerate([(775,660,56),(902,679,60),(888,1404,58),(710,763,58),(751,1069,54),(994,1394,56),(911,1138,56),(707,652+ -2,52)]):
    c=A[y-r:y+r,x-r:x+r].copy(); g=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY); m=np.full(g.shape,cv2.GC_PR_BGD,np.uint8); m[g<46]=cv2.GC_BGD; m[g>88]=cv2.GC_PR_FGD; cv2.circle(m,(r,r),r//3,cv2.GC_FGD,-1); yy,xx=np.mgrid[0:2*r,0:2*r]; m[np.hypot(xx-r,yy-r)>r*.98]=cv2.GC_BGD
    cv2.grabCut(c,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK); f=((m==1)|(m==3)).astype(np.uint8); f=cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((9,9))); n,l,s,_=cv2.connectedComponentsWithStats(f); f=(l==l[r,r]).astype(np.uint8); h,_=cv2.findContours(f,0,2); f=np.zeros_like(f); cv2.fillPoly(f,[cv2.convexHull(max(h,key=cv2.contourArea))],1)
    c=cv2.resize(c,(256,256),interpolation=cv2.INTER_CUBIC); a=cv2.GaussianBlur(cv2.resize(f*255,(256,256),interpolation=cv2.INTER_CUBIC),(0,0),1.8); a=np.clip((a.astype(np.float32)-110)*2.2,0,255); c=np.clip(cv2.addWeighted(c,1.6,cv2.GaussianBlur(c,(0,0),4),-.6,0).astype(np.float32)*1.32,0,255); s=np.dstack([c,a]).astype(np.uint8); cv2.imwrite(f'a/shell{i}.png',s); k=a[...,None]/255; o.append((c*k+np.array([90,50,30])*(1-k)).astype(np.uint8))
cv2.imwrite('sheet.png',np.hstack(o))
