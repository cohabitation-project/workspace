from ears import *; import glob,pickle,os,sys,contextlib,io
a=Nn('MSD_musicnn.npz'); b=Nn('MTT_musicnn.npz')
with contextlib.redirect_stdout(io.StringIO()): p=passt()
O={}
for f in sorted(glob.glob(MUSIC+'/*/*.mp3')):
    y=load(f,16000); x=patches(y); lv=x.mean((1,2)).numpy(); u=[];v=[]
    for i in range(0,len(x),32): u.append(a(x[i:i+32]).numpy()); v.append(b(x[i:i+32]).numpy())
    z=load(f,32000); n=320000; z=np.pad(z,(0,max(0,n-len(z)))); q=np.unique(np.linspace(0,len(z)-n,5).astype(int))
    q=[i for i in q if np.abs(z[i:i+n]).max()>.01] or [0]
    with contextlib.redirect_stdout(io.StringIO()): w=p(torch.tensor(np.stack([z[i:i+n] for i in q]))).numpy()
    O[f.split('audio/')[1]]=dict(msd=np.concatenate(u),mtt=np.concatenate(v),aset=w,at=[i/32000 for i in q],lv=lv,sec=len(y)/16000); pickle.dump(O,open('all.pkl','wb')); print(len(O),f[-40:],flush=True)
