import test from 'node:test'
import assert from 'node:assert/strict'
import {scopeList,scopeAngle,fitted,zoomKey} from './scope.mjs'
import {counterRecoil} from './combat.mjs'

test('per-slot optical saves tolerate legacy kits and reject unsupported sights',()=>{
  const same=['tr9','tr9']
  assert.deepEqual(fitted(same),['native','native'])
  assert.deepEqual(fitted(same,['variable','classic']),['variable','classic'])
  assert.deepEqual(fitted(['sr50','cr7'],['six','long']),['six','long'])
  assert.deepEqual(fitted(['rk9','kx4'],['aog','ranger']),['aog','ranger'])
  assert.deepEqual(fitted(['p9','vx9'],['ranger','long']),['native','native'])
  assert.deepEqual(fitted(['kx4','sg12'],['constructor','__proto__']),['native','native'])
  assert.equal(scopeList('sg12').length,5)
  assert.equal(zoomKey({melee:['KeyV']}),'KeyT')
})
test('a 2x scope doubles projected target size at every hip angle',()=>{
  const half=Math.PI/360
  for(const a of [49,70.53280043291677,85])assert.equal(scopeAngle(a,1),a)
  for(const angle of [49,70.5328,85])for(const power of [1,2,3,4,6,8]){
    assert.ok(Math.abs(Math.tan(angle*half)/Math.tan(scopeAngle(angle,power)*half)-power)<1e-10)
  }
})
test('settling only acts on the uncompensated part of recoil',()=>{
  for(const ratio of [0,.6,1,1.35,-1])for(const sign of [-1,1]){
    const feel={pitch:.02*sign,yaw:-.01*sign}
    const p={pitch:1-feel.pitch*ratio,yaw:2-feel.yaw*ratio}
    const x=p.pitch+feel.pitch,y=p.yaw+feel.yaw
    counterRecoil(p,feel,1,2)
    assert.ok(Math.abs(p.pitch+feel.pitch-x)<1e-12)
    assert.ok(Math.abs(p.yaw+feel.yaw-y)<1e-12)
    const left=1-Math.max(0,Math.min(1,ratio))
    assert.ok(Math.abs(feel.pitch-.02*sign*left)<1e-12)
    assert.ok(Math.abs(feel.yaw+.01*sign*left)<1e-12)
  }
})
