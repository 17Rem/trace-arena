import assert from 'node:assert/strict'
import test from 'node:test'
import {rewardKill} from './combat.mjs'
import {deadeye,duelDamage,trigger,matchWeapon,pulseKick,reloadWork,reloadDelay,loadedRounds,leverPhase} from './deadeye.mjs'
import {existsSync,readFileSync} from 'node:fs'
import {decodeGuns,duelFrames,duelShot,fireVoice,previewGun} from './deadeye-sound.mjs'
import {gunState,recordRay} from './lens.mjs'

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

test('Replay events retain alternate fire without storing the whole weapon',()=>{
  let event
  const g={mpLocalSim:true,duelMode:true,mp:{},settings:{},kcHistory:{event:(type,e)=>{event=e}}}
  const ray={x:0,y:0,z:1,distanceTo:()=>3}
  for(const [id,style,want] of [
    ['kx4',{},'kx4'],['p9',{},'p9'],['p9',{fan:true},'fan'],
    ['rk9',{scoped:true},'rk9'],['sr50',{scoped:false},'burst'],['sr50',{scoped:true},'sr50']
  ]){
    g.settings.weapon=id
    assert.equal(fireVoice(id,style),want)
    recordRay(g,null,ray,ray,ray,null,style)
    assert.equal(fireVoice(event.weapon,event.fireStyle),want)
    assert.deepEqual(Object.keys(event.fireStyle).sort(),['fan','scoped'])
  }
  assert.equal(fireVoice('vx9'),null)
  assert.equal(fireVoice('burst'),null)
})

function fakeKit(){
  const plays=[]
  const duelBank=Object.fromEntries(['kx4','rk9','p9','sr50','fan','burst'].map(name=>
    [name,{buffers:[0,1,2].map(i=>({name,i,duration:.2})),local:0,remote:0}]))
  return {plays,duelBank,init(){},localVolume:1,ctx:{},enabled:true,master:{gain:{value:1}},
    _sample(buf,opts){plays.push({...buf,...opts})}}
}

test('Auditioning follows the local fader and does not switch modes or consume live variants',()=>{
  const k=fakeKit()
  assert.equal(duelShot(k,'kx4',1),false)
  for(const [id,names] of [['kx4',Array(6).fill('kx4')],['p9',['p9',...Array(6).fill('fan')]],
     ['rk9',['rk9','rk9']],['sr50',['burst','burst','burst','burst','sr50']]]){
    k.plays.length=0
    const length=previewGun(k,id,.83)
    assert.deepEqual(k.plays.map(x=>x.name),names)
    assert(k.plays.every((x,i)=>x.group==='duel-demo'&&(!i||x.when>k.plays[i-1].when)))
    assert(length>k.plays.at(-1).when)
    assert.equal(k.duelMode,undefined)
    assert.equal(k.duelBank[id].local,0)
  }
  k.plays.length=0
  k.localVolume=0
  assert.equal(previewGun(k,'p9',.83),0)
  k.localVolume=1
  k.enabled=false
  assert.equal(previewGun(k,'kx4',.83),0)
  k.enabled=true;k.master.gain.value=0
  assert.equal(previewGun(k,'sr50',.83),0)
  assert.equal(k.plays.length,0)
})

test('Each trigger uses one source. Near, distant and alternate fire rotate independently',()=>{
  const k=fakeKit()
  k.duelMode=true
  for(const pos of [null,{},null,null,{},null])duelShot(k,'p9',.9,null,pos)
  assert.deepEqual(k.plays.map(x=>x.i),[0,0,1,2,1,0])
  assert(k.plays.every(x=>x.shaped&&!x.group))
  assert(k.plays[1].lowpass>0&&!k.plays[0].lowpass)
  assert(duelShot(k,'p9',.9,{fan:true}))
  assert.equal(k.plays.at(-1).name,'fan')
  assert.equal(k.plays.at(-1).i,0)
  k.duelMode=false
  assert.equal(duelShot(k,'p9',.9),false)
  assert.equal(k.plays.length,7)
})

test('All 18 gun takes have immediate, distinct attacks, short fades, headroom and no DC',t=>{
  const file=new URL('./foley/duel.wav',import.meta.url)
  if(!existsSync(file))return t.skip('Optional local gun bank')
  const ctx={createBuffer(ch,n,rate){
    assert.equal(ch,1)
    assert.equal(rate,24000)
    const data=new Float32Array(n)
    return {getChannelData:()=>data,copyToChannel:x=>data.set(x)}
  }}
  const raw=readFileSync(file).subarray(44)
  assert.equal(raw.length,duelFrames*2)
  const bank=decodeGuns(ctx,raw.toString('base64'))
  const attacks=new Set()
  for(const {buffers} of Object.values(bank)){
    assert.equal(buffers.length,3)
    for(const buffer of buffers){
      const data=buffer.getChannelData(0)
      assert.equal(data[0],0)
      assert.equal(data.at(-1),0)
      let peak=0,sum=0
      for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v}
      assert(peak>.75&&peak<.99)
      assert(Math.abs(sum/data.length)<.002)
      assert(data.subarray(0,120).some(x=>Math.abs(x)>.3))
      assert(data.subarray(-24).every(x=>Math.abs(x)<.01))
      attacks.add(data.slice(8,128).join())
    }
  }
  assert.equal(attacks.size,18)
  assert.throws(()=>decodeGuns(ctx,raw.subarray(2).toString('base64')),/Invalid Deadeye/)
})
