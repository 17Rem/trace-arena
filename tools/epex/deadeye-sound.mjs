import {decode24} from './impact.mjs'
import {deadeye} from './deadeye.mjs'

// One PCM bank, rendered before packaging. No fetching, async decoding or
// synthesis on the first trigger. Durations in ms match foley/mix_duel.py.
const voices={
  kx4:  {ms:174, gain:.63},
  p9:   {ms:540, gain:.57},
  rk9:  {ms:358, gain:.73},
  sr50: {ms:920, gain:.475},
  burst:{ms:150, gain:.48},
  fan:  {ms:226, gain:.46}
}
const takes=3
export const duelFrames=Object.values(voices).reduce((n,v)=>n+24*v.ms*takes,0)

export function decodeGuns(ctx,pcm){
  const samples=decode24(ctx,pcm).getChannelData(0)
  if(samples.length!==duelFrames)throw Error('Invalid Deadeye sample bank')
  const bank=Object.create(null)
  let offset=0
  for(const [name,{ms}] of Object.entries(voices)){
    const size=ms*24
    const buffers=Array.from({length:takes},()=>{
      const buf=ctx.createBuffer(1,size,24000)
      buf.copyToChannel(samples.subarray(offset,offset+size),0)
      offset+=size
      return buf
    })
    bank[name]={buffers,local:0,remote:0}
  }
  return bank
}

export function primeGuns(kit){
  if(kit.ctx&&!kit.duelBank)kit.duelBank=decodeGuns(kit.ctx,__TRACE_DUEL_PCM__)
}

export function fireVoice(id,shot){
  if(id==='sr50'&&shot?.scoped===false)return 'burst'
  if(id==='p9'&&shot?.fan)return 'fan'
  return Object.hasOwn(deadeye,id)?id:null
}

// Local and remote triggers rotate independently. A team fight must not
// change the cadence of the shooter's variants or consume the bot RNG.
function play(kit,name,gain,index,when=0,group=null,pos=null,spatial=null,near=1){
  const buf=kit.duelBank[name].buffers[index%takes]
  const rate=[1,1.007,.988,1.014,.996][index%5]
  kit._sample(buf,{gain:voices[name].gain*gain*(pos ? .77+.14*near : 1),
    rate,dur:buf.duration,shaped:true,when,group,pos,spatial,lowpass:pos?3300+6500*near:0})
  return when+buf.duration/rate
}

export function duelShot(kit,id,gain,shot=null,pos=null,spatial=null,near=1){
  if(!kit.duelMode)return false
  const name=fireVoice(id,shot)
  if(!name)return false
  if(kit.ctx.state==='suspended')kit.ctx.resume()
  primeGuns(kit)
  const entry=kit.duelBank[name]
  play(kit,name,gain,pos?entry.remote++:entry.local++,0,null,pos,spatial,near)
  return true
}

// Audition the real samples through the player's fader. No live weapon,
// magazine, match mode, or round-robin counter is changed by a preview.
const demos={
  kx4:[['kx4',0,6,60/deadeye.kx4.rpm]],
  p9:[['p9',0],['fan',.68,6,.12]],
  rk9:[['rk9',0],['rk9',.65]],
  sr50:[['burst',0,4,.1],['sr50',.65]]
}
export function previewGun(kit,id,selfGain){
  if(!Object.hasOwn(demos,id)||!kit.enabled||!(kit.localVolume>0))return 0
  kit.init()
  if(!kit.ctx||!(kit.master.gain.value>0))return 0
  primeGuns(kit)
  let end=0,seq=0
  for(const [name,t,count=1,gap=0] of demos[id]){
    for(let i=0;i<count;i++){
      end=play(kit,name,selfGain*kit.localVolume,seq++,t+i*gap,'duel-demo')
    }
  }
  return end
}
