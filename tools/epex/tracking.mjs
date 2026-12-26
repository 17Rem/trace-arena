// The same target moving on the screen can be the result of strafing,
// target motion or both. Use its bearing from the moving eye, independent
// of the player's view angle. Short sign changes never count as a turn.
const minSpeed=.8, leadIn=.10, confirm=.065, grace=.18, hold=.10
export const codes={on:0,behind:1,ahead:2,above:3,below:4,left:5,right:6}
export const phrases=['准星在目标上','落在后面','超过目标','高于头顶','低于脚下','偏左','偏右']
export const measures=()=>({above:0,below:0,left:0,right:0,steady:0,steadyOn:0,
  kept:0,losses:0,caught:0,recover:0})
export function beginMotion(){
  return {run:0,stable:0,elapsed:0,turn:null,on:false,still:0}
}
function add(a,b,key,v=1){
  a[key]+=v
  b[key]+=v
}
// A completed recovery starts on the first frame of 100 ms of sustained
// contact. A fight cut short never silently turns into a quick recovery.
export function motion(all,s,dt,speed,diff,inside,y){
  const m=s.motion
  const side=Math.abs(speed)>=minSpeed?Math.sign(speed):0
  if(side===0){
    m.still+=dt
    if(m.still>.09)m.stable=0
    m.run=0
    m.elapsed=0
  }else{
    if(side!==m.run){
      m.run=side
      m.elapsed=0
      m.eligible=m.on && m.stable && m.stable!==side
      m.distance=0
      m.started=s.time
      m.off=0
      m.stayed=0
    }
    m.still=0
    m.elapsed+=dt
    m.distance+=dt*Math.abs(speed)
    if(!inside){m.off+=Math.min(dt,Math.max(0,grace-(s.time-m.started)));m.stayed=0}
    else m.stayed+=dt
    if(m.stable===-side && m.elapsed>=confirm-1e-7&&m.distance>=.095){
      m.turn=m.eligible?{start:m.started,side,off:m.off,stayed:m.stayed,lost:false}:null
      m.stable=side
    }else if(!m.stable && m.elapsed>=leadIn-1e-7&&m.distance>=.22)m.stable=side
  }
  let turnAt=-1
  if(m.turn){
    const t=m.turn
    if(!t.marked){
      turnAt=t.start
      t.marked=true
    }else if(!inside){t.off+=Math.min(dt,Math.max(0,grace-(s.time-t.start)));t.stayed=0}
    else t.stayed+=dt
    const elapsed=s.time+dt-t.start
    if(!t.lost&&t.off>=.035-1e-7){
      t.lost=true
      add(all,s,'losses')
    }
    if(t.lost && t.stayed>=hold-1e-7){
      add(all,s,'caught')
      add(all,s,'recover',Math.max(0,elapsed-t.stayed))
      m.turn=null
    }else if(!t.lost && elapsed>=grace-1e-7){
      add(all,s,'kept')
      m.turn=null
    }
  }
  m.on=inside
  const lateral=side && Math.abs(speed)>=4 && m.elapsed>=confirm-1e-7
  if(lateral&&m.elapsed>.22){
    const stable=Math.min(dt,m.elapsed-.22)
    add(all,s,'steady',stable)
    if(inside)add(all,s,'steadyOn',stable)
  }
  let key='on'
  if(!inside){
    key=y>1?'above':y<0?'below':lateral&&diff?diff*side>0?'behind':'ahead':diff>0?'left':'right'
    add(all,s,key,dt)
  }
  return {side:lateral?side:0,flag:codes[key],turnAt}
}

export function recovery(s){
  return s.caught?Math.round(1000*s.recover/s.caught):null
}
export function focus(s){
  const miss=s.time-s.held, lateral=s.ahead+s.behind
  if(s.time<.2)return ['还没有跟枪片段','开镜或开火时，跟住看得见的对手。连续 0.2 秒就能回看。']
  if(s.time<1)return ['交火样本不足 1 秒','先多跟几次横移，再看哪边最容易跟丢。']
  if(s.losses>=2&&s.losses>s.kept&&s.caught<s.losses){
    return ['换向后 '+s.losses+' 次跟丢，'+s.caught+' 次跟回','看对手开始往哪边走，再反向追。追到身体中央就减速。']
  }
  if(s.losses>=2 && s.caught>=2 && recovery(s)>=250 && s.recover>=miss*.35)
    return ['换向后平均 '+recovery(s)+' 毫秒跟回','盯住对手改变方向的瞬间。先停下原来的横移，跟着新方向走，回到身上就减速。']
  if(miss<.15||s.percent>=95)
    return ['这局跟得很稳','试着在自己左右走动时，也把准星留在对手身上。']
  const fmt=n=>n.toFixed(2)+' 秒'
  if(Math.max(s.above,s.below)>=.3 && s.above+s.below>=miss*.42){
    return s.above>s.below?['准星高过头顶 '+fmt(s.above),'先瞄胸口，连射时观察上抬幅度，再用小幅下拉抵消。']:
      ['准星低过脚下 '+fmt(s.below),'目标蹲下时只跟着降低一点，回到胸口就停止下拉。']
  }
  if(lateral>=.3 && Math.max(s.behind,s.ahead)>=lateral*.6){
    return s.behind>s.ahead?['准星落在后方共 '+fmt(s.behind),'先稍快一点追到身上，再跟对手同速移动。别等准星停住了再追。']:
      ['准星超过目标共 '+fmt(s.ahead),'追到身体边缘就减速，跟着对手走。等他真的换向再往回拉。']
  }
  if(s.steady>=1 && s.steadyOn/s.steady<.8)
    return ['持续横移时有 '+fmt(s.steady-s.steadyOn)+' 没跟住','练一段匀速横移，尽量让准星和对手一起走，减少来回补拉。']
  if(s.left+s.right>=.3 && Math.max(s.left,s.right)>=(s.left+s.right)*.65)
    return [s.left>s.right?'偏左 '+fmt(s.left):'偏右 '+fmt(s.right),'看回放中的准星轨迹。下一轮先找准身体中央，再开始跟。']
  return ['脱靶共 '+fmt(Math.max(0,miss)),'回看最长的一次脱靶，看看是没追上，还是追过头。下一轮先练同速横移。']
}

// Half-open 50 ms samples. The final bin may be shorter. Store the
// representative position along with the exact fraction of contact.
export const stride=9
export const bin=.05
export const capacity=160
export function longestGap(part){
  let at=0,end=0,dt=0,from=0,time=0
  if(!part?.frames)return {at,end,dt}
  if(part.gap)return part.gap
  for(let i=0;i<part.frames.length;i++){
    const f=part.frames[i]
    if(f[5]!==0){
      if(!time)from=i
      time+=Math.min(bin,part.duration-i*bin)
      if(time>dt+1e-7){dt=time;at=from;end=i}
    }else time=0
  }
  return {at,end,dt}
}
