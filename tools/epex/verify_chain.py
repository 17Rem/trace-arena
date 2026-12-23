"""Compare head and body hits through the same real Web Audio graph at full cadence."""
import argparse
import base64
from array import array
import json
from pathlib import Path
import wave

from lab import STANDALONE, ROOT, fresh


RENDER="""async ({shots,head})=>{
  const k=__rangeGame.audio
  const rate=48000,ctx=new OfflineAudioContext(1,rate*5,rate)
  const gate=ctx.resume.bind(ctx)
  ctx.resume=()=>Promise.resolve()
  const master=ctx.createGain(),comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-18;comp.ratio.value=6
  master.gain.value=k.master.gain.value
  master.connect(comp);comp.connect(ctx.destination)
  const kit=Object.assign(Object.create(Object.getPrototypeOf(k)),k,
    {ctx,master})
  // Hold ordinary sample selection and pitch constant for the paired renders.
  const random=Math.random
  Math.random=()=>.5
  const seen=[],pick=kit._pick.bind(kit)
  kit._pick=key=>{
    if(['hitFlesh','hitShield','break','head'].includes(key))seen.push(key)
    return pick(key)
  }
  const hits=[],events=[]
  function fire(t,weapon,number,rpm,end=false){
    for(let i=0;i<number;i++){
      events.push({t:t+i*60/rpm,weapon,finish:end && i===number-1,
        shield:i<Math.floor(number/2),broke:i===Math.floor(number/2)-1})
    }
  }
  fire(.16,'p9',1,168)
  fire(.86,'vx9',6,1020)
  fire(1.85,'kx4',10,900,true)
  fire(3.08,'rk9',3,620)
  fire(3.74,'tr9',8,850,true)
  const gates=events.map(({t,weapon,finish,shield,broke})=>ctx.suspend(t).then(()=>{
    if(shots)kit.shot(weapon,kit.localVolume)
    kit.hit(head,shield,broke)
    if(broke)kit.shieldBreak(true)
    if(shots && finish)kit.kill(weapon)
    if(Math.abs(ctx.currentTime-t)>128/rate+1e-6)throw Error('Scheduling failed')
    hits.push({t:ctx.currentTime,surface:seen.at(-1)})
    return gate()
  }))
  let buf
  try{
    buf=await ctx.startRendering()
    await Promise.all(gates)
  }finally{Math.random=random}
  const data=buf.getChannelData(0),pcm=new Int16Array(data.length)
  let peak=0
  for(let i=0;i<data.length;i++){
    peak=Math.max(peak,Math.abs(data[i]))
    pcm[i]=Math.round(Math.max(-1,Math.min(1,data[i]))*32767)
  }
  function rms(t,d){
    const i=Math.round(t*rate),n=Math.round(d*rate)
    let e=0
    for(let j=0;j<n;j++)e+=data[i+j]**2
    return Math.sqrt(e/n)
  }
  const rows=hits.map(({t,surface})=>({t,surface,level:rms(t,.035)}))
  let binary=''
  const arr=new Uint8Array(pcm.buffer)
  for(let i=0;i<arr.length;i+=8192)binary+=String.fromCharCode(...arr.subarray(i,i+8192))
  return {rows,peak,seen,wav:btoa(binary)}
}"""


def record(p,dest,shots):
    result=p.evaluate(RENDER,{'shots':shots,'head':True})
    body=p.evaluate(RENDER,{'shots':shots,'head':False})
    assert result['seen']==body['seen']
    # Web Audio can add sources in a different order, even between two renders
    # of the same input. Allow one PCM16 rounding step on <0.1% of samples.
    a,b=(array('h',base64.b64decode(r['wav'])) for r in (result,body))
    assert len(a)==len(b)==5*48000
    diff=[abs(x-y) for x,y in zip(a,b) if x!=y]
    result['maxDelta']=max(diff,default=0)
    result['unequalSamples']=len(diff)
    print('Head/body PCM16 delta',result['maxDelta'],'at',len(diff),'of',len(a),'samples',flush=True)
    assert result['maxDelta']<=1 and len(diff)<len(a)/1000
    with wave.open(str(dest.with_suffix('.wav')),'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(48000)
        f.writeframes(base64.b64decode(result.pop('wav')))
    dest.with_suffix('.json').write_text(json.dumps(result,indent=2),'utf8')
    rows=result['rows']
    print('With gunfire' if shots else 'Impacts',len(rows),'peak',round(result['peak'],4),
          'fast SMG',[round(r['level'],3) for r in rows[1:7]])
    return result


def verify(source,channel):
    folder=ROOT/'output'/'headshots'/(source.stem+'-'+channel)
    folder.mkdir(exist_ok=True,parents=True)
    with fresh(channel,source=source,seed=382) as p:
        p.click('#btn-settings')
        p.click('[data-tabbtn=audio]')
        p.wait_for_function('Object.values(__rangeGame.audio.samples||{}).flat().length===68 && !!__rangeGame.audio.footfalls')
        for shots in [False,True]:
            res=record(p,folder/('fire' if shots else 'impacts'),shots)
            rows=res['rows']
            assert .05<res['peak']<.99
            expected=[]
            for n in (1,6,10,3,8):
                if n>1:
                    expected+=['hitShield']*(n//2-1)+['break']
                expected+=['hitFlesh']*(n-n//2)
            assert len(rows)==28 and res['seen']==expected==[row['surface'] for row in rows]
            assert all(r['level']>.001 for r in rows),rows


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--source',type=Path,default=STANDALONE)
    args=cli.parse_args()
    verify(args.source,args.channel)
