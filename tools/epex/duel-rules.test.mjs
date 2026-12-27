import assert from 'node:assert/strict'
import test from 'node:test'
import {rewardKill} from './combat.mjs'
import {deadeye,duelDamage,trigger,matchWeapon,pulseKick,reloadWork,reloadDelay,loadedRounds,leverPhase} from './deadeye.mjs'
import {impulse} from './deadeye-sound.mjs'
import {gunState} from './lens.mjs'

test('Deadeye falloff stays linear to 50% through every primary and alternate trigger',()=>{
  for(const [id,zoom,fan,a,b] of [
    ['kx4',false,false,30,50],['p9',false,false,20,30],['p9',false,true,20,30],
    ['sr50',false,false,20,40],['sr50',true,false,50,70],
    ['rk9',false,false,20,40],['rk9',true,false,30,50]
  ])for(const level of [0,.5,1])for(const head of [false,true]){
    const shot=trigger(matchWeapon({id}),zoom,level,fan)
    const base=head?shot.dmgHead:shot.dmgBody
    for(const [distance,fraction] of [[0,1],[a,1],[(a+b)/2,.75],[b,.5],[1e4,.5]]){
      assert.equal(duelDamage(shot,distance,head),Math.round(10*base*fraction)/10)
    }
  }
})

test('Pulse carbine uses 9 Hz, no spread, 30 rounds and a six-hit vertical ramp',()=>{
  const w=matchWeapon({id:'kx4'})
  assert.deepEqual([w.rpm/60,w.mag,w.dmgBody,w.dmgHead,w.reloadTime,w.spreadHip,w.spreadMax],
    [9,30,19,38,1.5,0,0])
  for(let i=1;i<6;i++)assert(pulseKick(i+1)>pulseKick(i))
  assert.equal(pulseKick(6),pulseKick(30))
})

test('Only live Deadeye eliminations grant or refresh the same three seconds',()=>{
  const bot={hp:100,shield:100,maxShield:100,alive:true}
  const g={mpLocalSim:true,roundTime:25,player:{},duelMode:false}
  rewardKill(g,bot)
  assert.equal(bot.reloadBoostUntil,undefined)
  g.duelMode=true
  rewardKill(g,bot)
  assert.equal(bot.reloadBoostUntil,28)
  g.roundTime+=1.2
  rewardKill(g,bot)
  assert.equal(bot.reloadBoostUntil,29.2)
  assert.equal(reloadWork(bot,26.2,27.2),1.5)
  bot.alive=false;g.roundTime+=.35
  rewardKill(g,bot)
  assert.equal(bot.reloadBoostUntil,29.2)
})

test('No time drift on lever feed at 24–240 Hz, including a boost expiring mid-reload',()=>{
  const player={reloadBoostUntil:3}
  for(const [start,seconds] of [[0,3.5/1.5],[2,3],[3,3.5],[4,3.5]]){
    assert(Math.abs(reloadDelay(player,start,3.5)-seconds)<1e-6)
    for(const fps of [24,30,60,120,144,240]){
      let n=0,t=0
      for(let frame=1;n<12&&frame<=fps*4;frame++){
        t=frame/fps
        const work=reloadWork(player,start,start+t)
        const added=loadedRounds(work)
        assert(added===n||added===n+1)
        n=added
        const phase=leverPhase(work,n)
        assert(phase>=0&&phase<1)
      }
      assert.equal(n,12)
      assert(Math.abs(t-seconds)<1/fps+1e-9)
    }
  }
  for(const w of Object.values(deadeye)){
    assert(Math.abs(reloadDelay(player,0,w.reload)-w.reload/1.5)<1e-6)
    assert(Math.abs(reloadDelay(player,2.8,w.reload)-(w.reload-.1))<1e-6)
    assert.equal(reloadDelay(player,3,w.reload),w.reload)
  }
})

test('First-person replay keeps the lever per-round phase and magazine reload progress',()=>{
  const e={yaw:0,reloading:true,reload:1,loadedWork:.875,ammo:1}
  const lever=gunState(e,{},matchWeapon({id:'rk9'}))
  assert.equal(lever.viewReload,0)
  assert.equal(lever.viewShell,.37)
  assert.equal(lever.firstShell,false)
  const pulse=gunState(e,{},matchWeapon({id:'kx4'}))
  assert.equal(pulse.viewReload,.875/1.5)
  assert.equal(pulse.viewShell,undefined)
})

test('All new fire cues are deterministic, distinct, tapered and free of DC offsets',()=>{
  const all=new Set()
  for(const name of ['kx4','p9','rk9','sr50','burst'])for(let i=0;i<3;i++){
    const data=impulse(name,i)
    assert.deepEqual(data,impulse(name,i))
    assert.equal(Math.abs(data.at(-1)),0)
    let peak=0,sum=0
    for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v}
    assert(peak>.5&&peak<=1.05)
    assert(Math.abs(sum/data.length)<.008)
    all.add(data.slice(8,28).join())
  }
  assert.equal(all.size,15)
})
