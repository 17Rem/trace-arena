"""Check cadence, zoom, distance and damage with page-local input and a virtual clock."""
import argparse
import json
import math
from pathlib import Path
from lab import fresh,ROOT,STANDALONE,snapshot
from verify_arsenal import rig

SPEEDS={'vx9':.80,'tr9':.80,'kx4':.60,'rk9':.60,'p9':1,'sg12':.80,'sr50':.35,'cr7':.50}
# Body and head damage at the surface of a stationary target.
HITS={
    'vx9':{15:(12,18),25:(10.5,15.8),35:(9,13.5),50:(9,13.5)},
    'tr9':{20:(16,24),30:(14.4,21.6),40:(12.8,19.2),50:(12.8,19.2)},
    'kx4':{50:(13,26)},'rk9':{50:(20,40)},'p9':{50:(45,80)},'sr50':{50:(75,225)}
}

SWAPS="""()=>{
  const g=__rangeGame,h=1000/240,tick=()=>step8(h,false),now=()=>performance.now()
  g.audio.enabled=false
  const seq=[]
  for(const [a,b] of [
    ['vx9','tr9'],['tr9','vx9'],['kx4','rk9'],['rk9','kx4'],['vx9','kx4'],['kx4','vx9'],
    ['sg12','sg12'],['sr50','sr50'],['sg12','kx4'],['sr50','kx4']]){
    for(const ads of [false,true]){
      gun8(a);g.slots=[a,b];g.resetAmmo()
      if(ads){mouse8(true,2);step8(290,false)}
      const start=now();key8('Digit2')
      let lower,ready,full
      for(let i=0;i<360;i++){
        if(lower===undefined && g.activeSlot===1)lower=now()
        if(g.activeSlot===1 && g.switchCd===0 && !g.gun.swapping()) {
          if(ready===undefined){
            ready=now()
            if(g.aiming || g.gun.ads>0)throw Error('Inherited ADS after '+a+' to '+b)
            if(b!=='sr50' && b!=='sg12'){
              mouse8(true);mouse8(false)
              if(g.stats.shots!==1 || g.settings.weapon!==b)throw Error('Cannot fire '+b+' after '+a)
            }
          }
          if(!ads || g.gun.ads>.9999){full=now();break}
          if(!g.aiming){mouse8(false,2);mouse8(true,2)}
        }
        tick()
      }
      mouse8(false,2)
      seq.push({a,b,ads,lower:Math.round(lower-start),ready:Math.round(ready-start),full:Math.round(full-start)})
      step8(320,false)
    }
  }
  return seq
}"""

DUALS="""()=>{
  const g=__rangeGame,b=g.bots[0],f=g.feel,P=g.player,h=1000/240, now=()=>performance.now(),shots=f.onShot.bind(f)
  const tick=()=>step8(h,false)
  const level=()=>{P.pitch=Math.atan2(1.05-g.camera.position.y,4)-f.pitch;P.yaw=-f.yaw}
  let log=[]
  const rows=[]
  f.onShot=(w,ads,...rest)=>{
      const r=shots(w,ads,...rest)
      log.push({t:now(),gun:w.id,slot:g.activeSlot,ads,zoom:g.gun.ads,spread:r.spread})
      return r
  }
  for(const before of ['sr50','sg12','p9']){
    for(const play of ['same','switch','scoped']){
      gun8(before,4,false,100,100)
      g.slots=[before,before];g.resetAmmo()
      mouse8(true,2);step8(300,false);level();tick()
      log=[];const start=now()
      mouse8(true);tick();mouse8(false)
      const amber=!!document.querySelector('.wslot.cycling')
      if(play!=='same'){
        key8('Digit2');mouse8(false,2)
        while((g.activeSlot!==1||g.switchCd>0||g.gun.swapping()) && now()-start<1800){level();tick()}
        mouse8(true,2);level();tick()
        if(play==='scoped')while(g.gun.ads<.999 && now()-start<1800){level();tick()}
      }
      while(log.length<2 && now()-start<2350){
         level();mouse8(true);tick();mouse8(false);tick()
      }
      mouse8(false,2)
      rows.push({before,play,log,amber,mag:g.ammo[before].mag,stowed:g._slotMagSave?.[0]?.mag,
        ms:+(log[1]?.t-log[0]?.t).toFixed(2),head:g.stats.heads,damage:g.stats.dmg,killed:!b.alive})
      step8(3300,false)
    }
  }
  f.onShot=shots
  return rows
}"""

