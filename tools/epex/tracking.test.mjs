import test from 'node:test'
import assert from 'node:assert/strict'
import {MatchTrace} from './coach.mjs'
import {recovery,longestGap,focus} from './tracking.mjs'

function trace(hz=120){
  const r=new MatchTrace()
  let az=0
  const walk=(dt,speed,hit,diff=1,y=.55,id=0)=>{
    const ticks=Math.round(dt*hz)
    for(let i=0;i<ticks;i++){
      const offset=speed*dt*Math.PI/(ticks*180)
      az+=offset
      r.sample(dt/ticks,id,'bot','tr9',az,offset,.01,hit,diff,-diff,y)
    }
  }
  return {r,walk}
}
test('catch time starts at the turn and ends at the start of confirmed contact',()=>{
  for(const hz of [30,60,90,144,240]){
    const {walk,r}=trace(hz)
    walk(.6,13,true);walk(.22,-13,false,-1);walk(.06,-13,true)
    assert.deepEqual([r.all.losses,r.all.caught],[1,0])
    walk(.04,-13,false);walk(.3,-13,true)
    const data=r.report(),gap=longestGap(data.parts[0])
    assert.deepEqual([data.losses,data.caught,data.kept],[1,1,0])
    assert.equal(recovery(data),320)
    assert.ok(Math.abs(gap.dt-.22)<.001)
    assert.equal(data.parts[0].frames.filter(f=>f[7]).length,1)
    assert.ok(Math.abs(data.time-data.held-data.ahead-data.behind-data.left-data.right)<.001)
  }
})
test('a frame spanning 180ms only contributes the time before the deadline',()=>{
  const {r,walk}=trace(60)
  walk(.4,12,true);walk(.16,-10,true);walk(.041,-10,false);walk(.3,-10,true)
  assert.deepEqual([r.all.losses,r.all.kept],[0,1])
})
test('a brief miss remains visible when the player has already corrected it within a bin',()=>{
  const {r,walk}=trace(240)
  walk(.51,12,true);walk(.012,-10,false,1,.45);walk(.5,-10,true)
  const part=r.report().parts[0]
  assert.equal(part.gap.dt,.012)
  assert.ok(part.frames[part.gap.end][5]>0)
  assert.ok(Math.abs(part.frames[part.gap.end][4]-.76)<.001)
  assert.equal(part.frames[part.gap.end][0],-1)
  assert.equal(part.frames[part.gap.end][1],.45)
})
test('smooth turn, full stop, micro-wobble and changing target are distinct',()=>{
  for(const hz of [30,60,90,144,240]){
    const {walk,r}=trace(hz)
    for(let i=0;i<4*hz;i++)walk(1/hz,17*Math.cos(i/hz*1.65),true)
    assert.equal(r.all.kept,2)
    walk(.3,0,true);walk(.3,-10,true)
    for(let i=0;i<12;i++){walk(.033,18,false);walk(.033,-18,true)}
    walk(.25,-15,true);walk(.4,16,true,1,.6,1)
    assert.equal(r.all.kept,2)
    assert.equal(r.all.losses,0)
  }
})
test('an interrupted fight is a lost turn, never a fake successful catch',()=>{
  const {r,walk}=trace()
  walk(.4,14,true);walk(.24,-15,false);walk(.08,-15,true)
  r.cut();walk(.8,-17,true)
  assert.equal(r.all.losses,1)
  assert.equal(r.all.caught,0)
  assert.equal(recovery(r.all),null)
})
test('vertical misses are not blamed on tracking speed and the chart stays bounded',()=>{
  const {r,walk}=trace()
  walk(.8,10,false,1,1.2);walk(.7,10,true);walk(.1,10,false,1,-.1)
  const data=r.report()
  assert.deepEqual([data.above,data.below,data.behind],[.8,.1,0])
  assert.ok(focus(data)[0].includes('头顶'))
  walk(8.5,10,true);walk(.214,10,false)
  const p=r.report().parts[0]
  assert.equal(p.frames.length,160)
  assert.equal(longestGap(p).dt,.214)
  assert.ok(p.frames.every(f=>f.every(Number.isFinite)))
})
