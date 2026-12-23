"""Exercise in-game audition, mute, persistence and the actual browser audio graph."""
from lab import ROOT, fresh, ready, snapshot
import base64, json, wave, argparse

RENDER_AUDIO = """async withShots => {
  const kit=__rangeGame.audio,rate=kit.ctx.sampleRate
  const ctx=new OfflineAudioContext(1,Math.ceil(4.8*rate),rate)
  // Live fire wakes a suspended AudioContext. With an offline clock that
  // call can render the entire interval before the source is connected.
  // Only advance once every node at this timestamp has been scheduled.
  const advance=ctx.resume.bind(ctx)
  ctx.resume=()=>Promise.resolve()
  const comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-18;comp.ratio.value=6
  const master=ctx.createGain()
  master.gain.value=kit.master.gain.value
  master.connect(comp);comp.connect(ctx.destination)
  const dummy=Object.assign(Object.create(Object.getPrototypeOf(kit)),kit,
    {ctx,master})
  const events=[[.16,'body'],[.89,'head'],[1.54,'head'],[1.625,'head'],[1.71,'head'],[1.795,'head'],
             [2.57,'shield'],[3.28,'break'],[3.95,'kill']]
  const periods=events.map(([time,kind])=>ctx.suspend(time).then(()=>{
    if(kind==='break')dummy.shieldBreak(true)
    if(withShots || kind==='kill')dummy.shot(time>1.5&&time<2.0?'vx9':'p9')
    if(kind==='kill')dummy.kill('p9')
    dummy.hit(kind!=='body',kind==='shield'||kind==='break',kind==='break')
    if(Math.abs(ctx.currentTime-time)>128/rate+1e-6)throw Error('Offline audio advanced during scheduling')
    return advance()
  }))
  const buf=await ctx.startRendering()
  await Promise.all(periods)
  const data=buf.getChannelData(0)
  const results=events.map(([time,kind])=>{
    let peak=0,rms=0,count=0
    for(let i=Math.floor(time*rate);i<(time+.081)*rate;i++){
      const amp=data[i]
      rms+=amp*amp
      peak=Math.max(peak,Math.abs(amp))
      count++
    }
    return {time,kind,peak,rms:Math.sqrt(rms/count)}
  })
  const pcm=new Int16Array(data.length)
  let peak=0
  for(let i=0;i<data.length;i++){
    peak=Math.max(peak,Math.abs(data[i]))
    pcm[i]=Math.round(Math.min(1,Math.max(-1,data[i]))*32767)
  }
  const bytes=new Uint8Array(pcm.buffer)
  let binary=''
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {rate,peak,results,base64:btoa(binary),gain:master.gain.value}
}"""

def record(p,out,shots):
    sound=p.evaluate(RENDER_AUDIO,shots)
    data=base64.b64decode(sound.pop('base64'))
    with wave.open(str(out/('实战试听.wav' if shots else '命中试听.wav')),'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sound['rate'])
        w.writeframes(data)
    (out/('mix.json' if shots else 'audio.json')).write_text(json.dumps(sound,indent=2),'utf8')
    assert len(sound['results'])==9 and .05<sound['peak']<1 and all(.0005<row['rms']<.8 for row in sound['results']),sound
    print('Audio',len(sound['results']),'events, peak',round(sound['peak'],4),'RMS',[round(r['rms'],4) for r in sound['results']])

def verify(p,out):
    p.click('#btn-settings')
    p.click('[data-tabbtn=audio]')
    p.wait_for_function('Object.values(__rangeGame.audio.samples||{}).flat().length===68')
    p.wait_for_timeout(160)
    snapshot(p,out,'audio')
    assert not p.locator('#o-bellvol,#n-bellvol,[data-listen=head],[data-listen=burst]').count()
    assert p.locator('#impact-preview button').all_text_contents()==['打甲','打肉','破甲']
    assert p.evaluate("""()=>{
      const s=__rangeGame.audio
      return !s.samples.head && !s._bell && !('bellVolume' in s) && !!s.footfalls
    }""")
    record(p,out,False)
    record(p,out,True)
    p.evaluate("""()=>{
      const s=__rangeGame.audio,pick=s._pick.bind(s)
      window.listened=[]
      s._pick=name=>{listened.push(name);return pick(name)}
    }""")
    for kind in ('shield','body','break'):
        p.click('[data-listen='+kind+']')
    assert p.evaluate("listened.filter(k=>['hitShield','hitFlesh','break','head'].includes(k))")==['hitShield','hitFlesh','break']
    levels={'shot':78,'enemy':65,'step':113}
    for name,value in levels.items():
        for amount in (0,value):
            box=p.locator('#n-'+name+'vol')
            box.fill(str(amount));box.press('Enter')
            expected=amount/100
            values=p.evaluate("""key=>{const g=__rangeGame
              return [g.audio[key==='shot'?'localVolume':key+'Volume'],g.settings.audio[key+'Vol'],
                +document.getElementById('o-'+key+'vol').value]}""",name)
            assert all(abs(v-expected)<1e-6 for v in values),(name,amount,values)
    # Simulate an upgrade with the former slider set to maximum.
    p.evaluate("""()=>{
      const key='epex.offline.settings.v2',s=JSON.parse(localStorage.getItem(key))
      s.audio.bellVol=1.5
      localStorage.setItem(key,JSON.stringify(s))
    }""")
    p.reload()
    ready(p)
    assert p.evaluate("!('bellVol' in __rangeGame.settings.audio) && !('bellVolume' in __rangeGame.audio)")
    read='[__rangeGame.audio.localVolume,__rangeGame.audio.enemyVolume,__rangeGame.audio.stepVolume]'
    assert p.evaluate(read)==[.78,.65,1.13]
    p.click('#btn-settings')
    p.click('[data-tabbtn=audio]')
    p.set_viewport_size(dict(width=568,height=320))
    p.wait_for_timeout(230)
    p.locator('#impact-preview').scroll_into_view_if_needed()
    snapshot(p,out,'audio-sm')
    assert p.evaluate('''()=>{const s=__rangeGame.audio
      s.setVolume(0);const v=s.master.gain.value;s.setVolume(.42);return v===0&&s.master.gain.value>0}''')
    p.evaluate("__rangeGame._applyResetUI('audio')")
    assert p.evaluate(read)==[1,1,1]
    print('Self, opponent, steps, mute, audition, storage and audio reset OK')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    parser.add_argument('--public',action='store_true')
    args=parser.parse_args()
    dest=ROOT/'output/epex-v10'/(('public-' if args.public else '')+'audio-'+args.channel)
    dest.mkdir(exist_ok=True,parents=True)
    if args.public:
        import verify_targets
        verify_targets.out=dest
        with verify_targets.session(args.channel,public=True) as p:verify(p,dest)
    else:
        with fresh(channel=args.channel,seed=209) as p:verify(p,dest)
