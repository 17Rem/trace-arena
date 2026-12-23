"""Render the actual game mixer in stereo. No physical output or microphone."""
import argparse
import base64
import json
from pathlib import Path
import wave

from lab import STANDALONE, ROOT, fresh


MIX="""async ()=>{
 const g=__rangeGame,k=g.audio,events=[
   [0.1,'local'],[.73,'shot',-6],[1.36,'shot',12],[1.99,'shot',-24],[2.62,'shot',40],
   [3.25,'selfStep'],[3.88,'step',-6],[4.51,'step',12],[5.14,'step',-20],
   [5.77,'head'],[6.40,'burst'],[7.17,'muted']
 ]
 const rate=48000,ctx=new OfflineAudioContext(2,rate*8,rate)
 // Live fire wakes a suspended AudioContext. With an offline clock that
 // call can render the entire interval before the source is connected.
 // Only advance once every node at this timestamp has been scheduled.
 const advance=ctx.resume.bind(ctx)
 ctx.resume=()=>Promise.resolve()
 const master=ctx.createGain(),comp=ctx.createDynamicsCompressor()
 master.gain.value=k.master.gain.value
 comp.threshold.value=-18;comp.ratio.value=6
 master.connect(comp);comp.connect(ctx.destination)
 const kit=Object.assign(Object.create(Object.getPrototypeOf(k)),k,{
   ctx,master,_bell:{buffer:k._bell.buffer,last:-Infinity,count:0},_enemyShotAt:new Map()
 })
 const camera=g.camera.clone()
 camera.position.set(0,0,0);camera.rotation.set(0,0,0)
 kit.updateListener(camera)
 // Reuse a sample and playback rate to isolate gain and distance.
 kit._pick=cat=>k.samples[cat]?.[0]
 const rand=Math.random
 Math.random=()=>.5
 const point=x=>camera.position.clone().set(x*.8,0,-Math.abs(x)*.6)
 const gates=events.map(([time,type,x])=>ctx.suspend(time).then(()=>{
   if(type==='local')kit.shot('vx9',kit.localVolume)
   if(type==='shot')kit.enemyShot(point(x),'vx9',String(x))
   if(type==='selfStep')kit.step(true)
   if(type==='step')kit.enemyStep(point(x),true,camera)
   if(type==='head')kit.hit(true,true)
   if(type==='burst'){
     kit.shot('kx4',kit.localVolume)
     kit.hit(true,false)
     for(let i=1;i<=10;i++)kit.enemyShot(point((i%2?1:-1)*(5+2*i)),'vx9',String(100+i))
   }
   if(type==='muted'){
     kit.localVolume=kit.enemyVolume=kit.stepVolume=kit.bellVolume=0
     kit.shot('vx9',kit.localVolume)
     kit.enemyShot(point(5),'p9','mute')
     kit.enemyStep(point(5),true,camera)
     kit.step(true)
   }
   if(Math.abs(ctx.currentTime-time)>128/rate+1e-6)throw Error('Offline audio advanced during scheduling')
   return advance()
 }))
 let out
 try{
   out=await ctx.startRendering()
   await Promise.all(gates)
 }finally{Math.random=rand}
 const data=[out.getChannelData(0),out.getChannelData(1)]
 const rows=events.map(([time,type,x])=>{
   let l=0,r=0,peak=0
   const start=Math.round(time*rate),count=Math.round(.185*rate)
   for(let i=start;i<start+count;i++){
     const a=data[0][i],b=data[1][i]
     peak=Math.max(peak,Math.abs(a),Math.abs(b));l+=a*a;r+=b*b
   }
   return {type,x,peak,db:10*Math.log10(Math.max(1e-14,(l+r)/(count*2))),pan:(r-l)/(r+l+1e-16)}
 })
 const pcm=new Int16Array(out.length*2)
 let peak=0
 for(let i=0;i<out.length;i++)for(let j=0;j<2;j++){
   const s=data[j][i]
   peak=Math.max(peak,Math.abs(s));pcm[2*i+j]=Math.round(Math.max(-1,Math.min(1,s))*32767)
 }
 let binary=''
 const arr=new Uint8Array(pcm.buffer)
 for(let i=0;i<arr.length;i+=8192)binary+=String.fromCharCode(...arr.subarray(i,i+8192))
 return {peak,rows,wav:btoa(binary)}
}"""


# Exercise the unmodified real-time wake-up path separately from offline
# scheduling. The analyser is connected to the in-game master, never a mic.
WAKE="""async ()=>{
  const k=__rangeGame.audio,ctx=k.ctx
  const meter=ctx.createAnalyser()
  meter.fftSize=8192
  const data=new Float32Array(meter.fftSize)
  const peak=()=>{
    meter.getFloatTimeDomainData(data)
    let value=0
    for(const a of data)value=Math.max(value,Math.abs(a))
    return value
  }
  await ctx.suspend()
  k.master.connect(meter)
  try{
    const before=peak()
    k.shot('vx9',k.localVolume)
    let top=0
    for(let i=0;i<60 && top<.005;i++){
      await new Promise(resolve=>setTimeout(resolve,16))
      top=Math.max(top,peak())
    }
    return {before,top,state:ctx.state}
  }finally{k.master.disconnect(meter)}
}"""


def verify(p,folder):
    p.click('#btn-settings')
    p.click('[data-tabbtn=audio]')
    p.wait_for_function('Object.values(__rangeGame.audio.samples||{}).flat().length===68 && !!__rangeGame.audio._bell')
    wake=p.evaluate(WAKE)
    print('Real-time first shot',wake,flush=True)
    assert wake['state']=='running' and wake['before']<1e-5 and wake['top']>.005,wake
    result=p.evaluate(MIX)
    with wave.open(str(folder/'mixer.wav'),'wb') as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(48000)
        f.writeframes(base64.b64decode(result.pop('wav')))
    (folder/'mixer.json').write_text(json.dumps(result,indent=2),'utf8')
    rows=result['rows']
    for row in rows:
        print(row['type'],row.get('x',''),round(row['db'],1),'dBFS, pan',round(row['pan'],2))
    print('Peak',round(result['peak'],4),flush=True)
    assert .1<result['peak']<1
    for i in (1,2,3,4,6,7,8):
        assert rows[i]['pan']*rows[i]['x']>0 and abs(rows[i]['pan'])>.35
    levels=[row['db'] for row in rows]
    assert levels[1]>levels[2]>levels[3]>levels[4]
    assert levels[6]>levels[7]>levels[8]
    assert -18<levels[3]-levels[0]<-3,levels
    assert -20<levels[7]-levels[0]<0,levels
    assert levels[5]<levels[6] and levels[-1]<-100,levels


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--source',type=Path,default=STANDALONE)
    a=cli.parse_args()
    folder=ROOT/'output'/'audio-mix'/(a.source.stem+'-'+a.channel)
    folder.mkdir(exist_ok=True,parents=True)
    with fresh(a.channel,source=a.source,seed=882) as p:
        verify(p,folder)
