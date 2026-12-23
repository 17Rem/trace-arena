import {test} from 'node:test'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {arsenal,gunId,gunIds,gunSpec,gunStats,savedPair,revolverSpec,weaponNumbers,headScale} from './arsenal.mjs'
import {carryModel,palettes} from './weapon-profiles.js'
import {feedback,pelletImpact,primeBell,playBell} from './impact.mjs'
import * as THREE from 'three'
import {groupSurfaces} from './weapon-surfaces.js'

test('eight distinct Chinese choices plus the separate melee slot',()=>{
  assert.deepEqual(gunIds.map(k=>arsenal[k].name),['骤雨','长河','止水','破军','点墨','惊雷','望月','亡妻'])
  assert.deepEqual(Object.keys(palettes),gunIds)
  assert.equal(arsenal.kn.name,'长刃')
  assert.deepEqual(revolverSpec,{mag:8,rpm:168,body:45,head:80,reload:1.8})
  assert.match(gunSpec({...arsenal.p9,id:'p9',auto:false,mag:8,dmgBody:45,dmgHead:80}),/^1× 红点.*8 发.*45.*80.*腰射无散布$/)
})

test('retired IDs migrate without clobbering a retained gun or an intentional pair',()=>{
  const old=['ar77','uz7','mk5','sc7','bp3']
  for(const a of [...gunIds,...old])for(const b of [...gunIds,...old]){
    const pair=savedPair([a,b])
    assert.ok(pair.every(id=>gunIds.includes(id)))
    assert.equal(pair[0]===pair[1],a===b)
    if(gunIds.includes(a))assert.equal(pair[0],a)
    if(gunIds.includes(b))assert.equal(pair[1],b)
    assert.deepEqual(savedPair(pair),pair)
  }
  assert.deepEqual(savedPair(null),['vx9','kx4'])
  assert.equal(gunId('__proto__'),'vx9')
})

test('the readout is computed from the same hits, including fractional head damage',()=>{
  assert.deepEqual(gunIds.map(headScale),[1.5,1.5,2,2,80/45,1,2,2])
  const smg=weaponNumbers({id:'tr9',dmgBody:13,dmgHead:19.5,rpm:950})
  assert.equal(smg.head,19.5)
  assert.equal(smg.bodyDps,13*950/60)
  const pump=weaponNumbers({id:'sg12',dmgBody:16,dmgHead:16,pellets:8,rpm:82})
  assert.equal(pump.body,128)
  assert.equal(pump.head,128)
  const ray=weaponNumbers({id:'cr7',dmgBody:120,dmgHead:240,laserDur:.9,rpm:40})
  assert.equal(ray.bodyDps,80)
  assert.equal(ray.headDps,160)
  const rows=gunStats({id:'sr50',dmgBody:110,dmgHead:220,rpm:46})
  assert.deepEqual(rows.slice(0,3),[['头部','220'],['躯干','110'],['下半身','110']])
})

test('one shared mesh for each bot gun, with the physical muzzle at the front',()=>{
  const unique=new Set()
  for(const id of gunIds){
    const {geometry:g,length,reach}=carryModel(id)
    assert.equal(g,carryModel(id).geometry)
    assert.equal(g.userData.shared,true)
    assert.ok(g.attributes.position.count<=1200)
    for(const a of ['position','normal','color'])assert.ok(g.attributes[a].array.every(Number.isFinite))
    assert.equal(g.attributes.position.count,g.attributes.color.count)
    g.computeBoundingBox()
    assert.ok(Math.abs(g.boundingBox.min.z+length)<.00001,id)
    assert.ok(reach<0&&reach>-length)
    unique.add(g)
  }
  assert.equal(unique.size,8)
})

test('shared geometry keeps coatings, moving groups and each viewer palette independent',()=>{
  const cache=new Map()
  const api={
    cachedGeo(key,make){
      if(!cache.has(key))cache.set(key,make())
      return cache.get(key)
    },
    mergeParts(parts){
      const geometry=new THREE.BufferGeometry()
      const n=parts.reduce((sum,p)=>sum+p.geometry.attributes.position.count,0)
      geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*n),3))
      return geometry
    },
    batchGunMeshes(){}
  }
  function instance(){
    const g=new THREE.Group(),mag=new THREE.Group()
    const paints=Object.fromEntries(['body','black','steel','dark','shell','trim','light']
      .map(key=>[key,new THREE.MeshStandardMaterial()]))
    const box=paint=>new THREE.Mesh(new THREE.BoxGeometry(),paint)
    const knob=g.userData.boltKnob=box(paints.steel)
    const lamp=box(paints.light)
    g.add(box(paints.body),box(paints.trim),lamp,mag)
    mag.add(box(paints.steel),box(paints.black),knob)
    groupSurfaces({id:'sr50',g,api,...paints})
    const fused=parent=>parent.children.find(o=>o.geometry?.attributes.trSlot)
    assert.equal(lamp.parent,g)
    assert.equal(knob.parent,mag)
    assert.equal(fused(g).material,fused(mag).material)
    assert.deepEqual([...new Set(fused(g).geometry.attributes.trSlot.array)],[0,5])
    assert.deepEqual([...new Set(fused(mag).geometry.attributes.trSlot.array)],[2,1])
    const shader={...THREE.ShaderLib.standard,uniforms:{}}
    fused(g).material.onBeforeCompile(shader)
    assert.match(shader.vertexShader,/trColors\[slot\]/)
    for(const term of ['trColor','trGlow','trFinish.x','trFinish.y','trFinish.z','trFinish.w'])
      assert.ok(shader.fragmentShader.includes(term),term)
    return {mesh:fused(g),uniforms:shader.uniforms}
  }
  const gun=instance(), preview=instance()
  assert.equal(gun.mesh.geometry,preview.mesh.geometry)
  assert.notEqual(gun.mesh.material,preview.mesh.material)
  assert.equal(preview.mesh.material.trApplyPalette,undefined)
  assert.deepEqual([...preview.uniforms.trColors.value.slice(0,3)],[1,1,1])
  assert.deepEqual([...gun.uniforms.trColors.value.slice(0,3)],[1,1,1])
})

