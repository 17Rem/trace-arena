"""Capture headshot chains through the game's Web Audio graph at real firing intervals."""
import argparse
import base64
import json
from pathlib import Path
import wave

from lab import STANDALONE, ROOT, fresh


RENDER="""async shots=>{
  const k=__rangeGame.audio
  const rate=48000,ctx=new OfflineAudioContext(1,rate*5,rate)
  const gate=ctx.resume.bind(ctx)
  ctx.resume=()=>Promise.resolve()
  const master=ctx.createGain(),comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-18;comp.ratio.value=6
  master.gain.value=k.master.gain.value
  master.connect(comp);comp.connect(ctx.destination)
  const kit=Object.assign(Object.create(Object.getPrototypeOf(k)),k,
    {ctx,master,_bell:{buffer:k._bell.buffer,last:-Infinity,count:0}})
  const hits=[],events=[]
  function fire(t,weapon,number,rpm,end=false){
    for(let i=0;i<number;i++){
      events.push({t:t+i*60/rpm,weapon,finish:end && i===number-1})
    }
  }
  fire(.16,'p9',1,168)
  fire(.86,'vx9',6,1020)
  fire(1.85,'kx4',10,900,true)
  fire(3.08,'rk9',3,620)
  fire(3.74,'tr9',8,950,true)
  const gates=events.map(({t,weapon,finish})=>ctx.suspend(t).then(()=>{
    if(shots)kit.shot(weapon,kit.localVolume)
    kit.hit(true,false,false,1,finish)
    if(shots && finish)kit.kill(weapon)
    if(Math.abs(ctx.currentTime-t)>128/rate+1e-6)throw Error('Scheduling failed')
    hits.push({t:kit._bell.last,count:kit._bell.count})
    return gate()
  }))
  const buf=await ctx.startRendering()
  await Promise.all(gates)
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
  const rows=hits.map(({t,count})=>({t,count,level:rms(t,.03),tail:rms(t+.040,.016)}))
  let binary=''
  const arr=new Uint8Array(pcm.buffer)
  for(let i=0;i<arr.length;i+=8192)binary+=String.fromCharCode(...arr.subarray(i,i+8192))
  return {rows,peak,wav:btoa(binary)}
}"""


def record(p,dest,shots):
    result=p.evaluate(RENDER,shots)
    with wave.open(str(dest.with_suffix('.wav')),'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(48000)
        f.writeframes(base64.b64decode(result.pop('wav')))
    dest.with_suffix('.json').write_text(json.dumps(result,indent=2),'utf8')
    rows=result['rows']
    print('With gunfire' if shots else 'Impacts',len(rows),'peak',round(result['peak'],4),
          'fast SMG',[(round(r['level'],3),round(r['tail'],3)) for r in rows[1:7]])
    return result


def verify(source,channel):
    folder=ROOT/'output'/'headshots'/(source.stem+'-'+channel)
    folder.mkdir(exist_ok=True,parents=True)
    with fresh(channel,source=source,seed=382) as p:
        p.click('#btn-settings')
        p.click('[data-tabbtn=audio]')
        p.wait_for_function('Object.values(__rangeGame.audio.samples||{}).flat().length===68 && !!__rangeGame.audio._bell')
        for shots in [False,True]:
            res=record(p,folder/('fire' if shots else 'impacts'),shots)
            rows=res['rows']
            assert .05<res['peak']<.99
            assert [r['count'] for r in rows]==[i for n in (1,6,10,3,8) for i in range(n)]
            assert all(r['level']>.004 for r in rows)
            if not shots:
                # Leave a valley in front of the next hit, even at 1020 RPM.
                chain=[a for a,b in zip(rows,rows[1:]) if b['t']-a['t']<.10]
                assert len(chain)==23 and all(r['tail']<.37*r['level'] for r in chain),rows
                assert rows[1]['level']>rows[2]['level'] and rows[3]['level']>rows[2]['level']


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--source',type=Path,default=STANDALONE)
    args=cli.parse_args()
    verify(args.source,args.channel)
