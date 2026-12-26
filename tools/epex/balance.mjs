// Each weapon has one set of movement and range rules for the player,
// bots, weapon data and build-time weapon definitions. Metres are measured
// along the actual ray to its first intersection, separately for each pellet.
export const handling = {
  vx9:  {ads:.80, range:{full:15, end:35, floor:.75}},
  tr9:  {ads:.80, rpm:720, sway:.26, range:{full:20, end:40, floor:.80}},
  kx4:  {ads:.60},
  rk9:  {ads:.60, body:20, sway:.42},
  p9:   {ads:1},
  sg12: {ads:.80, cycle:true, range:{full:7, end:18, floor:.25}},
  sr50: {ads:.35, cycle:true},
  cr7:  {ads:.50}
}

const unit=x=>Math.max(0,Math.min(1,x))

// Only a streak against the same, still living target earns extra damage.
// Use simulation seconds, so player fire and individual bots share one rule.
export const rain={setup:4,gap:.18,end:20}
const streaks=new WeakMap()
export function clearStreak(owner){
  streaks.delete(owner)
}
export function streakHits(owner,now){
  const s=streaks.get(owner)
  if(!s)return 0
  if(!s.target.alive || now<s.time || now-s.time>rain.gap+1e-9){
    clearStreak(owner)
    return 0
  }
  return s.hits
}
export function rainHit(owner,target,now,metres){
  if(!target?.alive || metres>=rain.end){
    clearStreak(owner)
    return false
  }
  const hits=streakHits(owner,now)
  const s=streaks.get(owner)
  if(!s || s.target!==target){
    streaks.set(owner,{target,time:now,hits:1})
    return false
  }
  s.time=now
  s.hits=Math.min(rain.setup+1,hits+1)
  return hits>=rain.setup
}

export function rangedDamage(id,damage,metres,boosted=false){
  const band=handling[id]?.range
  if(!band)return damage
  // Ignore sub-centimetre jitter at rounding boundaries (e.g. a level
  // headshot and one fired from 2 cm above the same target).
  const distance=Math.round(metres*100)/100
  const t=unit((distance-band.full)/(band.end-band.full))
  // Add up to 2 body or 3 head damage. Fade just the bonus from 15 to 20 m.
  const bonus=id==='vx9'&&boosted ? unit((rain.end-distance)/(rain.end-band.full))/6 : 0
  return Math.round(damage*(1-(1-band.floor)*t+bonus)*10)/10
}

// A decimal hit must not leave an invisible sliver of health or armour
// (e.g. 100 - 8 × 11.1 - 11.2). Keep the precision of non-weapon damage.
export function damageRemainder(value,amount){
  return Math.round((value-amount)*1e6)/1e6
}

// Slots own their magazines. A bolt or pump locks both copies of that model
// until its next real shot. A missed shot starts the same cycle as a hit.
export function startCycle(feel,w,now){
  if(!handling[w.id]?.cycle)return
  const period=60000/w.rpm
  feel.cycles[w.id]={until:now+period,period}
  feel.nextDue=now+period
}

export function cycleLeft(feel,id,now){
  const cycle=feel?.cycles?.[id]
  return cycle?unit((cycle.until-now)/cycle.period):0
}

// The two halves of a shotgun swap overlap the remaining pump interval.
// Never append a second cooldown after the new gun has come up.
export function pumpSwapSeconds(feel,from,to,now){
  if(from!=='sg12' || to!==from)return 0
  return Math.max(.50,((feel.cycles.sg12?.until??0)-now)/1000)
}

// Use the model's displayed ADS progress. At 0% and 100% the result matches
// the hip and sight cones. Leaving ADS cannot preserve scoped accuracy.
export function precisionCone(w,extra,aiming,scope,{speed=0,onGround=true,crouch=0,crouchHeld=false}={}){
  const u=aiming?unit(scope):0
  const blend=u*u*(3-2*u)
  const stance=onGround?(crouch>.5?.85:1):(crouchHeld?.92:1)
  const hip=Math.min(w.spreadMax,w.spreadHip+extra)*(speed>.4?1.25:1)*(onGround?1:1.9)
  const sight=(w.spreadAds+extra*.4)*(speed>.4?1.06:1)*(onGround?1:1.15)
  return (hip*(1-blend)+sight*blend)*stance
}

// Four opposing pairs around the sight line. No random reroll
// on each trigger or when viewed through the bot or replay cameras.
const pattern=[
  [.105,.25],[-.105,-.25],[.47,-.06],[-.47,.06],
  [.87,.48],[-.87,-.48],[.87,-.48],[-.87,.48]
]
export function pelletRay(forward,right,up,degrees,index){
  const [x,y]=pattern[index]
  const radius=Math.tan(degrees*Math.PI/180)
  return forward.clone().addScaledVector(right,x*radius).addScaledVector(up,y*radius).normalize()
}