INTERRUPTS="""()=>{
 const g=__rangeGame,feed=g.feel.onShot.bind(g.feel),now=()=>performance.now()
 const shots=[],samples=[]
 g.feel.onShot=(w,ads,...args)=>{
   shots.push({at:now(),id:w.id,slot:g.activeSlot})
   return feed(w,ads,...args)
 }
 for(const a of ['sr50','sg12'])for(const action of ['knife','reload','different']){
    gun8(a,4,false,0,1000);g.slots=[a,action==='different'?'kx4':a];g.resetAmmo()
    shots.length=0
    // Shoot into empty space first. A miss should still start the cycle.
    g.player.yaw=Math.PI/2;step8(44,false)
    mouse8(true);mouse8(false);step8(9,false)
    const missed=g.stats.hits===0
    if(action==='knife'){key8('Digit3');step8(352,false)}
    if(action==='reload'){key8('KeyR');step8(23,false)}
    key8('Digit2')
    while(shots.length===1 && now()-shots[0].at<1800){
      mouse8(true);step8(4,false);mouse8(false);step8(4,false)
    }
    samples.push({a,action,missed,next:shots[1]?.id,slot:shots[1]?.slot,elapsed:shots[1]?.at-shots[0]?.at})
    step8(350,false)
 }
 g.feel.onShot=feed
 return samples
}"""

STRAFE="""ids=>{
 const g=__rangeGame,event=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyD',bubbles:true}))
 const speeds={}
 for(const id of ids){
   gun8(id);mouse8(true,2)
   event('keydown');step8(620,false)
   speeds[id]=g.player.speed
   event('keyup');mouse8(false,2);step8(890,false)
 }
 return speeds
}"""

ZOOM="""()=>{
 const g=__rangeGame,feed=g.feel.onShot.bind(g.feel)
 let rows=[],hit
 g.feel.onShot=(w,ads,...rest)=>{
   const shot=feed(w,ads,...rest)
   hit={scope:g.gun.ads,spread:shot.spread}
   return shot
 }
 for(const ms of [0,38,75,105,160]){
    gun8('sr50',4,false,0,1000)
    mouse8(true,2)
    if(ms)step8(ms,false)
    hit=null
    mouse8(true);mouse8(false);mouse8(false,2)
    rows.push({ms,...hit})
    step8(200,false)
 }
 g.feel.onShot=feed
 return rows
}"""

