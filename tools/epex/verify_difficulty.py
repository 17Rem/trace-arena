"""Sample actual combat views and player movement inputs in a ten-bot offline match."""
import argparse,json
from pathlib import Path
from lab import fresh,ROOT,STANDALONE,snapshot

TIERS=['normal','skilled','hard','hell']
LABELS=['普通','精通','困难','地狱']

SAMPLE="""({seconds,hz})=>{
  const g=__rangeGame, dt=1/hz, states=new Map(), diffs=[], changes=[]
  g.settings.sound=false
  const result={tier:g.botTier,shots:0,through:0,back:0,snipes:0,illegal:0,frames:0,steps:0,
    wall:0,slide:0,slideJump:0,landSlide:0,tap:0,duck:0,highTurn:0,secondMax:0,flips:0,path:0,
    replayed:0,desync:0}
  // Follow every life starting after the test is installed. Cache a second
  // Player, then feed it only the actual keys, look direction and equipment
  // supplied to the original. Never copy its position again during that life.
  const proto=g.player.constructor.prototype,update=proto.update,shadows=new WeakMap(),lift=g.applyUpdraft
  const initial=new Set(g.bots.map(b=>b._plan?.body).filter(Boolean))
  // A lift can already be active on a spawn point. Capture the original
  // position before it offsets the feet from the ground on the first tick.
  if(lift)g.applyUpdraft=function(body,input,dt){
    if(!initial.has(body) && body!==g.player){
      let twin=shadows.get(body)
      if(!twin){
        twin=new g.player.constructor(g.world)
        twin.pos.copy(body.pos);twin.crouch=body.crouch
        shadows.set(body,twin)
      }
      twin.yaw=body.yaw;twin.pitch=body.pitch;twin.stimFactor=body.stimFactor
      lift.call(this,twin,input,dt)
    }
    return lift.apply(this,arguments)
  }
  proto.update=function(dt,input,opts){
    const bot=g.bots.find(b=>b._plan?.body===this)
    if(!bot || initial.has(this))return update.apply(this,arguments)
    if(![-1,0,1].includes(input.fwd)||![-1,0,1].includes(input.side)||
       input.sprint && input.fwd!==1 || input.fwdPress>1)result.illegal++
    const twin=shadows.get(this)
    update.call(twin,dt,{...input},{...opts})
    const value=update.apply(this,arguments)
    result.replayed++
    if(twin.pos.distanceTo(this.pos)>1e-6 || twin.vel.distanceTo(this.vel)>1e-6 ||
       twin.vy!==this.vy || twin.onGround!==this.onGround || twin.crouch!==this.crouch ||
       !!twin._lastKickWall!==!!this._lastKickWall){
      if(!result.desync)result.mismatch=[g.roundTime,...[this,twin].map(b=>[b.pos.toArray(),b.vel.toArray(),b.vy,b.crouch,b.onGround,b.stimFactor])]
      result.desync++
    }
    return value
  }
  const fire=g.onEnemyShot
  g.onEnemyShot=function(b,p,v,d,w,silent,target){
    if(!silent){
      result.shots++
      if(!g.localBotSees(p,target))result.through++
      const q=b._plan, body=q.body
      if(body && (body.climbState!=='none'||body.sprinting||body.slideT>0))result.illegal++
      if((target.pos.x-b.pos.x)*v.x+(target.pos.z-b.pos.z)*v.z<0)result.back++
      if(w==='sr50'||w==='cr7'){
        result.snipes++
        if(b.scope<.999 || !b.aiming || (body && !body.onGround))result.illegal++
      }
    }
    return fire.apply(this,arguments)
  }
  let now=performance.now()
  try{
    for(let frame=0;frame<seconds*hz && g.state==='playing';frame++){
      g._time+=dt;g.updatePlaying(dt,now+=dt*1000);result.frames++
      for(const b of g.bots){
        const q=b._plan,m=q.body
        if(!b.alive){states.delete(b);continue}
        if(!states.has(b)||states.get(b).q!==q){
          states.set(b,{q,yaw:b.yaw,start:frame,turns:[],sum:0,x:b.pos.x,z:b.pos.z})
          continue
        }
        const r=states.get(b), diff=b.yaw-r.yaw
        const delta=Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff)))*180/Math.PI
        if(!Number.isFinite(delta+b.pos.x+b.pos.y+b.pos.z))throw Error('invalid pose')
        diffs.push(delta*hz)
        r.sum+=delta;r.turns.push(delta)
        if(r.turns.length>hz)r.sum-=r.turns.shift()
        result.secondMax=Math.max(result.secondMax,r.sum)
        if(delta*hz>360)result.highTurn++
        result.path+=Math.hypot(b.pos.x-r.x,b.pos.z-r.z)
        r.yaw=b.yaw;r.x=b.pos.x;r.z=b.pos.z
        if(b._mpTarget && r.target!==b._mpTarget){
          if(r.target && r.target.alive){
            changes.push((frame-r.changed)/hz)
            if(frame-r.changed<.25*hz)result.flips++
          }
          r.target=b._mpTarget;r.changed=frame
        }
        const slide=b.slideT>0
        if(slide && !r.slide)result.slide++
        if(b.action==='crouch' && !r.duck)result.duck++
        r.duck=b.action==='crouch'
        if(m){
          if(m.constructor!==g.player.constructor || m.pos!==b.pos || !q.input)throw Error('unshared player physics')
          result.steps++
          if(q.input.jump)r.jumpUntil=frame+.095*hz+1
          if(m._lastKickWall && m._lastKickWall!==r.wall){
            result.wall++
            if(!(frame<=r.jumpUntil) || m.onGround || !m._wallInView() || m._inputTowardWall(q.input))result.illegal++
          }
          if(q.input.fwdPress){result.tap++;if(r.ground || q.input.fwdHeld)result.illegal++}
          if(r.ground && !m.onGround && r.slide && q.input.jump)result.slideJump++
          if(r.ground===false && m.onGround && slide)result.landSlide++
          r.ground=m.onGround;r.wall=m._lastKickWall
        }
        r.slide=slide
      }
    }
  }finally{g.onEnemyShot=fire;proto.update=update;if(lift)g.applyUpdraft=lift}
  diffs.sort((a,b)=>a-b)
  result.peak=diffs.at(-1)
  result.p95=diffs[Math.floor(diffs.length*.95)]
  result.changes=changes.length
  for(const k of ['peak','p95','secondMax','path'])result[k]=+result[k].toFixed(2)
  return result
}"""

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--source',type=Path,default=STANDALONE)
    ap.add_argument('--channel',default='msedge')
    ap.add_argument('--before',action='store_true')
    ap.add_argument('--map',default='arena')
    ap.add_argument('--mode',default='ffa')
    ap.add_argument('--tier',choices=TIERS)
    ap.add_argument('--seconds',type=int,default=36)
    ap.add_argument('--hz',type=int,default=60)
    ap.add_argument('--seed',type=int,default=4251)
    args=ap.parse_args()
    folder=ROOT/'output/difficulty'/('old' if args.before else args.source.stem+'-'+args.channel)
    folder.mkdir(parents=True,exist_ok=True)
    data={}
    for tier in ([args.tier] if args.tier else ['hard'] if args.before else TIERS):
        with fresh(args.channel,args.source,seed=args.seed) as p:
            p.click('#menu-watch')
            labels=p.locator('#sg-diff .chip').all_text_contents()
            if not args.before:assert labels==LABELS,labels
            for key,opt in [('mode',args.mode),('map',args.map),('diff',tier)]:
                p.click(f'#sg-{key} [data-v="{opt}"]')
            p.fill('#sg-kill','60')
            if tier=='hard':snapshot(p,folder,'choice')
            p.click('#sg-start')
            p.wait_for_function('__rangeGame.watching && __rangeGame.roundTime>.4')
            assert p.evaluate('__rangeGame.bots.length')==10
            stats=p.evaluate(SAMPLE,dict(seconds=args.seconds,hz=args.hz))
            data[tier]=stats
            print(tier,stats,flush=True)
            if not args.before:
                assert stats['tier']==TIERS.index(tier)
                assert stats['steps']>args.seconds*args.hz*3 and stats['shots']>args.seconds
                assert stats['peak']<340 and stats['secondMax']<320 and stats['highTurn']==0
                assert stats['illegal']==stats['through']==stats['back']==0
                assert stats['desync']==0
                if args.seconds>=36:assert stats['replayed']>0
                if tier=='normal':assert stats['wall']==stats['tap']==stats['slideJump']==0
    name=f'{args.mode}-{args.map}-{args.hz}-{args.tier or "all"}.json'
    (folder/name).write_text(json.dumps(data,indent=2),'utf8')

if __name__=='__main__':main()
