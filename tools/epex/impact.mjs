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

export function playBell(kit,broke=false,killed=false,scale=1){
  if(!kit.enabled||!kit.ctx||!kit.master||!(scale>0)||!(kit.bellVolume>0))return
  if(!kit._bell)primeBell(kit)
  const ctx=kit.ctx,b=kit._bell,now=ctx.currentTime,gap=now-b.last
  // Timer catch-up can report several ticks inside a single audio quantum.
  // One attack is enough there. The fastest rifle still has a note per hit.
  if(gap<.033)return
  b.count=gap<.16?b.count+1:0
  b.last=now
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  src.buffer=b.buffer
  src.playbackRate.value=[1,1.019,1.032,1.012][b.count%4]
  const start=now+((broke||killed) ? .012 : .006)
  gain.gain.value=scale*kit.bellVolume*(b.count?1.15:1.46)*(broke||killed?1.10:1)
  // In automatic fire let successive hits form the rhythm. Keep the
  // initial double clink but soften the second tap of follow-up hits.
  if(b.count)gain.gain.setTargetAtTime?.(0,start+.035,.022)
  src.connect(gain)
  gain.connect(kit.master)
  src.start(start)
}
