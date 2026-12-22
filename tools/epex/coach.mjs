// The observer only reads game state. All angles in the sampler are radians,
// all public measurements degrees/seconds. No score feeds back to the player.
import {crossesSmoke} from './instant.mjs'
import {CAP_HEIGHT, topCenter, headY, targetHit} from './target-shape.mjs'

const deg=Math.PI/180
const bin=.05,capacity=160,historySize=12
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v))
const mean=()=>({time:0,held:0,streak:0,longest:0,reverse:0,error:0,ahead:0,behind:0})
const clean=n=>Math.round(n*10000)/10000
export function summary(m){
  return {time:clean(m.time),held:clean(m.held),percent:m.time?clean(100*m.held/m.time):0,
    streak:clean(m.longest),error:m.time?clean(m.error/m.time):0,reverse:m.reverse,
    ahead:clean(m.ahead),behind:clean(m.behind)}
}
function add(m,dt,hit,offset,diff,heading,reverse){
  m.time+=dt;m.error+=offset*dt
  if(hit){
    m.held+=dt;m.streak+=dt
    m.longest=Math.max(m.longest,m.streak)
  }else{
    m.streak=0
    if(diff*heading>0)m.behind+=dt
    if(diff*heading<0)m.ahead+=dt
  }
  if(reverse)m.reverse++
}

// A short circular buffer per engagement. Discontinuous targets never share
// a slope, a streak or a velocity bin. Discarded graphs still count in totals.
export class MatchTrace {
  constructor(){
    this.all=mean()
    this.parts=[]
    this.current=null
    this.sequence=0
    this.mouse=new Float32Array(capacity)
    this.target=new Float32Array(capacity)
  }
  cut(){
    const s=this.current
    if(!s)return
    if(s.time>=.20-1e-7){
      this.parts.push(this.part())
      if(this.parts.length>historySize)this.parts.shift()
    }
    this.all.streak=0
    this.current=null
  }
  sample(dt,id,label,gun,azimuth,dx,offset,inside,diff){
    if(!(dt>0))return
    if(!this.current || this.current.id!==id || this.current.gun!==gun){
      this.cut()
      this.current={...mean(),id,label,gun,n:++this.sequence,heading:0,opposite:0,reverseNow:false,
        prev:azimuth,index:0,filled:0}
      this.mouse.fill(0);this.target.fill(0)
    }
    const s=this.current
    const change=wrap(azimuth-s.prev)
    const speed=change/dt/deg,hand=dx/dt/deg
    s.prev=azimuth
    const side=Math.abs(speed)>5?Math.sign(speed):0
    let reversed=false
    if(!side || s.heading!==side){
      s.opposite=0;s.reverseNow=false
    }else if(hand*side<0){
      s.opposite+=Math.abs(hand)*dt
      if(!s.reverseNow && s.opposite>.36){
        reversed=true;s.reverseNow=true
      }
    }else if(hand*side>0){
      s.opposite=Math.max(0,s.opposite-2*Math.abs(hand)*dt)
      if(!s.opposite)s.reverseNow=false
    }
    s.heading=side
    add(this.all,dt,inside,offset/deg,diff,side,reversed)
    add(s,dt,inside,offset/deg,diff,side,reversed)
    let remain=dt
    while(remain>1e-9){
      const i=s.index%capacity,step=Math.min(remain,bin-s.filled)
      if(s.filled===0){this.mouse[i]=0;this.target[i]=0}
      this.mouse[i]+=hand*step/bin
      this.target[i]+=speed*step/bin
      s.filled+=step;remain-=step
      if(s.filled>=bin-1e-9){s.index++;s.filled=0}
    }
  }
  part(){
    const s=this.current
    const end=s.index+(s.filled>1e-8?1:0)
    const first=Math.max(0,end-capacity)
    const tail=arr=>Array.from({length:end-first},(_,i)=>{
      const k=first+i
      return Math.round(100*arr[k%capacity]*(k===s.index?bin/s.filled:1))/100
    })
    return {n:s.n,label:s.label,gun:s.gun,...summary(s),mouse:tail(this.mouse),target:tail(this.target),
      duration:clean(s.time-first*bin)}
  }
  report(){
    const parts=this.parts.slice()
    if(this.current?.time>=.2-1e-7)parts.push(this.part())
    return {...summary(this.all),parts:parts.slice(-historySize)}
  }
}
export function advice(s){
  if(s.time<.2)return '还没有连续的跟枪记录。对准能看见的敌人，开镜或按住开火，试着跟随他的移动。'
  if(s.time<1)return '这段交火很短。先把准星稳在敌人身上，再跟着他的横移调整速度。'
  if(s.reverse>=2 && s.reverse/s.time>.45)return '反向修正较多。跟住目标的速度，方向没变时尽量少往回拉。'
  if(s.percent>=82)return '准星大部分时间都在目标上。继续保持匀速，注意敌人换向前的减速。'
  if(s.ahead+s.behind<.2)return '把准星放在胸口附近，观察开火后是否连续向上偏离。'
  return s.behind>s.ahead?'脱靶时多半落在敌人后面。换向后尽早跟上，避免停住再追。':
    '脱靶时多半超过了敌人。接近折返点时先减速，等目标换向再跟过去。'
}