# Bypass intervening map cover only for this distance probe. Keep the actual
# hit shapes, fire input and damage paths. Inspect health before advancing time.
DISTANCE="""()=>{
 const g=__rangeGame,b=g.bots[0],p=g.player,rows=[],wall=g.segWorld,rand=Math.random
 const onHit=g.onBotHit.bind(g)
 let metres=[],hits=[]
 g.onBotHit=(...event)=>{
    metres.push(event[1].point.distanceTo(g.camera.position))
    hits.push(event[3])
    return onHit(...event)
 }
 g.settings.sound=false
 try{
   for(const [id,distances] of Object.entries({vx9:[15,25,35,50],tr9:[20,30,40,50],kx4:[50],rk9:[50],p9:[50],sr50:[50],sg12:[3,7,10,12,18,21]})){
    for(const d of distances){
     for(const head of (id==='sg12'?[false]:[false,true])){
       const y=head?1.6:1.05,dist=d+(head?.13:.16)
       gun8(id,dist,head,0,1000)
       p.pitch=Math.atan2(y-g.camera.position.y,dist)
       mouse8(true,2);step8(300,false)
       b.yaw=Math.PI;b.pos.set(0,0,16-dist);b._updateSpheres()
       g.segWorld=()=>null;Math.random=()=>0
       metres=[];hits=[]
       mouse8(true);mouse8(false)
       const dealt=1000-b.hp
       b.setWeaponModel(id);b.fireWeapon=id
       p.shield=0;p.hp=p.maxHp=1000;p.spawnProtect=0
       const start=b.pos.clone().setY(1.62)
       const dir=p.pos.clone().setY(y).sub(start).normalize()
       g.onEnemyShot(b,start,dir,({vx9:12,tr9:16,kx4:13,rk9:20,p9:45,sr50:75,sg12:16})[id],id,false,p)
       rows.push({id,d,head,dealt,received:1000-p.hp,hits,metres,shots:g.stats.shots,heads:g.stats.heads})
       g.segWorld=wall;Math.random=rand
       mouse8(false,2);step8(310,false)
     }
    }
   }
 }finally{g.segWorld=wall;Math.random=rand;g.onBotHit=onHit}
 return rows
}"""

BURSTS="""()=>{
 const g=__rangeGame,p=g.player,b=g.bots[0],kills=[]
 const hit=g.onBotHit.bind(g)
 let log=[]
 g.onBotHit=(...args)=>{
   log.push([performance.now(),args[3]])
   return hit(...args)
 }
 try{
   // Use the normal input and recoil paths at close range. Keep all impacts
   // within the chosen hit zone with no manual aim correction between shots.
   for(const id of ['vx9','tr9','kx4','rk9'])for(const head of [false,true]){
     const dist=head?2.25:4
     gun8(id,dist,head,100,100)
     p.pitch=Math.atan2((head?1.59:1.04)-g.camera.position.y,dist)
     mouse8(true,2);step8(370,false)
     log=[]
     mouse8(true)
     for(let i=0;b.alive&&i<360;i++)step8(4,false)
     mouse8(false);mouse8(false,2)
     kills.push({id,head,dead:!b.alive,shots:g.stats.shots,heads:g.stats.heads,
       ms:log.at(-1)?.[0]-log[0]?.[0],damage:log.map(r=>r[1])})
     step8(400,false)
   }
   gun8('vx9',4,false,100,100)
   mouse8(true,2);step8(330,false)
   const label=()=>document.getElementById('w-res').textContent
   log=[]
   mouse8(true);step8(190,false)
   const primed=label()
   step8(120,false)
   const bonus=[label(),b.shield,log.map(r=>r[1])]
   b.pos.x=4;b._updateSpheres();step8(60,false)
   const miss=[label(),g.stats.shots,g.stats.hits]
   b.pos.x=0;b._updateSpheres();step8(60,false)
   const restart=[label(),log.at(-1)[1]]
   mouse8(false);step8(185,false)
   const idle=label()
   mouse8(false,2);step8(280,false)
   // Independent incoming rays must obey the same rule as the player's.
   p.spawnProtect=0;p.hp=p.shield=100
   b.setWeaponModel('vx9');b.fireWeapon='vx9'
   const start=b.pos.clone().setY(1.62)
   const dir=p.pos.clone().setY(1.05).sub(start).normalize()
   const armor=[]
   for(let i=0;i<6;i++){
     g.onEnemyShot(b,start,dir,12,'vx9',false,p)
     armor.push(p.shield)
     step8(59,false)
   }
   return {kills,primed,bonus,miss,restart,idle,armor}
 }finally{g.onBotHit=hit}
}"""

