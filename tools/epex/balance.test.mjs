import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {gunIds,weaponNumbers} from './arsenal.mjs'
import {handling,rangedDamage,damageRemainder,precisionCone,pelletRay,
  startCycle,cycleLeft,pumpSwapSeconds} from './balance.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)

test('movement profiles cover every ranged loadout and leave the knife alone',()=>{
  assert.deepEqual(Object.keys(handling),gunIds)
  assert.deepEqual(gunIds.map(id=>handling[id].ads),[.8,.8,.6,.6,1,.8,.35,.5])
  assert.equal(handling.tr9.rpm,850)
})

test('falloff is per impact with full damage below the start and a fixed floor',()=>{
  for(const [id,base,start,end,mid,floor] of [
    ['vx9',12,15,35,10.5,9],['tr9',13,20,40,11.7,10.4],['sg12',16,7,18,10,4]
  ]){
    for(const [d,n] of [[0,base],[start,base],[(start+end)/2,mid],[end,floor],[256,floor]]){
      assert.equal(rangedDamage(id,base,d),n,id+' at '+d)
    }
    let last=base
    for(let i=0;i<=5000;i++){
      const n=rangedDamage(id,base,i/100)
      assert.ok(n<=last && n>=floor)
      last=n
    }
  }
  for(const id of ['kn','kx4','rk9','p9','sr50','cr7'])assert.equal(rangedDamage(id,13,100),13)
})

test('the data sheet uses the game rounding per body part, then sums pellets',()=>{
  const smg={id:'vx9',dmgBody:12,dmgHead:18,rpm:1020}
  const n=weaponNumbers(smg,25)
  assert.equal(n.body,10.5)
  assert.equal(n.head,15.8)
  assert.equal(n.scale,1.5)
  assert.equal(n.bodyDps,178.5)
  assert.equal(rangedDamage('vx9',18,25.0001),n.head)
  assert.equal(weaponNumbers({id:'tr9',dmgBody:13,dmgHead:19.5,rpm:850},30).head,17.6)
  const pump={id:'sg12',dmgBody:16,dmgHead:16,pellets:8,rpm:82}
  close(weaponNumbers(pump,10).body,12.7*8)
  close(weaponNumbers(pump,18).head,32)
})

test('decimal health costs settle to zero while partial damage is preserved',()=>{
  let remaining=100
  for(let i=0;i<8;i++)remaining=damageRemainder(remaining,11.1)
  assert.equal(remaining,11.2)
  assert.equal(damageRemainder(remaining,11.2),0)
  assert.equal(damageRemainder(remaining,11.1),.1)
  assert.equal(damageRemainder(remaining,.0015),11.1985)
})

test('a bolt or pump cycle belongs to the weapon even after a slot switch',()=>{
  const f={cycles:{},nextDue:0}
  for(const [id,rpm] of [['sr50',46],['sg12',82]]){
    startCycle(f,{id,rpm},10)
    close(f.nextDue,10+60000/rpm)
    f.nextDue=0
    close(cycleLeft(f,id,10),1)
    close(cycleLeft(f,id,10+30000/rpm),.5)
    close(cycleLeft(f,id,10+60000/rpm),0)
  }
  startCycle(f,{id:'kx4',rpm:900},500)
  close(cycleLeft(f,'kx4',500),0)
  assert.ok(cycleLeft(f,'sr50',810)>0)
  close(cycleLeft(f,'sg12',810),0)
  close(pumpSwapSeconds(f,'sg12','sg12',10),60/82)
  close(pumpSwapSeconds(f,'sg12','sg12',110),60/82-.1)
  close(pumpSwapSeconds(f,'sg12','sg12',500),.5)
  close(pumpSwapSeconds(f,'sg12','sg12',1200),.5)
  for(const pair of [['sg12','kx4'],['vx9','sg12'],['vx9','tr9'],['kx4','rk9'],['sr50','sr50']])
    assert.equal(pumpSwapSeconds(f,...pair,10),0)
})

test('zoom progress, movement and posture govern precision until fully scoped',()=>{
  const gun={spreadHip:4.5,spreadAds:.012,spreadMax:6}
  const cone=(zoom,state)=>precisionCone(gun,0,true,zoom,state)
  close(precisionCone(gun,0,false,1),4.5)
  close(cone(0),4.5)
  close(cone(.5),2.256)
  close(cone(1),.012)
  close(cone(1,{speed:2}),.012*1.06)
  close(cone(1,{crouch:1}),.012*.85)
  close(cone(0,{onGround:false}),4.5*1.9)
  for(let i=0;i<100;i++)assert.ok(cone(i/100)>cone((i+1)/100))
})

test('eight shotgun pellets are repeatable, symmetric and centred even looking up',()=>{
  const right=new Vector3(1,0,0),dir=new Vector3(0,.6,-.8)
  const up=right.clone().cross(dir)
  for(const width of [1.7,2.4]){
    const total=new Vector3(),angles=new Set()
    for(let i=0;i<8;i++){
      const shot=pelletRay(dir,right,up,width,i)
      assert.deepEqual(shot,pelletRay(dir,right,up,width,i))
      angles.add(shot.toArray().join(','))
      close(shot.length(),1)
      assert.ok(shot.angleTo(dir)*180/Math.PI<width)
      total.add(shot)
    }
    assert.equal(angles.size,8)
    close(total.normalize().distanceTo(dir),0)
  }
})
