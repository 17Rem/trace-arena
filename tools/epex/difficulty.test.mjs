import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {skills,skillIndex} from './bot-skill.mjs'
import {track,squeeze,sightLine} from './duelist.mjs'
import {resetPlan,selectEnemy,reportShot,reportStep} from './tactics.mjs'
import {botStep as playStride,footfall} from './footsteps.mjs'
import {targetHit} from './target-shape.mjs'

const height=c=>1.62-.46*c
const rifle={id:'kx4',kind:'步枪',auto:true,rpm:900,dmgBody:15}
const actor=(x,z)=>({index:0,pos:new Vector3(x,0,z),hp:100,shield:100,crouch:0,
  yaw:0,pitch:0,alive:true,speed:0,model:{rotation:{}},fdMag:300,fdReloadT:0,
  muzzle:{getWorldPosition:v=>v},botFireFX(){}})
function setup(k=2){
  const b=actor(0,0),ahead=actor(0,-17),other=actor(4,-5)
  resetPlan(b,0)
  const g={mpLocalSim:true,mpMode:'ffa',botTier:k,player:ahead,bots:[b,other],roundTime:0,
    localBotSees:(eye,t)=>!t.hidden,segWorld:()=>false}
  const scan=(dt=.25)=>{g.roundTime+=dt;return selectEnemy(g,b,height)}
  return {b,ahead,other,g,scan}
}
test('four skill levels keep recognition, correction and tracking in order',()=>{
  assert.deepEqual(skills.map(s=>s.name),['普通','精通','困难','地狱'])
  for(let i=1;i<skills.length;i++){
    assert.equal(skillIndex(skills[i].id),i)
    for(const key of ['react','delay','noise','settle'])assert.ok(skills[i][key]<skills[i-1][key])
  }
})
test('rear fire is only an approximate report of where a shot was fired',()=>{
  const {g,b,ahead,other,scan}=setup(3)
  b._plan.hitUntil=3
  ahead.pos.z=3;other.alive=false
  reportShot(g,ahead)
  ahead.pos.z=24
  assert.equal(scan(),null)
  assert.ok(b._plan.noise && Math.abs(b._plan.noise.z-3)<2)
  const point={...b._plan.noise}
  ahead.pos.z=13
  scan(.09)
  assert.deepEqual(b._plan.noise,point)
  b.yaw=Math.PI
  assert.equal(scan(),ahead)
})
test('an enemy crossing the lane cannot steal a live burst or force a spin',()=>{
  const {g,b,ahead,other,scan}=setup()
  other.pos.set(6,0,-5)
  assert.equal(scan(),ahead)
  for(let n=0;n<17;n++){
    other.pos.set(Math.sin(n)*3,0,-9)
    reportShot(g,other)
    assert.equal(scan(.18),ahead)
  }
  other.pos.set(0,0,-2.5);b.burstLeft=4
  assert.equal(scan(),ahead)
  b.burstLeft=0
  assert.equal(scan(),other)
  other.hidden=true
  assert.equal(scan(),null)
  assert.equal(scan(),ahead)
  ahead.spawnProtect=2
  assert.equal(scan(),null)
})
test('a rear footstep prompts a delayed glance, never a blind shot or live tracking',()=>{
  const {g,b,ahead,other,scan}=setup(1)
  other.alive=false;ahead.pos.z=9
  ahead.crouch=1;reportStep(g,ahead,true)
  assert.equal(scan(),null);assert.equal(b._plan.noise,null)
  ahead.crouch=0;reportStep(g,ahead,false)
  assert.equal(scan(),null);assert.equal(b._plan.noise,null)
  reportStep(g,ahead,true)
  assert.equal(scan(),null)
  const q=b._plan
  assert.ok(q.noise.ready>g.roundTime && Math.abs(q.noise.z-9)<1)
  const start=q.noise.z
  ahead.pos.z=18;scan(.15)
  assert.equal(q.noise.z,start)
})
test('step samples alternate per actor and do not play in the air, sliding, or at zero volume',()=>{
  const starts=[],hits=[]
  const key={},ctx={currentTime:4,
    createGain:()=>({gain:{},connect(){}}),
    createBufferSource:()=>({playbackRate:{},connect(){},start:(...args)=>starts.push(args)})}
  const kit={enabled:true,footfalls:{},ctx,stepVolume:1,nextFoot:new WeakMap()}
  footfall(kit,true);footfall(kit,true);kit.stepVolume=0;footfall(kit,true)
  assert.deepEqual(starts,[[4,0,.24],[4,.24,.24]])
  const g={mpLocalSim:true,audio:{enemyStep:(...v)=>hits.push(v)}}
  const b={alive:true,_plan:{stepped:true},pos:key,speed:7,crouch:0}
  b.vy=3;playStride(g,b,.01)
  b.vy=0;b.slideT=.3;playStride(g,b,.01)
  b.slideT=0;b._plan.stepped=false;playStride(g,b,.01)
  b._plan.stepped=true;playStride(g,b,.01)
  assert.equal(hits.length,1);assert.equal(hits[0][0],key)
})
test('front opponent is fired on despite repeated reports from the rear',()=>{
  for(const k of skills.keys()){
    const {g,b,ahead,other}=setup(k)
    other.pos.set(0,0,3)
    const dt=1/60
    let rounds=0
    const ctx={time:0,game:g,canSee:()=>true,fireEnemy:(bot,eye,dir,d,w,silent,target)=>{
      assert.equal(target,ahead);rounds++
    }}
    for(let i=0;i<90;i++){
      ctx.time=g.roundTime=(i+1)*dt
      if(i%5===0)reportShot(g,other)
      const target=selectEnemy(g,b,height)
      const seen=track(b,dt,ctx,k,target,rifle,{x:1,z:0},height,.15)
      squeeze(b,dt,ctx,seen,17,rifle,height)
    }
    assert.ok(rounds>=7)
  }
})
test('turns accelerate and brake, search ignores frame-to-frame dodges',()=>{
  for(const hz of [30,60,144])for(const [k,s] of skills.entries()){
    const {g,b}=setup(k)
    const ctx={time:0,game:g,canSee:()=>true},dt=1/hz
    let travel=0,rate=0
    b._plan.path=[{x:0,z:16}]
    for(let i=0;i<hz*3;i++){
      ctx.time+=dt
      const before=b.yaw
      track(b,dt,ctx,k,null,rifle,{x:i%2?-1:1,z:0},height,.15)
      const v=Math.atan2(Math.sin(b.yaw-before),Math.cos(b.yaw-before))/dt
      assert.ok(Math.abs(v-rate)<s.accel*dt+.001)
      assert.ok(Math.abs(v)<s.search+.001)
      travel+=Math.abs(v)*dt;rate=v
    }
    assert.ok(travel>=3 && travel<3.55,'travel '+travel)
  }
})
function run(k){
  const {g,b,ahead}=setup(k)
  let shots=0,hits=0,first=0,error=0
  const ctx={time:0,game:g,canSee:()=>true,fireEnemy(b,p,d){
    shots++
    if(!first)first=ctx.time
    if(targetHit(p,d.clone().multiplyScalar(80).add(p),ahead))hits++
  }}
  const dt=1/120
  for(let i=0;i<120*15;i++){
    const t=ctx.time=(i+1)*dt
    ahead.pos.x=(2.5-Math.abs((t*5)%10-5))*.88
    const seen=track(b,dt,ctx,k,ahead,rifle,{x:0,z:0},height,.15)
    if(t>1){
      const dir=sightLine(b,new Vector3())
      error+=Math.abs(dir.x/dir.z*ahead.pos.z-ahead.pos.x)
    }
    squeeze(b,dt,ctx,seen,17,rifle,height)
  }
  return {hits,shots,first,error:error/(14*120)}
}
test('same strafing target on all four levels, with real sight rays and hit volumes',()=>{
  const save=Math.random
  let seed=49
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  try{
    const rows=skills.map((s,k)=>{
      const samples=Array.from({length:24},()=>run(k))
      const avg=key=>samples.reduce((n,v)=>n+v[key],0)/samples.length
      return {difficulty:s.name,first:Math.round(avg('first')*1000),missCm:+(avg('error')*100).toFixed(2),
        hit:+(100*avg('hits')/avg('shots')).toFixed(1),shots:Math.round(avg('shots'))}
    })
    console.log('tracking',JSON.stringify(rows))
    for(let i=1;i<rows.length;i++){
      assert.ok(rows[i].first<rows[i-1].first)
      assert.ok(rows[i].missCm<rows[i-1].missCm)
      assert.ok(rows[i].hit>rows[i-1].hit)
    }
  }finally{Math.random=save}
})
