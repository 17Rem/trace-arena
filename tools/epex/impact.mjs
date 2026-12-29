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
  g.audio.hit(head,res.hadShield,res.broke)
}

export function pelletImpact(batch,head,res){
  batch.hit=true
  batch.head ||= head
  batch.hadShield ||= res.hadShield
  batch.broke ||= res.broke
  batch.killed ||= res.killed
}

// Decode the embedded mono PCM only once per bank. Web Audio resamples at the output rate.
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
