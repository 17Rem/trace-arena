import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {hipVertical,scopeVertical,mouseRadians,selectMagazine,slotMagazine,clearStow,
  tickMagazines,rewardKill,STOW_SECONDS} from './combat.mjs'
import {fields,rotation,rampBlocks} from './fields.mjs'
import {Navigation,distance} from './navigation.mjs'
import {startPad,faceLane} from './deploy.mjs'
import {resetPlan,selectEnemy,reportShot} from './tactics.mjs'
import {eyeOf,sightLine} from './duelist.mjs'
import {Vector3} from 'three'

test('Mouse rotation uses both axes at OW scale, independently of perspective',()=>{
  assert.ok(Math.abs(mouseRadians(4.18)*1000*180/Math.PI-27.588)<1e-9)
  assert.ok(Math.abs(hipVertical(103)-70.5328004329)<1e-9)
  for (const h of [80,90,94,100,103]) {
    const hip=hipVertical(h)
    const tan=f=>Math.tan(Math.PI*f/360)
    assert.ok(Math.abs(tan(hip)*16/9-tan(h))<1e-9)
    for(const tier of [70,54,30]) {
      const zoom=scopeVertical(hip,tier)
      assert.ok(zoom<hip)
      assert.ok(Math.abs(tan(hip)/tan(zoom)-tan(104)/tan(tier))<1e-9)
    }
  }
})

function inventory() {
  return {slots:['a','b'],settings:{weapon:'a'},activeSlot:0,state:'playing',player:{alive:true},
    ammo:{a:{mag:27,reserve:50},b:{mag:30,reserve:50}},_capacity:{a:27,b:30},infAmmoActive:()=>true,
    switchCd:0,startReload(){this.reloading=true}}
}
function equip(g,n) {
  if(n<2) {
    selectMagazine(g,n,g.activeSlot)
    g.activeSlot=n
    g.settings.weapon=g.slots[n]
  } else g.settings.weapon='kn'
  tickMagazines(g,0)
}
function run(g,frames,fps=60) { for(let n=0;n<frames;n++)tickMagazines(g,1/fps) }
test('Reload after holstering is symmetric and independent of simulation frame rate',()=>{
  for (const fps of [30,60,144,240]) for(const n of [0,1]){
    const g=inventory(),clip=slotMagazine(g,n)
    equip(g,n);clip.mag=0
    equip(g,1-n)
    const other=slotMagazine(g,1-n)
    other.mag=4
    run(g,STOW_SECONDS*fps-1,fps)
    assert.equal(clip.mag,0)
    run(g,1,fps)
    assert.equal(clip.mag,n?30:27)
    assert.equal(clip.reserve,50)
    assert.equal(other.mag,4)
    assert.ok(!g.reloading)
  }
})
test('Re-equipping early, drawing a knife, reloading both and swapping loadouts',()=>{
  const g=inventory()
  g.ammo.a.mag=6
  equip(g,1)
  run(g,145)
  equip(g,0)
  run(g,100)
  assert.equal(g.ammo.a.mag,6)
  equip(g,1)
  g.ammo.b.mag=4
  run(g,90)
  equip(g,2)
  run(g,60)
  assert.deepEqual([g.ammo.a.mag,g.ammo.b.mag],[27,4])
  g.ammo.b={mag:5,reserve:2}
  run(g,100)
  assert.equal(g.ammo.b.mag,5)
  g.player.alive=false
  run(g,80)
  assert.equal(g.ammo.b.mag,5)
  assert.deepEqual(g._stowed,[null,null])
  clearStow(g)
})
test('Duplicate weapons keep separate ammo when swapping through a knife',()=>{
  const g=inventory()
  g.slots=['a','a']
  g.ammo.a.mag=0
  equip(g,2)
  run(g,60)
  equip(g,1)
  assert.equal(g.ammo.a.mag,27)
  g.ammo.a.mag=12
  run(g,90)
  assert.equal(slotMagazine(g,0).mag,27)
  assert.equal(g.ammo.a.mag,12)
  equip(g,0)
  assert.equal(g.ammo.a.mag,27)
  assert.equal(slotMagazine(g,1).mag,12)
  run(g,150)
  assert.equal(slotMagazine(g,1).mag,27)
})
test('Finite reserve is conserved, and stale empty-gun events cannot reload the new gun',()=>{
  const g=inventory()
  g.infAmmoActive=()=>false
  g.ammo.a.mag=0;g.ammo.a.reserve=3
  run(g,10)
  g.ammo.b.mag=3
  equip(g,1)
  run(g,160)
  assert.equal(g.ammo.a.mag,3)
  assert.equal(g.ammo.a.reserve,0)
  assert.equal(g.ammo.b.mag,3)
  assert.ok(!g.reloading)
  g.ammo.b.mag=0
  run(g,20)
  assert.ok(g.reloading)
})
test('No dry reload during the final charge beam or before the blast has finished',()=>{
  const g=inventory()
  g.settings.weapon=g.slots[0]='cr7'
  g.ammo.cr7={mag:0,reserve:15}
  g._crHeld=true
  run(g,54)
  assert.ok(!g.reloading)
  g._crHeld=false
  run(g,22)
  assert.ok(!g.reloading)
  run(g,1)
  assert.ok(g.reloading)
})
test('A bot kill tops up only the stowed magazine, even at full shield',()=>{
  const g=inventory()
  g.mpLocalSim=true
  const bot={alive:true,hp:64,shield:100,maxShield:100,fireWeapon:'b',fdMag:4,
    _matchMags:{a:2},_stowedBot:{id:'a',at:6}}
  assert.equal(rewardKill(g,bot),0)
  assert.deepEqual([bot.fdMag,bot._matchMags.a,bot._stowedBot,bot.hp],[4,27,null,64])
  assert.equal(g.ammo.a.mag,27)
})

