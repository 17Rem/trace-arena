import test from 'node:test'
import assert from 'node:assert/strict'
import {matchWeapon,trigger,feedCharge,duelDamage,relative,aimGain,singleKit} from './deadeye.mjs'

test('deadeye uses its own one-weapon kits and two direct percentage scales',()=>{
  assert.deepEqual(singleKit({guns:['rk9','p9'],ability:'dome'}),{guns:['rk9'],ability:null})
  assert.deepEqual(singleKit({guns:['tr9']}),singleKit(null))
  for(const [id,x] of [['sr50',37.89],['rk9',51.47]]){
    assert.equal(relative(id,'oops'),x)
    assert.equal(aimGain(id,x,0),1)
    assert.ok(Math.abs(aimGain(id,x,1)-x/100)<1e-10)
    assert.ok(Math.abs(aimGain(id,50,.5)-.75)<1e-10)
  }
  assert.equal(aimGain('p9',50,1),1)
})
test('automatic fire, fan, scope and unscoped shots never change the base gun',()=>{
  const cases=[
    ['kx4',false,false,19,38,1,540],['p9',false,false,70,140,1,120],['p9',false,true,45,45,1,500],
    ['sr50',false,false,13,26,1,600],['sr50',true,false,120,300,5,120],
    ['rk9',false,false,35,70,1,240],['rk9',true,false,75,150,1,60/.65]
  ]
  for(const [id,zoom,fan,body,head,cost,rpm] of cases){
    const base=Object.freeze({id,mag:999,rate:302}),w=Object.freeze(matchWeapon(base))
    const shot=trigger(w,zoom,1,fan)
    assert.deepEqual([duelDamage(shot,5,false),duelDamage(shot,5,true),shot.ammoPerShot,shot.rpm],[body,head,cost,rpm])
    assert.ok(duelDamage(shot,72,false)<body)
    assert.equal(base.mag,999)
  }
})
test('full charge is measured in seconds and resets on scope release',()=>{
  for(const fps of [24,60,75,144,240]){
    let level=0
    for(let i=0;i<fps;i++)level=feedCharge(level,1/fps,true,0)
    assert.equal(level,1)
    assert.equal(feedCharge(level,.1,false,0),0)
    assert.equal(feedCharge(0,.2,true,.3),0)
    assert.ok(Math.abs(feedCharge(0,.95,true,.5)-.5)<1e-10)
  }
  const w=matchWeapon({id:'sr50'})
  for(const [level,body] of [[0,12],[.5,66],[1,120]])assert.equal(trigger(w,true,level).dmgBody,body)
})
