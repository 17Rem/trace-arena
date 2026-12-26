import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceKick,automaticKick,clearKick,firstSecond,impulse,profiles,recoilScale,trackSweep} from './recoil.mjs'

const rad=Math.PI/180
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const guns=Object.entries({kx4:900,rk9:620,tr9:720,vx9:1020}).map(([id,rpm])=>({
  id,rpm,mag:30,pattern:[[0,1],[.1,.96],[-.2,.81]]
}))
const state=()=>{
  const f={pitch:0,yaw:0,idx:1}
  clearKick(f)
  return f
}

test('consistent vertical start followed by a bounded, reproducible pattern',()=>{
  const straight={kx4:6,rk9:3,tr9:4,vx9:3}
  for(const w of guns){
    let offset=0
    for(let n=1;n<=w.mag;n++){
      const s=impulse(w,n)
      assert.deepEqual(s,impulse(w,n))
      assert.ok(s.pitch>0)
      if(n<=straight[w.id])assert.equal(s.yaw,0)
      if(n===straight[w.id]+1)assert.ok(s.yaw>0)
      offset+=s.yaw
      assert.ok(Math.abs(offset)<=profiles[w.id].sway*recoilScale)
    }
  }
  assert.ok(firstSecond(guns[0]).pitch<firstSecond(guns[1]).pitch)
})

test('ideal one-second diagram stops part way through the heavy rifle’s 11th kick',()=>{
  for(const w of guns){
    const standing=firstSecond(w),tracking=firstSecond(w,true)
    assert.equal(standing.shots,({kx4:15,rk9:11,tr9:12,vx9:17})[w.id])
    assert.equal(standing.points.at(-1)[0],1)
    const multiplier=1-profiles[w.id].relief
    near(tracking.pitch,standing.pitch*multiplier)
    near(tracking.peak,standing.peak*multiplier)
    let sum=0
    for(let i=0;i<standing.shots;i++){
      const age=1-i*60/w.rpm
      sum+=impulse(w,i+1).pitch*Math.min(1,.2+age*w.rpm/60)
    }
    near(sum,standing.pitch)
  }
})

test('same recoil reduction for smooth pans on slow and fast mice, in both directions',()=>{
  for(const hz of [30,60,90,144,165,240,360])for(const poll of [125,500,1000]){
    for(const sign of [1,-1]){
      const f=state()
      let previous=0
      for(let i=1;i<=hz;i++){
        const counts=Math.round(Math.floor(i*poll/hz)*12/poll/.0264)
        trackSweep(f,(counts-previous)*sign*.0264*rad,1/hz)
        previous=counts
        if(i<hz*.3)continue
        const w=guns[0]
        near(automaticKick(f,w,true,recoilScale).pitch,impulse(w,1,1).pitch)
      }
      assert.equal(Math.sign(f.pan),sign)
    }
  }
})

test('a flick, alternating movement and slow drift do not reward recoil control',()=>{
  for(const hz of [20,60,144,240])for(const signal of [i=>i===3?45:0,i=>i%2?1:-1,()=>3/hz]){
    const f=state(),w=guns[0]
    for(let i=0;i<hz;i++){
      trackSweep(f,signal(i)*rad,1/hz)
      near(automaticKick(f,w,true,recoilScale).pitch,impulse(w,1).pitch)
    }
  }
  const f=state(),w=guns[1]
  for(let i=0;i<30;i++)trackSweep(f,rad,1/60)
  const hip=automaticKick(f,w,false,recoilScale,()=>0)
  near(hip.pitch,impulse(w,1).pitch)
  for(let i=0;i<6;i++)trackSweep(f,0,1/60)
  near(automaticKick(f,w,true,recoilScale).pitch,impulse(w,1).pitch)
})

test('held bursts integrate to the same angle across frame rates, releasing cancels unseen kick',()=>{
  for(const w of guns)for(const dt of [1/30,1/144,1/360]){
    const f=state()
    let x=0,y=0
    for(f.idx=1;f.idx<=w.mag;f.idx++){
      const shot=automaticKick(f,w,true,recoilScale)
      x+=shot.pitch
      y+=shot.yaw
      for(let t=0;t<60/w.rpm;t+=dt)advanceKick(f,dt,true)
      near(f.pitch/rad,x)
      near(f.yaw/rad,y)
    }
    automaticKick(f,w,true,recoilScale)
    assert.ok(f.kickTime>0)
    advanceKick(f,.002,true)
    const pitch=f.pitch,yaw=f.yaw
    advanceKick(f,.008,false)
    advanceKick(f,1,true)
    near(f.pitch,pitch)
    near(f.yaw,yaw)
    assert.equal(f.kickTime,0)
    automaticKick(f,w,true,recoilScale)
    trackSweep(f,1,.05)
    clearKick(f)
    assert.equal(f.pan,0)
    assert.equal(f.kickPitch,0)
    assert.equal(f.kickYaw,0)
  }
})
