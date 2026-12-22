import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AdaptiveResolution} from './frame-budget.mjs'

function feed(state,count,ms,budget=16.67,logic=1){
  let changes=0
  for(let i=0;i<count;i++)if(state.observe(ms,budget,logic))changes++
  return changes
}

test('isolated stalls and a hidden tab do not resize the canvas',()=>{
  const s=new AdaptiveResolution()
  for(let i=0;i<40;i++){
    feed(s,45,16.67)
    feed(s,1,i%2?3200:145)
  }
  assert.equal(s.scale,1)
})

test('sustained slow frames drop resolution promptly without a resize every frame',()=>{
  const s=new AdaptiveResolution()
  assert.equal(feed(s,1,64),0)
  assert.equal(feed(s,9,64),1)
  assert.ok(s.scale<=.8)
  assert.ok(feed(s,200,64)<6)
})

test('long but consistent stalls do not reset the window forever',()=>{
  const s=new AdaptiveResolution()
  feed(s,12,300)
  assert.ok(s.scale<.8)
})

test('a full CPU frame cannot drive resolution to the floor',()=>{
  const s=new AdaptiveResolution()
  feed(s,240,31,16.67,28)
  assert.ok(s.scale>=.88)
})

test('recovery needs sustained headroom and respects the user frame cap',()=>{
  for(const period of [1000/30,1000/60,1000/120]){
    const s=new AdaptiveResolution()
    feed(s,45,period*2.5,period)
    const low=s.scale
    assert.ok(low<1)
    feed(s,Math.floor(1500/period),period,period)
    assert.equal(s.scale,low)
    feed(s,Math.ceil(50000/period),period,period)
    assert.equal(s.scale,1)
    s.reset()
    assert.equal(feed(s,800,period,period),0)
  }
})

import {renderRatio,runtimeGraphics,softwareGL} from './frame-budget.mjs'
test('software detection is based on the selected graphics adapter',()=>{
  const gl=label=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=>label})
  for(const label of ['Vulkan SwiftShader Device','llvmpipe','Microsoft Basic Render Driver','D3D11 WARP'])
    assert.equal(softwareGL(gl(label)),true)
  for(const label of ['ANGLE NVIDIA GeForce','AMD Radeon','Intel Iris Xe','ANGLE Metal','WebGL Renderer'])
    assert.equal(softwareGL(gl(label)),false)
  assert.equal(softwareGL(null),false)
})

test('temporary software limits keep saves, manual resolution and native high GPU settings intact',()=>{
  const gfx=Object.freeze({adaptiveResolution:true,adsBlur:true,surfaceDetail:true,res:1})
  const g={settings:{gfx},_viewWidth:1920,_viewHeight:1080,_adaptiveResolutionEnabled:true,
    _adaptiveResolution:new AdaptiveResolution(),softwareRenderer:false}
  assert.equal(renderRatio(g,false,2),2)
  assert.equal(runtimeGraphics(g),gfx)
  g.softwareRenderer=true
  assert.ok(renderRatio(g,false,2)<.48)
  assert.equal(runtimeGraphics(g).adsBlur,false)
  assert.equal(gfx.adsBlur,true)
  g._adaptiveResolutionEnabled=false
  g.settings.gfx={...gfx,adaptiveResolution:false,res:.75}
  assert.equal(renderRatio(g,false,2),1.5)
  assert.equal(runtimeGraphics(g).adsBlur,true)
})
