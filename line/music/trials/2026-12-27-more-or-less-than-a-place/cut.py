import onnxruntime as ort,cv2,numpy as np
s=ort.InferenceSession('w/isnet-general-use.onnx',providers=['CPUExecutionProvider']); n=s.get_inputs()[0].name
def matte(im):
    x=cv2.resize(im,(1024,1024))[:,:,::-1].astype(np.float32)/255-.5
    m=s.run(None,{n:x.transpose(2,0,1)[None]})[0][0,0]; m=(m-m.min())/(m.max()-m.min()); return cv2.resize(m,(im.shape[1],im.shape[0]),interpolation=cv2.INTER_CUBIC).clip(0,1)
A=cv2.imread('/tmp/lab/label/art/mickee-mickee-mouse-crustacean.png'); B=cv2.imread('/tmp/lab/label/art/sinanemia.png')
def save(im,box,name):
    x0,y0,x1,y1=box; c=im[y0:y1,x0:x1]; m=matte(c); cv2.imwrite(f'a/{name}.png',np.dstack([c,(m*255).astype(np.uint8)]))
    bg=np.full(c.shape,(200,60,200),np.float32); o=c*m[...,None]+bg*(1-m[...,None]); return cv2.resize(o.astype(np.uint8),(int(c.shape[1]*800/c.shape[0]),800))
r=[save(A,(400,600,1100,1600),'front'),save(B,(380,600,1080,1700),'seat'),save(A,(1000,680,1500,1200),'church')]
cv2.imwrite('sheet.png',np.hstack(r)); print(np.hstack(r).shape)
