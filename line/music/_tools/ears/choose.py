from pick import *
pc=lambda v:np.array([((v<x).sum()+((v==x).sum()-1)/2)/max(1,len(v)-1) for x in v])   # share of songs beaten; ties share
ALL=np.concatenate([r['T'] for r in R]); mu=ALL.mean(0); sd=ALL.std(0)+1e-6; L=4      # 4 patches = 12 s
def windows(r):
    T=(r['T']-mu)/sd; n=len(T); song=T.mean(0); w=np.array([x[1] for x in W.get(r['k'],[])]); o=[]
    for i in range(0,max(1,n-L+1)):
        t=r['idx'][i]*3*187*256/16000/3; q=T[i:i+L]; j=i+L; prev=r['lv'][max(0,i-2):i]
        o.append(dict(t=float(t),voice=float(r['vt'][i:i+L].mean()),words=int(((w>=t)&(w<t+12)).sum()),stand=float(np.linalg.norm(q.mean(0)-song)),odd=float(np.linalg.norm(q.mean(0))/10),
            step=float(r['lv'][i:i+2].mean()-(prev.mean() if len(prev) else r['lv'][i:i+2].mean())),drum=float(r['dr'][i:i+L].mean())))
    return o
LINE={'hip-hop','acoustic / indie folk','rock','metal','country','soul / r&b','jazz'}
for r in R:
    r['w']=windows(r); hasvoice=r['voice']>np.median([x['voice'] for x in R]) or r['dens']>15
    r['job']='line' if (r['fam'] in LINE and hasvoice) else None
    if not r['job']: r['job']='energy' if r['fam'] in('rock','metal') or r['sub'] in('house','techno','dubstep / bass','drum and bass','trance') or r['fam']=='hip-hop' else 'mood'
for job in('line','mood','energy'):
    Q=[r for r in R if r['job']==job]; 
    if not Q: continue
    if job=='line':
        for r in Q: r['best']=max(r['w'],key=lambda x:x['voice']*4+min(x['words'],25)/25*.5+x['stand']*.03); 
        parts={'voice up front':[r['best']['voice'] for r in Q],'words land clearly':[r['best']['words'] for r in Q],'stands out from the rest of the song':[r['best']['stand'] for r in Q],'the song goes somewhere':[r['change'] for r in Q]}
    elif job=='mood':
        for r in Q: r['best']=r['w'][0]
        parts={'opening sounds like nothing else here':[r['w'][0]['odd'] for r in Q],'calm enough to sit under a video':[-r['w'][0]['drum'] for r in Q],'the song goes somewhere':[r['change'] for r in Q]}
    else:
        for r in Q: r['best']=max(r['w'],key=lambda x:x['step']); r['best']=dict(r['best'],t=max(0,r['best']['t']-2))
        parts={'how hard it drops':[r['best']['step'] for r in Q],'beat after the drop':[r['best']['drum'] for r in Q],'the song goes somewhere':[r['change'] for r in Q]}
    P={a:pc(np.array(v)) for a,v in parts.items()}
    for i,r in enumerate(Q): r['why']={a:float(P[a][i]) for a in P}; r['score']=float(np.mean(list(r['why'].values()))); r['drop1']=[float(np.mean([v for b,v in r['why'].items() if b!=a])) for a in r['why']]
R.sort(key=lambda r:-r['score'])
if __name__=='__main__':
    ms=lambda t:f"{int(t//60)}:{int(t%60):02d}"
    for job in('line','mood','energy'):
        Q=[r for r in R if r['job']==job]; print(f'\n### {job} {len(Q)}')
        for r in Q[:8]: print(f"{r['score']:.2f} {r['k'][:60]:60} {r['fam']}/{r['sub']} at {ms(r['best']['t'])} words {r['best']['words']} | "+', '.join(f'{a} {v:.2f}' for a,v in r['why'].items()))
    for job in('line','mood','energy'):
        Q=[r for r in R if r['job']==job]; n=len(Q[0]['drop1']); print(job,'top 1 when one measure is removed:',[max(Q,key=lambda r:r['drop1'][d])['k'].split('/')[1][:26] for d in range(n)])
    i=next(i for i,r in enumerate(R) if 'more-or-less' in r['k']); r=R[i]; print('\nchurch track:',i+1,'of',len(R),r['job'],round(r['score'],2),r['why'])
    json.dump([dict(file=r['k'],genre=r['fam'],sub=r['sub'],second=r['second'],job=r['job'],score=round(r['score'],3),start=round(r['best']['t'],1),why={a:round(v,2) for a,v in r['why'].items()}) for r in R],open('picks.json','w'),indent=1)