test('Melee, range, single-weapon and posthumous kills keep the spare reload timer',()=>{
  for(const mode of ['melee','range','duel','dead']){
    const g=inventory()
    g.mpLocalSim=mode!=='range'
    g.duelMode=mode==='duel'
    Object.assign(g.player,{hp:66,alive:mode!=='dead',shield:100,maxShield:100})
    g.ammo.b.mag=2
    run(g,12)
    const job=g._stowed[1]
    rewardKill(g,g.player,mode==='melee')
    assert.equal(g.ammo.b.mag,2)
    assert.equal(g._stowed[1],job)
  }
})

test('Only living killers recover armor, never health, and never in training',()=>{
  const g={mpLocalSim:true}
  const actor={alive:true,hp:24,shield:3,maxShield:125}
  assert.equal(rewardKill(g,actor),122)
  assert.equal(actor.hp,24)
  assert.equal(actor.shield,125)
  assert.equal(rewardKill(g,actor),0)
  actor.alive=false;actor.shield=0
  assert.equal(rewardKill(g,actor),0)
  actor.alive=true;g.mpLocalSim=false
  assert.equal(rewardKill(g,actor),0)
  assert.equal(actor.shield,0)
})


function asWorld(field) {
  const obstacles=[...field.props,...field.ramps.flatMap(rampBlocks)].map(o=>({...o,hw:o.w/2,hd:o.d/2}))
  return {...field,botSpawns:field.spawns,obstacles}
}

test('Rotation has six match maps and omits the practice lane',()=>{
  assert.equal(rotation.length,6)
  assert.equal(new Set(rotation).size,6)
  assert.ok(!rotation.includes('range'))
})
test('All six match maps have valid in-engine previews',t=>{
  if(!existsSync(new URL('previews/',import.meta.url)))return t.skip('Generated map previews not present')
  for(const id of rotation) {
    const image=readFileSync(new URL('previews/'+id+'.jpg',import.meta.url))
    assert.equal(image.readUInt16BE(),0xffd8)
    assert.ok(image.length>5000)
  }
})

for(const field of Object.values(fields)) {
  test(field.name+' • clear pads, contiguous walkable routes and independent FFA placements',()=>{
    const world=asWorld(field),nav=new Navigation(world),actors=[]
    for(const a of nav.pads) {
      assert.ok(nav.clear(a.x,a.z,1))
      assert.equal(nav.height(a.x,a.z),0)
      for(const b of nav.pads) {
        const path=nav.path(a,b)
        assert.ok(path.length)
        let last=a
        for(const p of path) {
          assert.ok(nav.direct(last,p))
          last=p
        }
        assert.ok(distance(last,b)<1.6)
      }
    }
    for (let i=0;i<11;i++) {
      const [x,z]=startPad(world.botSpawns,actors)
      assert.ok(actors.every(a=>distance(a.pos,{x,z})>3))
      const actor={pos:{x,z}}
      faceLane(actor,world)
      assert.ok(-x*Math.sin(actor.yaw)-z*Math.cos(actor.yaw)<0)
      actors.push(actor)
    }
  })
}
test('Both decks have two walkable approaches and a blocked side',()=>{
  const nav=new Navigation(asWorld(fields.ridge))
  for(const x of [-20,20]) {
    assert.equal(nav.height(x,0),3.2)
    for(const sign of [-1,1])assert.ok(nav.direct({x,z:sign*17},{x,z:0}))
    assert.ok(!nav.direct({x:x-4,z:0},{x,z:0}))
  }
})

test('Bot sensors distinguish hidden shooters, bad angles, teammates and spawn shields',()=>{
  const pos=(x,z)=>new Vector3(x,0,z)
  const b={index:0,mpLocalTeam:0,alive:true,pos:pos(0,0),crouch:0,yaw:0,hp:100,shield:100}
  const mate={...b,pos:pos(0,-3)}
  const hostile={...b,mpLocalTeam:1,pos:pos(0,-14)}
  const player={...b,pos:pos(2,-5)}
  const g={mpMode:'tdm',roundTime:1,player,bots:[b,hostile,mate],mpLocalSim:true,localBotSees:()=>false}
  resetPlan(b,0)
  reportShot(g,hostile)
  const scan=()=>{g.roundTime+=.25;return selectEnemy(g,b,()=>1.5)}
  assert.equal(scan(),null)
  assert.ok(b._plan.noise)
  g.localBotSees=()=>true
  hostile.spawnProtect=.4
  assert.equal(scan(),null)
  hostile.spawnProtect=0
  hostile.pos.z=16
  assert.equal(scan(),null)
  hostile.pos.z=-16
  assert.equal(scan(),hostile)
  g.localBotSees=()=>false
  hostile.pos.z=-22
  assert.equal(scan(),null)
  assert.equal(b._plan.last.z,-16)
  g.mpMode='ffa';g.localBotSees=()=>true
  assert.equal(scan(),mate)
})

test('Ballistics preserve measured aim error on the exact view ray',()=>{
  const b={pitch:0,yaw:-Math.atan(.1),pos:new Vector3(0,0,0),crouch:0}
  const aim=new Vector3(.10,0,-1).normalize()
  const expected=aim.clone().multiplyScalar(12).setY(1.62)
  const result=eyeOf(b,()=>1.62).addScaledVector(sightLine(b,new Vector3()),12)
  assert.ok(result.distanceTo(expected)<1e-8)
})
