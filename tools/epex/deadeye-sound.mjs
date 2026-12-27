// Original, non-musical weapon foley. Render the short impulses once on
// entering a match. Each trigger then costs one source, even for a full
// rifle burst. The random stream is private to the sound (not bots or hits).
const rate=32000,tau=Math.PI*2
const voices={
  kx4:{length:.182,level:.83,seed:8124},
  p9:{length:.398,level:1,seed:2481},
  rk9:{length:.356,level:.99,seed:5085},
  sr50:{length:.568,level:1.04,seed:6073},
  burst:{length:.156,level:.73,seed:1425}
}

export function impulse(name,take=0){
  const spec=voices[name]
  let state=spec.seed+take*7717
  const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2147483648)-1
  const pcm=new Float32Array(Math.ceil(rate*spec.length))
  // An impulse into a damped resonator. A broad band is a pressure blast,
  // narrow ones give the latch and the body of each weapon their own colour.
  function band(start,hz,q,amp,decay,rise=.00065){
    hz*=1+noise()*.045
    const w=tau*hz/rate,alpha=Math.sin(w)/(2*q),k=alpha/(1+alpha)
    const a=2*Math.cos(w)/(1+alpha),b=(1-alpha)/(1+alpha)
    const drop=Math.exp(-1/(rate*decay)),attack=1/(rise*rate)
    let x1=0,x2=0,y1=0,y2=0,env=amp/Math.sqrt(k),on=0
    for(let i=Math.round(rate*start),end=Math.min(pcm.length,i+rate*decay*6);i<end;i++){
      const x=noise(),y=k*(x-x2)+a*y1-b*y2
      pcm[i]+=env*y*on
      on=Math.min(1,on+attack)
      x2=x1;x1=x;y2=y1;y1=y;env*=drop
    }
  }
  function snap(start,from,to,amp,decay,glide){
    let phase=noise()*.7,hz=from
    const drop=Math.exp(-1/(rate*decay)),slope=Math.exp(-1/(rate*glide))
    for(let i=Math.round(rate*start),end=Math.min(pcm.length,i+rate*decay*6),on=0;i<end;i++){
      phase+=tau*hz/rate
      pcm[i]+=Math.sin(phase)*amp*on
      hz=to+(hz-to)*slope
      amp*=drop;on=Math.min(1,on+.075)
    }
  }
  function click(t,hz,amp){
    band(t,5200,.78,.63*amp,.003)
    band(t+.001,hz,3.7,amp,.005)
    snap(t+.001,hz*1.68,hz*1.24,.24*amp,.006,.002)
  }
  if(name==='kx4'){
    // Pulse carbine. A short electrical attack, dry gas snap and bolt return.
    // The last click clears before the next 111 ms trigger interval.
    click(0,2580,.30)
    snap(.0006,2170,520,.34,.010,.009)
    band(.0006,3160,.63,.55,.009)
    band(.001,995,1.23,.72,.014)
    band(.003,377,1.05,.47,.018)
    snap(.001,335,103,.88,.021,.006)
    band(.007,147,.88,.31,.021)
    band(.014,1800,.7,.18,.018)
    click(.048,1450,.13)
    band(.055,540,1.7,.1,.014)
  }else if(name==='p9'){
    // Heavy cylinder. Wide muzzle report with a much lower, longer body.
    click(0,1970,.52)
    band(.0005,3900,.76,.88,.012)
    band(.001,1200,.82,.74,.022)
    band(.004,400,1.1,.95,.031)
    snap(.001,233,66,1.31,.049,.009)
    band(.006,107,.98,.76,.045)
    band(.015,600,.78,.34,.049)
    click(.082,2360,.17);click(.104,850,.12)
    band(.058,270,1.28,.19,.065)
  }else if(name==='rk9'){
    // Long rifle. Hard forward crack, woody receiver and two distinct
    // metal contacts timed to the opening and closing of the lever.
    click(0,3190,.40)
    band(.0004,4760,.8,.73,.010)
    band(.0009,1910,1.15,.89,.018)
    band(.002,670,1.58,.93,.022)
    band(.004,232,1.3,.66,.033)
    snap(.002,295,92,.89,.033,.005)
    band(.017,1090,.75,.41,.040)
    band(.054,440,.84,.26,.045)
    click(.084,1750,.26)
    band(.087,760,2,.22,.012)
    band(.127,2110,.53,.09,.013,.006)
    click(.182,2220,.25);click(.195,920,.16)
  }else if(name==='sr50'){
    // Energy rifle, scoped. A shearing edge followed by a slow, dark wake.
    band(0,5200,.85,.83,.014)
    band(.0008,1605,1.38,.99,.024)
    snap(0,3740,807,.59,.025,.016)
    snap(.001,2010,265,.45,.038,.024)
    band(.004,430,.94,.89,.051)
    snap(.003,263,52,1.29,.082,.013)
    band(.006,90,1,.70,.079)
    band(.023,2480,1.4,.26,.053)
    band(.042,791,.72,.31,.082)
    band(.074,224,.88,.38,.091)
    click(.24,2170,.14)
  }else{
    // Lower energy hip fire keeps the electric edge, without stacking the
    // full-power tail ten times per second.
    band(0,4670,.75,.44,.011)
    snap(.0003,3350,631,.37,.012,.008)
    snap(.001,312,118,.75,.019,.008)
    band(.002,1640,1,.76,.011)
    band(.003,435,.76,.62,.017)
    band(.005,170,1.6,.31,.026)
    click(.039,1840,.105)
  }
  // A few diffuse first reflections, with no long slap or tonal ringing.
  const direct=pcm.slice()
  for(const [ms,strength] of [[6.2,.115],[13.9,-.092],[26.8,.08],[41.4,.042],[65,-.027]]){
    const offset=Math.round((ms+noise()*.8)*rate/1000)
    let y=0
    for(let i=offset;i<pcm.length;i++){
      y+=.42*(direct[i-offset]-y)
      pcm[i]+=strength*y
    }
  }
  let dc=0
  for(let i=0;i<pcm.length;i++){
    dc+=.008*(pcm[i]-dc)
    pcm[i]=Math.tanh((pcm[i]-dc)*1.33)*spec.level*Math.min(1,(pcm.length-i-1)/300)
  }
  return pcm
}

