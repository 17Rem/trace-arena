// The same per-shot impulses (degrees) drive the gun and the armoury.
// "straight" counts shots before lateral recoil, not bullet dispersion.
const rad=Math.PI/180
export const recoilScale=.4
export const profiles={
  kx4:{rise:.54, straight:6, sway:.16, frequency:.33, relief:.28},
  rk9:{rise:1,   straight:3, sway:.42, frequency:.46, relief:.13},
  tr9:{rise:1,   straight:4, sway:.26, frequency:.39, relief:.20},
  vx9:{rise:1,   straight:3, sway:.56, frequency:.58, relief:.16}
}

function lateral(p,n){
  const t=Math.max(0,n-p.straight)
  return Math.sin(t*p.frequency)*Math.min(1,t/9)*p.sway
}

export function impulse(w,n,steady=0,scale=recoilScale){
  const p=profiles[w.id]
  const gain=scale*(1-p.relief*steady)
  const climb=w.pattern[(n-1)%w.pattern.length][1]
  return {pitch:climb*.51*p.rise*gain,yaw:(lateral(p,n)-lateral(p,n-1))*gain}
}

// Replay a trigger hold from t=0 up to (but excluding) the shot at t=1.
// Sample the same impulses and their tails as GunFeel, at ideal cadence.
// A horizontal sweep here is already steady when the first shot is fired.
export function firstSecond(w,tracking=false){
  const f={pitch:0,yaw:0}
  clearKick(f)
  if(tracking)f.pan=1
  const shots=Math.min(w.mag,Math.ceil(w.rpm/60)),interval=60/w.rpm
  const points=[[0,0]]
  let peak=0
  const sample=t=>{
    points.push([t,f.pitch/rad])
    peak=Math.max(peak,Math.abs(f.yaw/rad))
  }
  for(f.idx=1;f.idx<=shots;f.idx++){
    const t=(f.idx-1)*interval
    automaticKick(f,w,true,recoilScale)
    sample(t)
    const duration=Math.min(f.kickTime,1-t)
    advanceKick(f,duration,true)
    if(duration)sample(t+duration)
    sample(Math.min(1,t+interval))
  }
  return {pitch:f.pitch/rad,peak,shots,points}
}

// Signed angular input before aim assist. Only change the strength of
// future impulses. No smoothing of mouse input, view rotation or aim ray.
export function resetSweep(f){
  f.pan=f.panSeconds=f.panRadians=0
}

export function trackSweep(f,radians,dt){
  if(!(dt>0))return
  // A 125 Hz mouse can send one delta followed by two empty 360 Hz
  // frames. Sum the signed input before clipping velocity. This window
  // affects recoil only, never the player's camera deltas.
  f.panRadians+=radians
  f.panSeconds+=dt
  if(f.panSeconds<1/60-1e-8)return
  const speed=Math.max(-1,Math.min(1,f.panRadians/(8*rad*f.panSeconds)))
  f.pan+=(speed-f.pan)*-Math.expm1(-Math.min(.05,f.panSeconds)/.075)
  f.panSeconds=f.panRadians=0
}

function steadiness(pan){
  const t=Math.max(0,Math.min(1,(Math.abs(pan)-.53)/.38))
  return t*t*(3-2*t)
}

export function clearKick(f){
  resetSweep(f)
  f.kickTime=f.kickPitch=f.kickYaw=0
}

// Spread the follow-up impulse across most of the shot interval. The
// hand-off is exact even when a frame spans the next shot. Releasing the
// trigger discards any unseen part so the sight cannot creep upwards.
export function advanceKick(f,dt,held){
  if(!f.kickTime)return
  if(!held){
    f.kickTime=f.kickPitch=f.kickYaw=0
    return
  }
  const part=Math.min(1,dt/f.kickTime)
  f.pitch+=f.kickPitch*part
  f.yaw+=f.kickYaw*part
  f.kickPitch*=1-part
  f.kickYaw*=1-part
  f.kickTime=Math.max(0,f.kickTime-dt)
}

export function automaticKick(f,w,ads,scale,random){
  advanceKick(f,f.kickTime,f.idx>1)
  const shot=impulse(w,f.idx,ads?steadiness(f.pan):0,scale)
  if(!ads){
    shot.pitch+=random(-.05,.05)*.51*scale
    shot.yaw+=random(-.04,.04)
  }
  const tail=f.idx===1?0:(ads?.8:.65)
  f.pitch+=shot.pitch*rad*(1-tail)
  f.yaw+=shot.yaw*rad*(1-tail)
  f.kickPitch=shot.pitch*rad*tail
  f.kickYaw=shot.yaw*rad*tail
  f.kickTime=tail*60/w.rpm
  return shot
}
