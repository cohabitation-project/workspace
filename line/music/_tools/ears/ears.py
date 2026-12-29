import os; EARS=os.environ.get('EARS_DIR','.'); MUSIC=os.environ.get('MUSIC_DIR','.')
import numpy as np,torch,librosa,subprocess,csv,warnings; warnings.filterwarnings('ignore')
import torch.nn.functional as F
torch.set_num_threads(2)
MTT=['guitar','classical','slow','techno','strings','drums','electronic','rock','fast','piano','ambient','beat','violin','vocal','synth','female','indian','opera','male','singing','vocals','no vocals','harpsichord','loud','quiet','flute','woman','male vocal','no vocal','pop','soft','sitar','solo','man','classic','choir','voice','new age','dance','male voice','female vocal','beats','harp','cello','no voice','weird','country','metal','female voice','choral']
MSD=['rock','pop','alternative','indie','electronic','female vocalists','dance','00s','alternative rock','jazz','beautiful','metal','chillout','male vocalists','classic rock','soul','indie rock','Mellow','electronica','80s','folk','90s','chill','instrumental','punk','oldies','blues','hard rock','ambient','acoustic','experimental','female vocalist','guitar','Hip-Hop','70s','party','country','easy listening','sexy','catchy','funk','electro','heavy metal','Progressive rock','60s','rnb','indie pop','sad','House','happy']
class Nn:
    def __init__(s,f):
        d=np.load(f); s.p=next(iter(k for k in d.files if k.endswith('conv2d/kernel'))).replace('conv2d/kernel',''); s.d={k[len(s.p):]:torch.tensor(np.asarray(d[k],np.float32)) for k in d.files if k.startswith(s.p)}
    def n(s,b,i): return b if i==0 else f'{b}_{i}'
    def bn(s,x,i,ax):  # x channels on axis ax
        k=s.n('batch_normalization',i); g=lambda q:s.d[f'{k}/{q}'].reshape([-1 if a==ax else 1 for a in range(x.dim())]); return (x-g('moving_mean'))/torch.sqrt(g('moving_variance')+1e-3)*g('gamma')+g('beta')
    def cv(s,x,i,pad=0): k=s.n('conv2d',i); return F.relu(F.conv2d(x,s.d[k+'/kernel'].permute(3,2,0,1),s.d[k+'/bias'],padding=pad))
    @torch.no_grad()
    def __call__(s,x):      # x: B,T,96
        x=s.bn(x[:,None],0,1); p7=F.pad(x,(0,0,3,3)); f=[]
        for i,inp in((0,p7),(1,p7)): f.append(s.bn(s.cv(inp,i),i+1,1).amax(3))
        for i,k in((2,128),(3,64),(4,32)): f.append(s.bn(s.cv(F.pad(x,(0,0,(k-1)//2,k//2)),i),i+1,1).amax(3))
        fe=torch.cat(f,1).transpose(1,2)            # B,T,C
        c1=s.bn(s.cv(F.pad(fe[:,None],(0,0,3,3)),5),6,1)[...,0].transpose(1,2)   # B,T,64
        c2=s.bn(s.cv(F.pad(c1[:,None],(0,0,3,3)),6),7,1)[...,0].transpose(1,2)+c1
        c3=s.bn(s.cv(F.pad(c2[:,None],(0,0,3,3)),7),8,1)[...,0].transpose(1,2)+c2
        m=torch.cat([fe,c1,c2,c3],2); q=torch.stack([m.amax(1),m.mean(1)],2).flatten(1)
        q=s.bn(q,9,1); q=F.relu(q@s.d['dense/kernel']+s.d['dense/bias']); q=s.bn(q,10,1); return torch.sigmoid(q@s.d['dense_1/kernel']+s.d['dense_1/bias'])
def load(f,sr): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32)
def patches(y):
    m=np.log10(10000*librosa.feature.melspectrogram(y=y,sr=16000,hop_length=256,n_fft=512,n_mels=96).T+1); n=187; return torch.tensor(np.stack([m[i:i+n] for i in range(0,max(1,len(m)-n+1),n)]).astype(np.float32))
def passt():
    from hear21passt.base import get_basic_model
    import hear21passt.models.passt as P
    import inspect,re
    m=get_basic_model(mode='logits',arch='passt_s_swa_p16_128_ap476') if False else None
    from hear21passt.models.preprocess import AugmentMelSTFT; from hear21passt.models.passt import get_model
    try: net=get_model(arch='passt_s_swa_p16_128_ap476',pretrained=False)
    except TypeError: net=get_model(arch='passt_s_swa_p16_128_ap476')
    sd=torch.load(EARS+'/passt.pt',map_location='cpu',weights_only=True); print('passt load',net.load_state_dict(sd,strict=False)); net.eval()
    mel=AugmentMelSTFT(n_mels=128,sr=32000,win_length=800,hopsize=320,n_fft=1024,freqm=48,timem=192,htk=False,fmin=0.0,fmax=None,norm=1,fmin_aug_range=10,fmax_aug_range=2000).eval()
    def go(x):
        with torch.no_grad(): o=net(mel(x)[:,None]); return torch.sigmoid(o[0] if isinstance(o,tuple) else o)
    return go
AS=[r[2] for r in list(csv.reader(open(EARS+'/labels.csv')))[1:]]
