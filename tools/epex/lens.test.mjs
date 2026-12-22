import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {newSight,track,squeeze,sightLine,eyeOf} from './duelist.mjs'
import {attachView,blendPose,gunState,replayLife,recordFrame} from './lens.mjs'
import {outcome,shouldSettle} from './rules.mjs'

const height=c=>1.62-.46*c
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)

function encounter(gunId){
  const enemy={pos:new Vector3(0,0,-22),alive:true,crouch:0}
  const muzzle=new Vector3(.12,1.25,-.4)
  const bot={index:2,yaw:0,pitch:0,pos:new Vector3(),crouch:0,alive:true,fireWeapon:gunId,
    _plan:{run:false},vy:0,speed:1,slideT:0,fdReloadT:0,fdMag:5,shotT:0,gapT:0,
    _switchT:0,spawnProtect:.3,model:{rotation:{}},muzzle:{getWorldPosition:()=>muzzle},
    botFireFX(){},action:'strafe'}
  newSight(bot)
  const gun={id:gunId,auto:false,rpm:46,dmgBody:110}
  const shots=[]
  const ctx={time:0,game:{segWorld:()=>false},canSee:()=>true,
    fireEnemy(b,eye,dir){
      shots.push({t:ctx.time,scope:b.scope,ads:b.aiming,eye,dir})
      near(dir.distanceTo(sightLine(b,new Vector3())),0)
      near(eye.distanceTo(eyeOf(b,height)),0)
    }}
  const step=(frames=1,hz=120)=>{
    const dt=1/hz
    for(let i=0;i<frames;i++){
      ctx.time+=dt
      const seen=track(bot,dt,ctx,2,enemy,gun,{x:0,z:0},height,.14)
      squeeze(bot,dt,ctx,seen,22,gun,height)
    }
  }
  return {bot,enemy,ctx,step,shots}
}
for(const id of ['sr50','cr7']){
  test(id+' must finish ADS and settle before firing, even on hard',()=>{
    const {bot,step,shots}=encounter(id)
    step(38)
    assert.equal(shots.length,0)
    step(160)
    assert.ok(shots.length>0)
    for(const shot of shots){
      assert.equal(shot.scope,1)
      assert.ok(shot.ads && shot.t>.36)
    }
    assert.equal(bot.spawnProtect,0)
  })
  test(id+' cannot fire while running, sliding, airborne, reloading or occluded',()=>{
    const {bot,ctx,step,shots}=encounter(id)
    bot._plan.run=true;step(120);bot._plan.run=false
    bot.slideT=.3;step(120);bot.slideT=0
    bot.vy=1;step(120);bot.vy=0
    bot.fdReloadT=1;step(120);bot.fdReloadT=0
    ctx.game.segWorld=()=>true;step(120)
    assert.equal(shots.length,0)
  })
}
test('Target reversals and cover do not produce instantaneous tracking',()=>{
  const {bot,enemy,ctx,step,shots}=encounter('p9')
  step(20)
  const a=bot._aim.x
  enemy.pos.x+=3
  step()
  near(bot._aim.x,a)
  ctx.canSee=()=>false
  step(90)
  assert.equal(bot._aim.lock,null)
  assert.equal(bot._aim.history.length,0)
  assert.equal(shots.length,0)
  ctx.canSee=()=>true
  step(12)
  assert.equal(shots.length,0)
  step(120)
  assert.ok(shots.length>0)
})
test('Camera and shot match for every stance and yaw, with no additional shake',()=>{
  const cam=new PerspectiveCamera()
  for(const pitch of [-1,.01,.92])for(const yaw of [-3.11,-.86,0,1.73,3.11])for(const crouch of [0,.18,.74,1]){
    const e={pitch,yaw,crouch,x:5,y:3,z:-7}
    attachView(cam,e,height)
    near(cam.position.y,e.y+height(crouch))
    near(cam.getWorldDirection(new Vector3()).distanceTo(sightLine(e,new Vector3())),0)
  }
})
function pose(id,yaw=0,x=0){
  return {id,bot:id==='bot-0',alive:true,x,y:1,z:-4,vx:.5,vy:0,vz:1,speed:2,
    pitch:.18,yaw,crouch:.4,floor:1,weapon:'vx9',scope:.44,reload:0}
}
test('Visual interpolation crosses the short arc and never lerps a respawn',()=>{
  const a=pose('bot-0',Math.PI-.04),b=pose('bot-0',-Math.PI+.04,.2)
  b.scope=.86
  const m=blendPose(a,b,20,.5)
  near(m.yaw,Math.PI)
  near(m.x,.1)
  near(m.scope,.65)
  assert.equal(blendPose(a,{...b,alive:false},20,.5),a)
  assert.equal(blendPose(a,{...b,x:28},20,.5),a)
})
test('Replay captures a shot between frames, its actual target, then the fatal frame once',()=>{
  const frames=Array.from({length:161},(_,i)=>({t:i*16,entities:[pose('bot-0',i*.002),pose('me')]}))
  const p=pose('bot-0',.439),v=pose('me',0,-.11)
  const events=[{t:12,type:'ability',msg:{}},{t:1950,type:'shot',msg:{shooter:'bot-0',pose:p,victim:v}},
    {t:2560,type:'impact',msg:{}},{t:2562,type:'shot',msg:{shooter:'bot-0'}}]
  const clip=replayLife({frames,events},{killerId:'bot-0',victimId:'me',fatalT:2560,startRt:100,totalMs:3000})
  frames.push({t:2600,entities:[]})
  assert.ok(!clip.phase(200).playing)
  assert.equal(clip.read(360).warm.length,1)
  const exact=clip.read(360+1959-clip.from)
  assert.equal(exact.entities[0],p)
  assert.equal(exact.entities[1],v)
  assert.equal(exact.t,1950)
  assert.equal(exact.due.length,1)
  const end=clip.read(3050)
  assert.equal(end.t,2560)
  assert.equal(end.due.length,1)
  assert.equal(clip.read(3070).due.length,0)
})
test('First person carries through slide, jump, reload fraction, and scope',()=>{
  const e={...pose('bot-0'),sliding:true,air:true,reloading:true,reload:.5,ammo:12}
  const s=gunState(e,null,{reloadTime:2})
  assert.equal(s.viewADS,.44)
  assert.equal(s.viewReload,.75)
  assert.equal(s.rounds,12)
  assert.ok(s.sliding && s.airborne && !s.grounded)
  assert.equal(s.shake,0)
})
test('Spectating never inserts a human, score or personal result',()=>{
  const g={watching:true,mpMode:'ffa',mpLocalSim:true,state:'playing',goal:20,kills:35,bots:[]}
  recordFrame(g)
  assert.ok(!shouldSettle(g))
  const scores=Array.from({length:10},(_,i)=>({id:'bot-'+i,nickname:'BOT '+(i+1),team:i%2,kills:i===9?20:0,bot:true}))
  const match=outcome('ffa',scores,20,'me',true)
  assert.equal(match.winner,'bot-9')
  assert.equal(match.scores.length,10)
  assert.ok(!('rank' in match))
  const teams=outcome('tdm',scores,20,'me',true)
  assert.equal(teams.winnerTeam,1)
  assert.equal(teams.title,'红队获胜')
})