def check_bursts(r):
    # First-to-lethal timing excludes the wait until the trigger is pressed.
    expected={'vx9':(15,11,1020),'tr9':(13,9,720),'kx4':(16,8,900),'rk9':(10,5,620)}
    for k in r['kills']:
        n=expected[k['id']][int(k['head'])]
        assert k['dead'] and k['shots']==len(k['damage'])==n and k['heads']==n*int(k['head']),k
        assert abs(k['ms']-(n-1)*60000/expected[k['id']][2])<=4.01,k
        if k['id']=='vx9':
            assert k['damage']==[18 if k['head'] else 12]*4+[21 if k['head'] else 14]*(n-4),k
    assert r['primed']=='增伤就绪' and r['bonus']==['增伤中',24,[12]*4+[14]*2],r
    assert r['miss']==['连中增伤',7,6] and r['restart']==['连中 1/4',12],r
    assert r['idle']=='连中增伤' and r['armor']==[88,76,64,52,38,24],r
    print('Close-range 100 HP + 100 shield, player / bot streak, miss and timeout passed.',flush=True)

DECIMALS="""()=>{
 const g=__rangeGame,b=g.bots[0],p=g.player,cases=[]
 for(const a of [b,p]){
    for(const shield of [100,0]){
       a.hp=100;a.shield=shield;a.alive=true
       for(let i=0;i<8;i++)a.damage(11.1,false)
       const before=[a.hp,a.shield]
       const {broke}=a.damage(11.2,false)
       cases.push({actor:a===p?'self':'bot',shield,before,after:[a.hp,a.shield],alive:a.alive,broke})
    }
 }
 return cases
}"""


LOADOUT="""()=>{
  const g=__rangeGame,p=g.player,b=g.bots[0],pose=()=>[g.gun.current,g.aiming,g.gun.ads]
  if(!p.alive)throw Error('Swap checks need a live player')
  const ads=[],kills=[],snipe=[]
  for(const mode of ['hold','toggle'])for(const start of [1,3,13]){
    g.settings.aimMode=mode
    gun8('kx4',4,false,0,1000)
    g.ammo.kx4.mag=start
    const press=()=>{mouse8(true,2);if(mode==='toggle')mouse8(false,2)}
    press();step8(340,false);mouse8(true);step8(74,false);mouse8(false)
    key8('Digit2');step8(950,false)
    const after=pose()
    if(mode==='hold')mouse8(false,2)
    press();step8(350,false)
    ads.push({mode,start,after,again:pose()})
    if(mode==='hold')mouse8(false,2)
    else if(g.aiming)press()
    step8(330,false)
  }
  g.settings.aimMode='hold'
  // The previous look must not survive a swap. An intentional second
  // click while the first model is lowering should still be honoured.
  gun8('kx4');mouse8(true,2);step8(350,false);key8('Digit2')
  step8(30,false);mouse8(false,2);mouse8(true,2);step8(920,false)
  const early=pose();mouse8(false,2);step8(300,false)
  for(const [id,other,slot] of [['kx4','vx9',0],['vx9','kx4',1],['kx4','kx4',1],['kx4','kx4',0]]){
    gun8(id,4,false,0,10)
    g.slots=slot?[other,id]:[id,other]
    g.activeSlot=slot;g.resetAmmo();g.renderSlotHud()
    if(other===id)g._slotMagSave[1-slot]={mag:0,reserve:50}
    const clip=()=>other===id?g._slotMagSave[1-slot]:g.ammo[other]
    clip().mag=slot?0:1;g.ammo[id].mag=7;p.shield=slot?11:100;p.hp=67
    mouse8(true,2);step8(330,false)
    const stowed=g.hud.el.wSlots.children[1-slot]
    if(!stowed.classList.contains('loading'))throw Error('Expected a pending stow job')
    mouse8(true);mouse8(false)
    const row={id,other,slot,active:g.ammo[id].mag,mag:clip().mag,hp:p.hp,shield:p.shield,killed:!b.alive,
      hud:+stowed.dataset.mag,pending:!!g._stowed[1-slot],label:document.getElementById('armor-return').textContent}
    key8(slot?'Digit1':'Digit2');mouse8(false,2);step8(760,false)
    row.drawn=g.ammo[other].mag;row.after=g.activeSlot
    kills.push(row)
  }
  // Start from full purple armour, re-centre between bolt cycles and
  // record actual damage and the number of shots needed for a kill.
  for(const head of [false,true]){
    gun8('sr50',8,head,100,100)
    mouse8(true,2);step8(470,false)
    const shots=[]
    for(let i=0;i<3&&b.alive;i++){
      p.pitch=Math.atan2((head?1.6:1.05)-g.camera.position.y,8)-g.feel.pitch
      p.yaw=-g.feel.yaw
      step8(16,false);mouse8(true);step8(8,false);mouse8(false)
      shots.push([b.alive,Math.max(0,b.hp)+b.shield,g.stats.hits,g.stats.dmg])
      if(b.alive)step8(1450,false)
    }
    snipe.push(shots)
    mouse8(false,2);step8(330,false)
  }
  return {ads,early,kills,snipe}
}"""


