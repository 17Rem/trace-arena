import test from 'node:test'
import assert from 'node:assert/strict'
import {requestMovement} from './raw.mjs'
import {MatchTrace,summary,advice} from './coach.mjs'
import {activate,STIM,resetStim,tickStim,validAbility,kitPool,botPool,botStim} from './stim.mjs'

async function simulate(behavior,raw=true,allowed=()=>true){
  const calls=[],status=[],failures=[]
  const fake={requestPointerLock(...args){calls.push(args);return behavior(args)}}
  requestMovement(fake,raw,s=>status.push(s),allowed,e=>failures.push(e.name))
  await new Promise(resolve=>setImmediate(resolve))
  return {calls,status,failures}
}

const raw=[{unadjustedMovement:true}]
test('raw mouse is requested once, without an additional adjusted stream',async()=>{
  const result=await simulate(()=>Promise.resolve())
  assert.deepEqual(result,{calls:[raw],status:['pending','accepted'],failures:[]})
  assert.deepEqual((await simulate(()=>Promise.resolve(),false)).calls,[[]])
  assert.deepEqual((await simulate(()=>undefined)).status,['unknown'])
})
test('sync/async unsupported raw requests fall back once to standard input',async()=>{
  for(const behavior of [
    args=>{if(args.length)throw new TypeError('no option');return undefined},
    args=>args.length?Promise.reject({name:'NotSupportedError'}):Promise.resolve()
  ]){
    const {calls,status,failures}=await simulate(behavior)
    assert.deepEqual(calls,[raw,[]])
    assert.equal(status.at(-1),'fallback')
    assert.equal(failures.length,0)
  }
})
test('denial, cancelled transitions and menus never initiate fallback',async()=>{
  for(const name of ['NotAllowedError','SecurityError']){
    const {calls,status,failures}=await simulate(()=>Promise.reject({name}))
    assert.deepEqual(calls,[raw]);assert.equal(status.at(-1),'failed')
    assert.deepEqual(failures,[name])
  }
  let open=true
  assert.deepEqual((await simulate(()=>{open=false;return Promise.reject({name:'NotSupportedError'})},true,()=>open)).calls,[raw])
  assert.deepEqual((await simulate(()=>Promise.resolve(),true,()=>false)).calls,[])
})


const rad=Math.PI/180
test('separate fights use elapsed seconds and reset the current streak without losing the match total',()=>{
  for(const fps of [30,60,144,240]){
    const r=new MatchTrace()
    for(let part=0;part<3;part++){
      for(let i=0;i<fps*2;i++){
        const correct=part!==1
        r.sample(1/fps,part,'bot','vx9',rad*10*i/fps,rad*10/fps,(correct?.5:3)*rad,correct,1)
      }
    }
    const all=r.report()
    assert.equal(all.parts.length,3)
    assert.equal(all.time,6);assert.equal(all.held,4);assert.equal(all.streak,2)
    assert.ok(Math.abs(all.percent-200/3)<.01)
    assert.ok(Math.abs(all.error-4/3)<.01)
    for(const part of all.parts){
      assert.equal(part.duration,2)
      assert.equal(part.mouse.length,40)
      assert.ok(part.mouse.every(x=>x===10))
      assert.ok(part.target.slice(1).every(x=>x===10))
    }
    assert.equal(all.reverse,0)
    assert.equal(summary(r.all).streak,2)
  }
})
test('a long match retains only the latest 12 charts and 8 seconds per chart, with full totals',()=>{
  const r=new MatchTrace()
  for(let n=0;n<60;n++){
    for(let i=0;i<60*70;i++){
      const a=Math.atan2(Math.sin(i*.01),Math.cos(i*.01))
      r.sample(1/60,0,'BOT','vx9',a,.01,0,true,0)
    }
    r.cut()
  }
  const report=r.report()
  assert.equal(report.time,60*70)
  assert.equal(report.streak,70)
  assert.equal(report.parts.length,12)
  assert.equal(report.parts[0].n,49)
  for(const p of report.parts){
    assert.equal(p.mouse.length,160);assert.equal(p.duration,8)
    assert.ok(p.target.every(x=>Math.abs(x-.6/rad)<.01))
  }
  assert.equal(report.percent,100)
  assert.equal(report.reverse,0)
})
test('backwards corrections counted once per movement, never across an occlusion or a change of weapon',()=>{
  const r=new MatchTrace()
  for(const gun of ['p9','ar77']){
    for(let i=0;i<60;i++)r.sample(1/60,1,'test',gun,i*.15*rad,i<19 || i>39?-.1*rad:.1*rad,0,true,0)
  }
  r.cut()
  assert.equal(r.report().reverse,4)
  assert.equal(r.report().parts.length,2)
  assert.equal(r.report().streak,1)
  // A correction which stays on target is not a tracking error.
  assert.ok(advice(r.report()).includes('跟得很稳'))
  for(let i=0;i<6;i++)r.sample(1/60,1,'test','ar77',i*rad,0,0,true,0)
  r.cut()
  assert.equal(r.report().parts.length,2)
  assert.equal(r.report().time,2.1)
})
test('stim payment uses armor first, including fractional damage and 20/21 boundary',()=>{
  for(const [shield,hp,a,b] of [[100,100,80,100],[20,1,0,1],[8,50,0,38],[0,21,0,1],[8.5,12.5,0,1]]){
    const p={shield,hp,alive:true}
    assert.equal(activate(p),true)
    assert.deepEqual([p.shield,p.hp,p.stimLeft,p.stimCd],[a,b,3,16])
    assert.equal(activate(p),false)
    assert.deepEqual([p.shield,p.hp],[a,b])
  }
  for(const [shield,hp] of [[0,20],[10,10],[12,8.99],[19,1],[20,0]]){
    const p={shield,hp,alive:true}
    assert.equal(activate(p),false)
    assert.deepEqual(p,{shield,hp,alive:true})
  }
})
test('movement integrates exactly three seconds at +15% and never stacks, death or reset ends the bonus',()=>{
  for(const hz of [30,60,144,240]){
    const p={hp:100,shield:100,alive:true}
    activate(p)
    let distance=0
    for(let i=0;i<4*hz;i++){
      tickStim(p,1/hz)
      distance+=p.stimFactor/hz
    }
    assert.ok(Math.abs(distance-4.45)<1e-6)
    assert.equal(p.stimLeft,0)
    assert.ok(Math.abs(p.stimCd-12)<1e-6)
    assert.equal(activate(p),false)
    tickStim(p,12)
    assert.equal(activate(p),true)
    p.alive=false;tickStim(p,1/hz)
    assert.equal(p.stimLeft,0)
    assert.equal(p.stimFactor,1)
    resetStim(p)
    assert.equal(p.stimCd,0)
  }
  assert.equal(STIM.multiplier,1.15)
})
test('dome is TDM-only, bot tactics pay the same stim cost without a free second activation',()=>{
  for(const pool of [kitPool,botPool]){
    assert.equal(pool('ffa').includes('dome'),false)
    assert.ok(pool('tdm').includes('dome'))
    for(const mode of ['ffa','tdm'])assert.ok(pool(mode).includes('stim'))
  }
  assert.equal(validAbility('ffa','dome'),'stim')
  assert.equal(validAbility('tdm','dome'),'dome')
  const b={hp:100,shield:7,alive:true,speed:4,_plan:{intent:'strafe'}}
  assert.ok(botStim(b,9))
  assert.deepEqual([b.hp,b.shield],[87,0])
  assert.ok(!botStim(b,9))
})