test('pellets combine head, shield and kill feedback once regardless of impact order',()=>{
  const hits=[],sounds=[]
  const g={settings:{hitmarker:true},stats:{hits:0,heads:0},hud:{hit:(...e)=>hits.push(e)},audio:{hit:(...e)=>sounds.push(e)}}
  const batch={head:false,broke:false,killed:false,hadShield:false}
  for(let i=0;i<8;i++)pelletImpact(batch,i===5,{hadShield:i<3,broke:i===2,killed:i===7})
  feedback(g,batch.head,batch)
  assert.deepEqual(hits,[[true,true]])
  assert.deepEqual(sounds,[[true,true,true,1,true]])
  assert.deepEqual(g.stats,{hits:1,heads:1})
})

test('a beam can find the head later in the same burst and melee preserves aim stats',()=>{
  let ticks=0
  const g={settings:{hitmarker:false},stats:{hits:0,heads:0},audio:{hit:()=>ticks++}}
  for(let n=0;n<2;n++){
    const beam={}
    for(let i=0;i<12;i++)feedback(g,i>=3,{},beam)
  }
  feedback(g,true,{},null,true)
  assert.deepEqual(g.stats,{hits:2,heads:2})
  assert.equal(ticks,25)
})

test('two independent ceramic contacts decode once with silent boundaries',t=>{
  const file=new URL('./foley/cup.wav',import.meta.url)
  if(!existsSync(file))return t.skip('Optional local audio fixture')
  const pcm=readFileSync(file).subarray(44)
  const kit={ctx:{createBuffer(ch,n,rate){
    assert.deepEqual([ch,n,rate],[1,4560,24000])
    const samples=new Float32Array(n)
    return {getChannelData:()=>samples}
  }}}
  primeBell(kit,pcm.toString('base64'))
  const samples=kit._bell.buffer.getChannelData(0)
  assert.ok(samples.every((x,i)=>x===pcm.readInt16LE(i*2)/32768))
  for(const segment of [samples.slice(0,3024),samples.slice(3024)]){
    assert.ok(segment[0]===0 && segment.at(-1)===0)
    assert.ok(segment.slice(0,120).some(x=>Math.abs(x)>.25))
    assert.ok(segment.some(x=>Math.abs(x)>.99))
    assert.ok(segment.slice(-72).every(x=>Math.abs(x)<.03))
  }
})

function impactKit(){
  const played=[],stops=[],surfaces=[]
  const ctx={currentTime:1,
    createBufferSource:()=>({
      playbackRate:{},connect(){},
      start(t,offset,duration){played.push({rate:this.playbackRate.value,t,offset,duration})},
      stop(t){stops.push(t)}
    }),
    createGain:()=>({gain:{setTargetAtTime(){}},connect(){}})}
  const kit={ctx,master:{},enabled:true,bellVolume:1,_bell:{last:-Infinity,count:0,buffer:{}},
    _pick:key=>key,_play:sample=>surfaces.push(sample)}
  return {kit,ctx,played,stops,surfaces}
}

test('audio catch-up cannot stack bells and a muted cue allocates nothing',()=>{
  const {kit,ctx,played,stops}=impactKit()
  playBell(kit)
  ctx.currentTime+=.003;playBell(kit)
  ctx.currentTime+=.055;playBell(kit,false,true)
  assert.equal(played.length,2)
  assert.ok(played[1].rate>played[0].rate)
  assert.equal(played[1].offset,0)
  assert.equal(stops.length,1)
  kit.bellVolume=0;ctx.currentTime+=1;playBell(kit)
  kit.enabled=false;kit.bellVolume=1;playBell(kit)
  assert.equal(played.length,2)
})

test('one contact per bullet, a lighter rim between accents, full sound after a pause',()=>{
  for(const rpm of [1020,950,900,620]){
    const {kit,ctx,played,stops,surfaces}=impactKit()
    for(let i=0;i<8;i++){
      playBell(kit,false,false,1,i<3)
      ctx.currentTime+=60/rpm
    }
    assert.equal(played.length,8)
    assert.deepEqual(surfaces,Array(3).fill('hitShield').concat(Array(5).fill('hitFlesh')))
    for(const [i,voice] of played.entries()){
      assert.equal(voice.offset,i%2 ? .126 : 0)
      assert.equal(voice.duration,i%2 ? .064 : .126)
      assert.ok(Math.abs(voice.t-1-i*60/rpm-.007)<1e-9)
    }
    assert.ok(stops.length>=4)
    ctx.currentTime+=.3;playBell(kit)
    assert.equal(played.at(-1).offset,0)
    assert.equal(kit._bell.count,0)
    ctx.currentTime+=60/rpm;playBell(kit,true)
    assert.equal(played.at(-1).offset,0)
    assert.equal(surfaces.length,9)
  }
})
