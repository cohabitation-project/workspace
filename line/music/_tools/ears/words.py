import os; EARS=os.environ.get('EARS_DIR','.'); MUSIC=os.environ.get('MUSIC_DIR','.')
import sherpa_onnx,glob,subprocess,numpy as np,os,json,time
while not (os.path.exists(EARS+'/tags.done')): time.sleep(5)
d=[p for p in glob.glob(os.environ.get('LINE_SPEECH_MODEL','')+'*') if os.path.isdir(p)][0]; g=lambda k:glob.glob(f'{d}/{k}*.onnx')[0]
r=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=g('encoder'),decoder=g('decoder'),joiner=g('joiner'),tokens=d+'/tokens.txt',num_threads=2,model_type='nemo_transducer'); O={}
for f in sorted(glob.glob(MUSIC+'/*/*.mp3')):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-af','highpass=f=120','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32); o=[]
    for i in range(0,len(x),16000*20):
        s=r.create_stream(); s.accept_waveform(16000,x[i:i+16000*20]); r.decode_stream(s); e=s.result
        w=[];
        for tok,t in zip(e.tokens,e.timestamps):
            if tok.startswith(' ') or tok.startswith('▁') or not w: w.append([tok.strip(' ▁'),round(i/16000+t,2)])
            else: w[-1][0]+=tok
        o+=w
    O[f.split('audio/')[1]]=o; json.dump(O,open(EARS+'/words.json','w'))
open(EARS+'/words.done','w').write('ok')