def check_loadout(result):
    for r in result['ads']:
        assert r['after']==['vx9',False,0] and r['again']==['vx9',True,1],r
    assert result['early']==['vx9',True,1],result
    for r in result['kills']:
        cap=30 if r['other']=='kx4' else 27
        assert r['killed'] and not r['pending'] and r['active']==6,r
        assert r['hp']==67 and r['shield']==100 and r['after']==1-r['slot'],r
        assert r['drawn']==r['mag']==r['hud']==cap,r
        assert str(2-r['slot'])+' 号枪已装填' in r['label'],r
    assert result['snipe']==[[[True,125,1,75],[True,50,2,150],[False,0,3,225]],[[False,0,1,225]]],result['snipe']
    print('Swaps reset held and toggled ADS. Both slots, duplicate magazines and purple-armour kill thresholds OK.')


def check_sheet(p,out):
    p.click('#menu-weapon-data')
    slider=p.locator('#catalog-metres')
    for gun,metres,body,head,dps in [
        ('vx9',25,10.5,15.8,178.5),('vx9',30,9.8,14.6,166.6),
        ('tr9',30,14.4,21.6,172.8),('sg12',18,32,32,43.73)
    ]:
        p.click('[data-catalogweapon='+gun+']')
        slider.fill(str(metres))
        assert p.inner_text('.data-distance output')==str(metres)+' 米'
        assert [float(n) for n in p.locator('.data-row strong').all_text_contents()[:3]]==[head,body,body]
        assert float(p.locator('#weapon-summary strong').first.inner_text())==dps
        snapshot(p,out,gun+'-'+str(metres))
    p.click('[data-catalogweapon=sr50]')
    assert slider.count()==0 and '35%' in p.inner_text('.data-ads')
    p.click('[data-catalogweapon=vx9]')
    assert slider.input_value()=='18'
    preview=p.locator('.data-streak')
    assert preview.get_attribute('aria-pressed')=='false'
    preview.click()
    for metres,body,head,dps in [(15,14,21,238),(20,11.3,16.9,192.1),(30,9.8,14.6,166.6)]:
        slider.fill(str(metres))
        assert [float(v) for v in p.locator('.data-row strong').all_text_contents()[:3]]==[head,body,body]
        assert float(p.locator('#weapon-summary strong').first.inner_text())==dps
    slider.fill('5')
    preview.click()
    assert p.locator('#weapon-summary strong').first.inner_text()=='204'
    p.click('[data-catalogweapon=rk9]')
    assert preview.count()==0 and p.locator('#weapon-summary strong').first.inner_text()=='206.67'
    p.click('#catalog-pop .pop-close')


