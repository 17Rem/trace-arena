"""Render the single-kit mix from the actual browser audio graph, with no device playback."""
import argparse,base64,wave
from pathlib import Path
from lab import fresh,play,ROOT,STANDALONE
from verify_arena import leave

MIX="""async scenario=>{
  const g=__rangeGame, live=g.audio,rate=48000
  const menu=scenario==='preview',fight=scenario==='fight'
  const seconds=menu?6.45:fight?8:11
  const ctx=new OfflineAudioContext(2,Math.round(rate*seconds),rate),advance=ctx.resume.bind(ctx)
  ctx.resume=()=>Promise.resolve()
  const master=ctx.createGain(),comp=ctx.createDynamicsCompressor()
  master.gain.value=live.master.gain.value
  comp.threshold.value=-18;comp.ratio.value=6;master.connect(comp);comp.connect(ctx.destination)
  const kit=Object.assign(Object.create(Object.getPrototypeOf(live)),live,{
    ctx,master,_groups:{},_enemyShotAt:new Map(),duelBank:null
  })
  const cam=g.camera.clone()
  cam.position.set(0,0,0);cam.rotation.set(0,0,0)
  kit.updateListener(cam)
  const events=menu?[
    [.15,'kx4'],[1.18,'p9'],[3.12,'rk9'],[4.57,'sr50']
  ]:fight?[
    [.10,'step'],[.35,'kx4',11,1/9],[1.79,'p9',3,.5],
    [3.42,'rk9',5,.25],[5.08,'sr50',6,.1,'hip'],[6.25,'sr50'],
    [7.1,'step']
  ]:[
    [.1,'kx4'],[.58,'kx4',9,1/9],
    [1.85,'p9'],[2.45,'p9',6,.12,'fan'],
    [3.62,'rk9'],[4.24,'rk9',3,.25],
    [5.43,'sr50'],[6.28,'sr50',6,.1,'hip'],
    [7.26,'kx4',1,0,-6],[7.75,'rk9',1,0,10],[8.3,'sr50',1,0,-15],
    [8.97,'p9',1,0,7],[9.55,'kx4',1,0,-24],[10.15,'mute']
  ]
  let count=0
  const one=kit._sample.bind(kit)
  kit._sample=(buf,opt)=>{
    if(opt.shaped)count++
    else if(!fight)throw Error('Unrelated sample reached Deadeye gun mix')
    return one(buf,opt)
  }
  if(!fight)kit._pick=()=>{throw Error('Deadeye shot fell back to the standard sample bank')}
  const gates=[]
  for(const [start,id,n=1,dt=0,style] of events){
    for(let i=0;i<n;i++){
      const t=start+i*dt
      gates.push(ctx.suspend(t).then(()=>{
        if(menu){
          if(!kit.previewGun(id))throw Error('Silent audition')
        }else if(id==='step'){
          kit.enemyStep(cam.position.clone().set(-3,0,-3),true,cam)
        }else if(id==='mute'){
          kit.localVolume=kit.enemyVolume=0
          kit.shot('kx4',0);kit.enemyShot(cam.position,'sr50','mute')
        }else if(typeof style==='number'){
          kit.enemyShot(cam.position.clone().set(style*.8,0,-Math.abs(style)*.6),id,id)
        }else{
          if(fight){
            if(i%3===2)kit.enemyStep(cam.position.clone().set(5,0,-3),true,cam)
            if(i===1)kit.enemyShot(cam.position.clone().set(-7,0,-6),'p9','left')
            if(i===3)kit.enemyShot(cam.position.clone().set(9,0,-6),'rk9','right')
            if(i>0||n===1)kit.hit(false,i<3)
          }
          kit.shot(id,kit.localVolume,{fan:style==='fan',scoped:style!=='hip'})
        }
        return advance()
      }))
    }
  }
  const mix=await ctx.startRendering();await Promise.all(gates)
  const L=mix.getChannelData(0),R=mix.getChannelData(1)
  let peak=0
  const pcm=new Int16Array(mix.length*2)
  for(let i=0;i<mix.length;i++){
    peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]))
    pcm[2*i]=Math.round(L[i]*32767);pcm[2*i+1]=Math.round(R[i]*32767)
  }
  const levels=events.map(([start,id,n=1,dt=0,style])=>{
    const samples=Math.round(rate*((n-1)*dt+.15))
    let l=0,r=0
    for(let i=Math.round(start*rate);i<Math.round(start*rate)+samples;i++){
      l+=L[i]**2;r+=R[i]**2
    }
    return [id,n,style,Math.round(100*Math.log10(Math.max(1e-14,(l+r)/(2*samples))))/10,
            Math.round(100*(r-l)/(l+r+1e-16))/100]
  })
  let data=''
  const bytes=new Uint8Array(pcm.buffer)
  for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {peak,count,levels,wav:btoa(data)}
}"""

def render(p,folder,scenario):
    result=p.evaluate(MIX,scenario)
    with wave.open(str(folder/(scenario+'.wav')),'wb') as w:
        w.setparams((2,2,48000,0,'NONE',''))
        w.writeframes(base64.b64decode(result.pop('wav')))
    print(scenario,result,flush=True)
    assert .04<result['peak']<.92
    return result

def check(p,folder):
    play(p,mode='duel',field='court',bots=0)
    p.wait_for_function('!!__rangeGame.audio.duelBank && !!__rangeGame.audio.samples?.hitFlesh?.length')
    result=render(p,folder,'single-kit')
    levels=result['levels']
    assert result['count']==33
    assert levels[-1][3]<-95 and all(-55<row[3]<-12 for row in levels[:-1])
    assert all(row[4]*row[2]>0 and abs(row[4])>.5 for row in levels[8:13])
    # A nearby attacker is deliberately audible over your own fire. Compare
    # the same source at 6 and 24 m instead of capping the near player.
    assert levels[8][3]-levels[12][3]>6 and levels[10][3]<levels[6][3]
    assert 0<levels[6][3]-levels[0][3]<8
    demo=render(p,folder,'preview')
    assert demo['count']==20 and all(-45<x[3]<-18 for x in demo['levels'])
    fight=render(p,folder,'fight')
    assert fight['count']==33 and all(-62<x[3]<-12 for x in fight['levels'])
    # Wake up the live, muted context on a first shot. No microphone access.
    peak=p.evaluate("""async ()=>{
      const k=__rangeGame.audio,ctx=k.ctx,m=ctx.createAnalyser()
      m.fftSize=4096;k.master.connect(m)
      const data=new Float32Array(m.fftSize)
      await ctx.suspend()
      k.shot('kx4',k.localVolume)
      let top=0
      for(let i=0;i<75 && top<.008;i++){
        await new Promise(r=>setTimeout(r,15));m.getFloatTimeDomainData(data)
        for(const x of data)top=Math.max(top,Math.abs(x))
      }
      k.master.disconnect(m)
      return top
    }""")
    assert peak>.008,peak
    leave(p)
    assert not p.evaluate('__rangeGame.audio.duelMode')
    print('Four weapons, hip fire, fan, stereo pan, independent mute, wake and mode exit passed.')

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--html',type=Path,default=STANDALONE)
    a=cli.parse_args()
    folder=ROOT/'output/duel-mix'/(a.html.stem+'-'+a.channel)
    folder.mkdir(exist_ok=True,parents=True)
    with fresh(a.channel,a.html,seed=720) as page:check(page,folder)
