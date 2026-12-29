import pickle,numpy as np,csv,json,re,collections,os
ns={}; exec('\n'.join(l for l in open('ears.py').read().split('\n') if l.startswith(('MTT=','MSD='))),ns); MTT,MSD=ns['MTT'],ns['MSD']; AS=[r[2] for r in list(csv.reader(open('labels.csv')))[1:]]
O=pickle.load(open('all.pkl','rb')); O={k:v for k,v in O.items() if '18-something-to-grow-in' not in k}; W=json.load(open('words.json'))
# how common each tag is where the model learned (approx share of its training songs): a tag has to beat its own habit
PR={'rock':.42,'pop':.29,'alternative':.23,'indie':.20,'electronic':.19,'dance':.16,'metal':.08,'Hip-Hop':.07,'folk':.07,'country':.07,'ambient':.08,'House':.06,'jazz':.11,'soul':.11,'blues':.08,'punk':.09,'rnb':.06,'acoustic':.09,'experimental':.08,'electronica':.09,'chillout':.10,'funk':.05,'heavy metal':.03,'hard rock':.06,'indie rock':.10,'alternative rock':.13}
m=lambda o,t:o['msd'].mean(0)[MSD.index(t)]/PR[t]; s=lambda o,*t:float(sum(o['aset'].mean(0)[AS.index(x)] for x in t)); g=lambda o,*t:float(sum(o['mtt'].mean(0)[MTT.index(x)] for x in t))
FAM={'hip-hop':lambda o:.7*m(o,'Hip-Hop')+6*s(o,'Hip hop music','Rapping'),
 'electronic':lambda o:.35*m(o,'electronic')+.35*m(o,'electronica')+2*s(o,'Electronic music','Techno','Synthesizer','Dubstep','House music','Trance music')+.5*g(o,'techno','synth'),
 'acoustic / indie folk':lambda o:.3*m(o,'indie')+.4*m(o,'folk')+.4*m(o,'acoustic')+2.5*s(o,'Acoustic guitar','Strum')+.8*s(o,'Guitar'),
 'rock':lambda o:.45*m(o,'rock')+.3*m(o,'indie rock')+.3*m(o,'alternative rock')+1.6*s(o,'Drum kit','Rock music','Electric guitar','Punk rock'),
 'metal':lambda o:.8*m(o,'metal')+.3*m(o,'heavy metal')+5*s(o,'Heavy metal'),
 'country':lambda o:1.1*m(o,'country')+5*s(o,'Country'),
 'soul / r&b':lambda o:.6*m(o,'soul')+.5*m(o,'rnb')+3*s(o,'Rhythm and blues','Soul music'),
 'jazz':lambda o:.9*m(o,'jazz')+4*s(o,'Jazz')}
def sub(o,f):
    if f!='electronic': return ''
    c={'ambient / film score':.5*m(o,'ambient')+3*s(o,'Ambient music','Soundtrack music','Scary music','New-age music'),'house':.6*m(o,'House')+4*s(o,'House music'),'techno':5*s(o,'Techno')+.5*g(o,'techno'),'dubstep / bass':5*s(o,'Dubstep'),'drum and bass':7*s(o,'Drum and bass'),'trance':6*s(o,'Trance music')}; return max(c,key=c.get)
Vt=[MTT.index(x) for x in('vocal','vocals','male vocal','singing','male voice','female vocal','voice','man','male')]; Dr=[MTT.index(x) for x in('drums','beat','beats','fast','loud','techno')]
R=[]
for k,o in O.items():
    T=np.concatenate([o['msd'],o['mtt']],1); live=o['lv']>np.percentile(o['lv'],90)*.35; idx=np.where(live)[0]; T1=T[live]; f={a:b(o) for a,b in FAM.items()}; r=sorted(f,key=f.get)[::-1]
    N=T1/np.linalg.norm(T1,axis=1,keepdims=True); change=1-float((N@N.T).mean()); lv=o['lv'][live]; voice=o['mtt'][live][:,Vt].mean(1); w=W.get(k,[]); dens=len(w)/(o['sec']/60)
    sing=s(o,'Singing','Male singing','Rapping','Speech','Female singing')
    R.append(dict(k=k,sec=o['sec'],fam=r[0],second=r[1],margin=f[r[0]]/f[r[1]],sub=sub(o,r[0]),voice=float(voice.mean()),sing=sing,dens=dens,change=change,T=T1,idx=idx,lv=lv,vt=voice,dr=o['mtt'][live][:,Dr].mean(1)))
KN={'the-ninja-twins':'hip-hop','sinanemia':'electronic','mickee-mickee-mouse-crustacean':'electronic','this-is-who-i-am':'electronic','lo-fidelity-acoustic-passions':'acoustic / indie folk'}
if __name__=='__main__':
    for a in sorted({r['k'].split('/')[0] for r in R}): q=[r for r in R if r['k'].startswith(a)]; print(a.ljust(34),KN.get(a,'?').ljust(22),dict(collections.Counter(r['fam'] for r in q).most_common()),dict(collections.Counter(r['sub'] for r in q if r['sub']).most_common()))
    x=sorted(R,key=lambda r:r['change']); print('\nLEAST CHANGE (filler?)'); [print('  ',i+1,r['k'].split('/')[1],round(r['change'],3)) for i,r in enumerate(x[:12])]; i=[r['k'] for r in x].index(next(r['k'] for r in x if 'more-or-less' in r['k'])); print('  church track rank from most repetitive:',i+1,'of',len(x))
    print('voice',sorted((round(r['voice'],3),round(r['sing'],2),round(r['dens']),r['k'][-34:]) for r in R)[-14:])