export function primeGuns(kit){
  if(!kit.ctx||kit.duelBank)return
  const bank=kit.duelBank=Object.create(null)
  for(const name of Object.keys(voices)){
    bank[name]={next:0,buffers:[0,1,2].map(take=>{
      const raw=impulse(name,take),buf=kit.ctx.createBuffer(1,raw.length,rate)
      buf.copyToChannel(raw,0)
      return buf
    })}
  }
}

// Keep the game's normal master compressor, listener, per-source limiter
// and local/enemy faders. The waveforms already contain their envelopes.
export function duelShot(kit,id,gain,shot=null,pos=null,spatial=null,near=1){
  if(!kit.duelMode||!Object.hasOwn(voices,id))return false
  if(kit.ctx.state==='suspended')kit.ctx.resume()
  primeGuns(kit)
  const name=id==='sr50'&&shot?.scoped===false?'burst':id
  const entry=kit.duelBank[name]
  const index=entry.next
  entry.next=(index+1)%entry.buffers.length
  const buf=entry.buffers[index]
  const rate=[1,.977,1.018][index]*(shot?.fan?1.105:1)
  const body=name==='kx4' ? .68 : name==='burst' ? .55 : name==='sr50' ? .405 : name==='p9' ? .51 : .59
  const amount=body*gain*(pos ? .77+.14*near : 1)*(shot?.fan ? .80 : 1)
  kit._sample(buf,{gain:amount,rate,dur:buf.duration,shaped:true,
    lowpass:pos?3300+6500*near:0,pos,spatial})
  return true
}
