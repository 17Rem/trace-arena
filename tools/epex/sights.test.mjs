import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,traits,sanitize,loadSights,shapes,sightFor,safeColor} from './reticle.mjs'
import {dimensions,gameRect,gameX,gameY,view,turnStyles} from './screen.js'

test('a portrait phone starts sideways, a portrait laptop stays upright',()=>{
  assert.deepEqual(dimensions(390,844,true),{width:844,height:390,turned:true})
  assert.deepEqual(dimensions(844,390,true),{width:844,height:390,turned:false})
  assert.deepEqual(dimensions(390,844,false),{width:390,height:844,turned:false})
  assert.equal(dimensions(768,768,true).turned,false)
})
test('touch, rectangle and camera use the same origin in both orientations',()=>{
  for(const [w,h] of [[393,851],[844,390],[320,568],[768,1024]]){
    Object.assign(view,dimensions(w,h,true))
    for(const [x,y] of [[0,0],[110,299],[view.width/2,view.height/2],[view.width,view.height]]){
      const t=view.turned?{clientX:view.height-y,clientY:x}:{clientX:x,clientY:y}
      assert.equal(gameX(t),x)
      assert.equal(gameY(t),y)
    }
    const raw={left:45,top:90,right:100,bottom:210,width:55,height:120}
    assert.deepEqual(gameRect(raw),view.turned?
      {left:90,top:w-100,right:210,bottom:w-45,width:120,height:55}:raw)
  }
})
test('media, safe areas and viewport sizes rotate, property names do not',()=>{
  const css='@media(max-width:720px) and (orientation:landscape),(min-height:500px){#a{width:91.4vw;height:50dvh;top:env(safe-area-inset-left);border-width:1px}}'
  assert.equal(turnStyles(css),'@media(max-height:720px) and (orientation:portrait),(min-width:500px){#a{width:91.4dvh;height:50dvw;top:env(safe-area-inset-top);border-width:1px}}')
})
test('old saves retain their optic tint and stock weapon sights',()=>{
  const p=loadSights(undefined,'#63e0c4')
  assert.equal(p.hip.center,'#63e0c4')
  assert.equal(p.ads.color,'#63e0c4')
  assert.equal(sightFor(p,true),null)
  assert.equal(sightFor(p,false).shape,'crossdot')
})
test('native optic custom colors support black and keep named presets separate',()=>{
  assert.equal(safeColor('#000000',null),'#000000')
  assert.equal(safeColor('#A4FF23',null),'#a4ff23')
  for(const value of ['red','teal','#123','not-a-color','#22222222',0,{},null]){
    assert.equal(safeColor(value,null),null)
  }
})
test('linked ADS follows hip edits without overwriting an independent profile',()=>{
  const p=defaults()
  p.ads.shape='tee'
  p.mode='match'
  p.hip.shape='ring'
  assert.equal(sightFor(p,true).shape,'ring')
  p.mode='own'
  assert.equal(sightFor(p,true).shape,'tee')
  assert.equal(sightFor(p,false).shape,'ring')
  assert.deepEqual(loadSights(JSON.parse(JSON.stringify(p))),p)
})
test('all reticle styles stay visible at their numeric limits',()=>{
  for(const shape of Object.keys(shapes)){
    for(const n of [-500,0,6,27.34,500,Infinity]){
      const s=sanitize({shape,weight:n,size:n,point:n,gap:n,opacity:n},defaults().hip)
      const t=traits(s)
      assert.equal([t.dot,t.arms,t.ring].filter(Boolean).length,1)
      assert.equal(s.shape,shape)
      assert.ok(s.point>0 && s.opacity>=15 && s.opacity<=100)
      assert.ok(s.size/2>s.gap && s.size/2>s.weight)
    }
  }
})
test('invalid preferences cannot inject CSS, select inherited properties or suppress the mark',()=>{
  const p=loadSights({mode:'arbitrary',hip:{color:'url(bad)',center:42,shape:'constructor',outline:0,opacity:null},
    ads:{shape:'__proto__',size:'not-a-number'}})
  assert.deepEqual(p,defaults())
})
