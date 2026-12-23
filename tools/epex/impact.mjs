// A trigger counts once even when it sends eight pellets or stays on as
// a continuous beam. Damage, shield breaks and damage numbers stay per hit.
export function feedback(g,head,res,beam=null,melee=false){
  if(!melee){
    if(!beam?.connected)g.stats.hits++
    if(head&&!beam?.headConnected)g.stats.heads++
    if(beam){
      beam.connected=true
      if(head)beam.headConnected=true
    }
  }
  if(g.settings.hitmarker)g.hud.hit(head,res.killed)
  g.audio.hit(head,res.hadShield,res.broke,1,res.killed)
}

export function pelletImpact(batch,head,res){
  batch.hit=true
  batch.head ||= head
  batch.hadShield ||= res.hadShield
  batch.broke ||= res.broke
  batch.killed ||= res.killed
}

// Decode the short foley only once. Web Audio resamples at the output rate.
export function decode24(ctx,pcm){
  const raw=atob(pcm)
  const buffer=ctx.createBuffer(1,raw.length/2,24000)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const word=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8)
    data[i]=(word>=32768?word-65536:word)/32768
  }
  return buffer
}

export function primeBell(kit,pcm=__EPEX_CUP_PCM__){
  kit._bell={buffer:decode24(kit.ctx,pcm),last:-Infinity,count:0}
}

// cup.wav holds two separate contacts. Offsets are in source seconds.
const fullStrike=.126,softStrike=.064
const rates=[1,1.05,1.023,.992,1.031,1.016,1.009]

export function playBell(kit,broke=false,killed=false,scale=1,shield=false){
  if(!kit.enabled||!kit.ctx||!kit.master||!(scale>0)||!(kit.bellVolume>0))return
  if(!kit._bell)primeBell(kit)
  const ctx=kit.ctx,b=kit._bell,now=ctx.currentTime,gap=now-b.last
  // Same-frame catch-up can report multiple damage ticks at once. Even
  // the fastest automatic weapon has 59 ms between consecutive attacks.
  if(gap<.028)return
  const finish=broke||killed
  b.count=gap<.155?b.count+1:0
  const soft=!finish && b.count>0 && now-b.accent<.104
  if(!soft)b.accent=now
  b.last=now

  // Fade out the preceding resonance just before the next contact.
  if(b.voice && now<b.voice.until){
    b.voice.gain.setTargetAtTime(0,now,.0025)
    b.voice.src.stop(now+.014)
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  const start=now+(finish ? .018 : .007)
  const rate=finish ? 1.065 : rates[b.count%rates.length]
  const level=finish ? 1.61 : !b.count ? 1.53 : soft ? .697 : 1.12
  const hold=soft ? .012 : .021
  const decay=soft ? .009 : .010
  const length=soft ? softStrike : fullStrike
  src.buffer=b.buffer
  src.playbackRate.value=rate
  gain.gain.value=scale*kit.bellVolume*level
  if(finish)gain.gain.setTargetAtTime(0,start+.074,.019)
  else gain.gain.setTargetAtTime(0,start+hold,decay)
  src.connect(gain)
  gain.connect(kit.master)
  src.start(start,soft ? fullStrike : 0,length)
  b.voice={src,gain:gain.gain,until:start+length/rate}

  // Keep a little of the actual impact underneath the rim. Breaks and
  // kills already have a dedicated impact and need no additional layer.
  if(!finish){
    const sample=kit._pick(shield?'hitShield':'hitFlesh')
    if(sample)kit._play(sample,{gain:scale*.59,rate:1.09,dur:.09})
  }
}