def check_swaps(data):
    for sample in data['swaps']:
        a,b,aimed=sample['a'],sample['b'],sample['ads']
        lower=({'sr50':140,'kx4':120,'rk9':120}.get(a,100) if aimed else 0)
        base=500 if a==b=='sg12' else 340
        assert abs(sample['lower']-lower)<10,sample
        assert abs(sample['ready']-lower-base)<10,sample
        assert sample['full']>=sample['ready'],sample
    for r in data['duals']:
        gun=r['before']
        period=60000/({'sr50':46,'sg12':82,'p9':168}[gun])
        swapped=r['play']!='same'
        cap={'sr50':5,'sg12':7,'p9':8}[gun]
        assert len(r['log'])==2 and [s['slot'] for s in r['log']]==[0,int(swapped)],r
        assert r['mag']==cap-2+int(swapped) and (not swapped or r['stowed']==cap-1+int(r['killed'])),r
        assert r['amber']==(gun!='p9'),r
        assert not r['head'] and r['killed']==(gun=='sg12'),r
        if gun=='sr50':assert r['damage']==150,r
        assert period<=r['ms']<=period+215,r
        if gun!='p9' and r['play']!='scoped':
            assert r['ms']<period+15,r
        if r['play']=='scoped':
            assert r['log'][1]['zoom']>=.999,r
    for r in data['interrupts']:
        assert r['missed'] and r['slot']==1,r
        if r['action']=='different':
            assert r['next']=='kx4' and 340<=r['elapsed']<=370,r
        else:
            interval=60000/(46 if r['a']=='sr50' else 82)
            assert r['next']==r['a'] and interval<=r['elapsed']<interval+15,r
    print('Dual trigger gaps (ms)',[(x['before'],x['play'],x['ms']) for x in data['duals']],flush=True)


def check_hits(data):
    assert len(data['distances'])==2*sum(map(len,HITS.values()))+6
    for r in data['distances']:
        assert r['shots']==1 and r['heads']==int(r['head']),r
        if r['id']=='sg12':
            assert len(r['hits'])=={3:8,7:8,10:4,12:4,18:2,21:2}[r['d']],r
            assert math.isclose(r['dealt'],sum(r['hits']),abs_tol=.001),r
            assert r['dealt']<={3:128,7:128,10:51,12:43,18:8,21:8}[r['d']]+.001,r
            assert math.isclose(r['received'],{3:16,7:16,10:12.7,12:10.5,18:4,21:4}[r['d']],abs_tol=.001),r
        else:
            expected=HITS[r['id']][r['d']][int(r['head'])]
            assert abs(r['metres'][0]-r['d'])<.02,r
            for name in ['dealt','received']:
                assert math.isclose(r[name],expected,abs_tol=.001),r
    for r in data['decimals']:
        assert r['alive']==r['broke']==bool(r['shield']),r
        assert r['after']==[r['shield'],0],r
    for gun,scale in SPEEDS.items():
        assert math.isclose(data['speeds'][gun],5.2*scale,abs_tol=.002)
    cones=[s['spread'] for s in data['zoom']]
    assert 4.5==cones[0]>cones[1]>cones[2]>cones[3]>cones[4]==.012,cones
    print('Instant hits at 3–50 m, decimal damage, eight ADS speeds and zoom cone OK',flush=True)


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--source',type=Path,default=STANDALONE)
    ap.add_argument('--channel',choices=['msedge','chrome'],default='msedge')
    args=ap.parse_args()
    out=ROOT/'output/balance'/(args.source.stem+'-'+args.channel)
    out.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,args.source,seed=391) as p:
        check_sheet(p,out)
        rig(p,1)
        data={'swaps':p.evaluate(SWAPS),'duals':p.evaluate(DUALS),'speeds':p.evaluate(STRAFE,list(SPEEDS)),
              'interrupts':p.evaluate(INTERRUPTS),'zoom':p.evaluate(ZOOM),'distances':p.evaluate(DISTANCE),
              'bursts':p.evaluate(BURSTS),'loadout':p.evaluate(LOADOUT),'decimals':p.evaluate(DECIMALS)}
        (out/'metrics.json').write_text(json.dumps(data,indent=2),'utf8')
        check_swaps(data)
        check_hits(data)
        check_bursts(data['bursts'])
        check_loadout(data['loadout'])


if __name__=='__main__':
    main()