// Measure the angle to the continuous centreline or to the head. A held
// sample still requires the exact same surface as a shot in the game.
export function observer(g){
  const eye=g.camera.position,dir=eye.clone(),probe=eye.clone(),end=eye.clone()
  const record=new MatchTrace()
  let shots=0
  function step(dt,turn){
    const p=g.player,gun=g.settings.weapon
    const fired=g.stats.shots>shots
    shots=g.stats.shots
    if(!p.alive || g.mpKillcamPlay || g.menuOpen || g.traceModal || g.reloading || g.switchCd>0 ||
      g._queuedWeaponSwitch || g._emptyHeld || g.grapple.active || g._quickMelee || g.abilityHeld ||
      p.climbState!=='none'|| gun==='kn' || (!g.aiming&&!g.firing&&!g._crHeld&&!fired) ||
      (!fired&&!g._crHeld&&g.ammo[gun]?.mag<=0) ||
      (!g.testMode&&!g.pointerLocked&&!g.touchActive&&!g.pad.active) ||
      !document.getElementById('mp-scoreboard').classList.contains('hidden'))return record.cut()
    g.camera.getWorldDirection(dir)
    end.copy(eye).addScaledVector(dir,256)
    const pointing=Math.atan2(dir.x,-dir.z)
    let best=null,cost=Infinity,offset=0,inside=false,azimuth=0
    for(const b of g.bots){
      if(!b.alive || !b.mpLocalBot || b.spawnProtect>0 || (g.mpMode==='tdm' && g.mpLocalBotTeam(b)===0))continue
      const x=b.pos.x-eye.x,z=b.pos.z-eye.z,base=b.pos.y-eye.y,flat=x*x+z*z
      const previous=record.current?.id===b.index
      const angle=Math.min(previous?12:8,g.camera.fov*.35)*deg
      const dotXZ=dir.x*x+dir.z*z
      if(dotXZ+dir.y*(base+1.23)<=0)continue
      // Maximise (dotXZ + dir.y*y) / sqrt(flat+y*y) along the axis.
      const top=topCenter(b.crouch),head=headY(b.crouch)
      const ideal=dotXZ>0?dir.y*flat/dotXZ-base:(dir.y>0?top:CAP_HEIGHT)
      let aimHeight=Math.max(CAP_HEIGHT,Math.min(top,ideal))
      const stem=base+aimHeight,ball=base+head
      const bodyCos=(dotXZ+dir.y*stem)/Math.sqrt(flat+stem*stem||1e-12)
      const headCos=(dotXZ+dir.y*ball)/Math.sqrt(flat+ball*ball||1e-12)
      if(headCos>bodyCos)aimHeight=head
      const nearestCos=Math.max(headCos,bodyCos)
      const hit=targetHit(eye,end,b),on=!!hit,entry=on?hit.t*256:Infinity
      if(!on && nearestCos<Math.cos(angle))continue
      const closest=Math.acos(Math.max(-1,Math.min(1,nearestCos)))
      // First visible enemy actually intersected by the ray wins. Otherwise
      // use the nearest angular offset with a small bias to maintain contact.
      const rank=on?entry*.00001:1+closest-(previous?.55*deg:0)
      if(rank>=cost)continue
      probe.copy(b.pos);probe.y+=aimHeight
      if(!on && (g.segWorld(eye,probe,null,true)||g.abilityWorld?.domeHit(eye,probe))){
        probe.y=b.pos.y+head
        if(g.segWorld(eye,probe,null,true)||g.abilityWorld?.domeHit(eye,probe))continue
      }
      if(on){
        probe.copy(eye).addScaledVector(dir,Math.max(0,entry))
        if(g.segWorld(eye,probe,null,true)||g.abilityWorld?.domeHit(eye,probe))continue
      }
      if(crossesSmoke(eye,probe,g.abilityWorld?.smokes) && !(b._barVisible && b.plateT>0))continue
      cost=rank;best=b;offset=closest;inside=on;azimuth=Math.atan2(x,-z)
    }
    if(!best)return record.cut()
    record.sample(dt,best.index,best.label,gun,azimuth,turn,offset,inside,wrap(azimuth-pointing))
  }
  return {step,record}
}
