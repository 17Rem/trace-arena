"""End-to-end weapon tests on the standalone file or a byte-identical public release.
Every interaction is a synthetic event sent to a disposable browser page.
"""
import argparse, json, math
from hashlib import sha256
from lab import ROOT, STANDALONE, ready, play, snapshot
import verify_targets as targets
from verify_targets import session
from verify_phone import tap, Hands, hit

GUNS='vx9 tr9 kx4 rk9 p9 sg12 sr50 cr7'.split()
NAMES='骤雨 青弧 止水 破军 点墨 惊雷 望月 亡妻'.split()
BODY=[12,16,13,20,45,128,110,120]

# Pause the live gameplay clock only inside the page. Run the actual input,
# weapon, hit, animation and rendering code at a controlled cadence.
RIG="""()=>{
 const g=__rangeGame,P=g.player,canvas=document.getElementById('range-canvas')
 const advance=g.updatePlaying.bind(g)
 const bot=g.bots[0]
 let now=performance.now()
 Object.defineProperty(performance,'now',{value:()=>now,configurable:true})
 g.updatePlaying=()=>{}
 g.abilityWorld.clearAll()
 g.settings.gfx.shells=true
 g.settings.hitmarker=true
 const pick=g.audio._pick.bind(g.audio)
 window.impactSounds=[]
 g.audio._pick=key=>{
   if(['hitShield','hitFlesh','break','head'].includes(key))impactSounds.push(key)
   return pick(key)
 }
 const after=g.effects.ejectShell.bind(g.effects)
 window.ejects=0
 g.effects.ejectShell=(...args)=>{window.ejects++;return after(...args)}
 if(bot){bot.ability=null;bot.update=()=>{};bot.spawnProtect=0}
 window.step8=(ms,draw=true)=>{
   let n=Math.max(1,Math.ceil(ms/8.34)),dt=ms/n/1000
   for(let i=0;i<n;i++){g._time+=dt;now+=dt*1000;advance(dt,now)}
   if(draw)g.render()
 }
 window.mouse8=(down,button=0)=>canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{bubbles:true,cancelable:true,button,buttons:down?(button?2:1):0}))
 window.key8=code=>{
   for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}))
 }
 window.gun8=(id,dist=3.8,head=false,shield=125,hp=100)=>{
   g.cancelReload();g.stopCrBeam();g.aiming=g._aimDown=false
   g.slots=[id,id==='kx4'?'vx9':'kx4'];g.activeSlot=0;g.setWeapon(id,true)
   g.resetAmmo();g.feel.reset();g.cr7CdUntil=0;g.switchCd=0
   if(bot){
      bot.hp=bot.maxHp=hp;bot.shield=bot.maxShield=shield;bot.alive=true;bot.crouch=0;bot.plateT=0
      bot.pos.set(0,0,16-dist);bot._updateSpheres();bot.group.position.copy(bot.pos);bot.model.rotation.y=Math.PI
   }
   P.pos.set(0,0,16);P.yaw=0;P.pitch=0;P.spawnProtect=0
   // Independent shots must be outside the HUD's 1.4 s accumulation window.
   step8(bot?1510:720,false);g.feel.reset()
   P.pitch=bot?Math.atan2((head?1.65:1.10)-g.camera.position.y,dist):0
   step8(110)
   Object.assign(g.stats,{shots:0,hits:0,heads:0,dmg:0})
   window.ejects=0
   impactSounds.length=0
   return info8()
 }
 window.info8=()=>{
   const id=g.gun.current,m=g.gun.guns[id],rev=m.userData.revolver
   const hit=document.getElementById('hitmark')
   return {id,active:g.settings.weapon,mag:g.ammo[id]?.mag,display:m.userData.display?.value,
        damageLabel:document.querySelector('.dmg-num')?.textContent,
        ads:g.gun.ads,aim:g.aiming,shots:g.stats.shots,hits:g.stats.hits,heads:g.stats.heads,dmg:g.stats.dmg,
        align:[g.feel.pitch*180/Math.PI,g.feel.yaw*180/Math.PI,g.gun._mz.x],
        latch:g.feel.semiLatch,refresh:g.feel.nextDue-now,ejects:window.ejects,reload:g.reloading,rt:g.gun.reloadT,
        drum:rev?[rev.index,rev.pivot.rotation.z,rev.axis.rotation.z,rev.load.visible,rev.rounds.visible]:null,
        hit:[hit.className,getComputedStyle(hit.querySelector('i')).backgroundColor],
        sounds:impactSounds.slice(),digits:[...document.querySelectorAll('#dmg-layer :is(.dmg-num,.dmg-float)')].map(el=>
          [el.classList[0],el.textContent,getComputedStyle(el).color,getComputedStyle(el,'::after').content]),
        alive:bot?.alive,shield:bot?.shield,hp:bot?.hp}
 }
}"""

def rig(p,bots=0):
    play(p,'court',bots,'ffa',37)
    p.wait_for_function('Object.values(__rangeGame.audio.samples||{}).flat().length===68')
    p.evaluate(RIG)

def action(p,code):
    return p.evaluate('()=>{'+code+';return info8()}')

def reload_page(p):
    p.reload(wait_until='domcontentloaded')
    ready(p)

def loadout(p,out):
    p.evaluate("""()=>{
      const s=__rangeGame.settings
      localStorage.setItem('epex.offline.settings.v2',JSON.stringify({...s,slot1:'bp3',slot2:'uz7',weapon:'bp3',sens:4.63}))
      localStorage.setItem('trace.kit.ffa',JSON.stringify({guns:['ar77','sc7'],ability:'dome'}))
      localStorage.setItem('trace.kit.tdm',JSON.stringify({guns:['mk5','cr7'],ability:'dome'}))
    }""")
    reload_page(p)
    old=p.evaluate("()=>{const s=__rangeGame.settings;return [s.slot1,s.slot2,s.weapon,s.sens]}")
    assert old==['kx4','vx9','kx4',4.63],old
    for mode,guns,skill in [('ffa',['rk9','kx4'],'stim'),('tdm',['tr9','cr7'],'dome')]:
        p.click('#menu-solo-game')
        p.click('#sg-mode [data-v='+mode+']')
        p.click('#sg-start')
        p.wait_for_selector('#kit-deploy')
        p.wait_for_timeout(180)
        kit=p.evaluate('__rangeGame.armory.state()')
        assert kit['guns']==guns and kit['ability']==skill,kit
        assert p.locator('#kit-weapons button b').all_text_contents()==NAMES
        assert p.evaluate("Array.from(document.querySelectorAll('#kit-weapons img')).every(i=>i.naturalWidth===316)")
        p.click('[data-gun=p9]')
        text=p.inner_text('#kit-spec')
        assert '45' in text and '80' in text and '8 发' in text and '1× 红点' in text and '腰射无散布' in text,text
        snapshot(p,out,'loadout-'+mode)
        reload_page(p)
    p.click('#menu-weapon-data')
    assert p.locator('#catalog-weapon-list b').all_text_contents()==NAMES+['长刃']
    p.wait_for_selector('#catalog-preview')
    for gun in GUNS:
        p.click('[data-catalogweapon='+gun+']')
        assert p.evaluate('''id=>{
            const prev=__rangeGame._catalogPrev
            return prev.gunId===id&&prev.gun.userData.display.value>0&&prev.gun.name
        }''',gun)==NAMES[GUNS.index(gun)]
        if gun in ('cr7','p9'):snapshot(p,out,'catalog-'+gun)
    print('Legacy saves, visible thumbnails, names and all eight data previews OK',flush=True)
    p.evaluate("localStorage.clear()")
    reload_page(p)

def shots(p,out):
    rig(p,1)
    rows=[]
    for gun,expected in zip(GUNS,BODY):
        info=action(p,"gun8('"+gun+"',2.15);mouse8(true);step8("+('970' if gun=='cr7' else '22')+",false);mouse8(false);step8(60)")
        assert info['hits']==info['shots']==1 and info['heads']==0,info
        assert math.isclose(info['dmg'],expected) and info['mag']==info['display'],info
        assert info.get('damageLabel')==str(expected),info
        assert info['ejects']==(0 if gun in ('p9','cr7','tr9') else 1),info
        markers=info['hit']
        assert 'head' not in markers[0] and markers[1]=='rgb(255, 255, 255)',info
        rows.append(info)
    for scenario,head,shield,hp,ads in [
      ('body',0,100,100,False),('head',1,100,100,False),
      ('flesh-body',0,0,100,False),('flesh-head',1,0,100,False),
      ('body-break',0,30,100,True),('break',1,30,100,True),('kill',1,0,50,True)
    ]:
        before=action(p,f'gun8("p9",4,{head},{shield},{hp})')
        pose='mouse8(true,2);step8(460,false);' if ads else ''
        info=action(p,pose+'mouse8(true);step8(16,false);mouse8(false);step8(30)')
        assert info['shots']==info['hits']==1 and info['heads']==head,info
        assert info['dmg']==(80 if head else 45) and info['mag']==info['display']==7,info
        # A kill removes the floating total with the dead target's health bar.
        assert info.get('damageLabel')==(None if scenario=='kill' else str(info['dmg'])),info
        assert info['drum'][0]==(before['drum'][0]+1)%8 and not info['ejects'],info
        assert info['hit'][1]==('rgba(255, 49, 68, 0.82)' if head else 'rgb(255, 255, 255)'),info
        assert ('head' in info['hit'][0])==bool(head) and ('kill' in info['hit'][0])==(scenario=='kill'),info
        assert info['sounds']==[('break' if shield<=info['dmg'] else 'hitShield') if shield else 'hitFlesh'],info
        expected_color='rgb(255, 48, 56)' if head else 'rgb(255, 255, 255)'
        expected_types={'dmg-float'} if scenario=='kill' else {'dmg-float','dmg-num'}
        digits=[d for d in info['digits'] if d[1]==str(info['dmg'])]
        assert {d[0] for d in digits}==expected_types and all(d[2:]==[expected_color,'none'] for d in digits),info
        if scenario=='break':assert info['shield']==0 and info['hp']==50,info
        if scenario=='kill':assert not info['alive'],info
        snapshot(p,out,'actual-'+scenario)
        rows.append(info)
        action(p,'mouse8(false,2);step8(510)')
    # A head hit and a subsequent torso hit share a sum but retain their own float colours.
    info=action(p,"""gun8('p9',6,true,0,300);mouse8(true);step8(16,false);mouse8(false);step8(395,false)
        const g=__rangeGame;g.feel.reset()
        g.player.pitch=Math.atan2(1.1-g.camera.position.y,6)
        step8(15,false);mouse8(true);step8(16,false);mouse8(false);step8(15)""")
    assert info['sounds']==['hitFlesh','hitFlesh'] and info['heads']==1 and info['dmg']==125,info
    assert ['dmg-num','125','rgb(255, 255, 255)','none'] in info['digits'],info
    (out/'shots.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf8')
    print('All eight shooting paths and real unarmoured, armoured, break and kill feedback OK',flush=True)
    reload_page(p)

def motion(p,out):
    rig(p)
    # A long press and clicking early must leave the drum on a single step.
    initial=action(p,"gun8('p9');mouse8(true,2);step8(460)")
    assert initial['drum'][0]==0,initial
    first=action(p,'mouse8(true);step8(87)')
    assert first['mag']==first['display']==7 and first['drum'][0]==1,first
    assert .1<first['drum'][2]<math.pi/4,first
    recovered=action(p,'step8(288)')
    assert abs(recovered['align'][0])<.048 and abs(recovered['align'][2])<.002,recovered
    hold=action(p,'step8(330);mouse8(false);step8(20)')
    assert hold['shots']==1 and math.isclose(hold['drum'][2],math.pi/4),hold
    action(p,'mouse8(false,2);step8(360)')
    press='mouse8(true);step8(18,false);mouse8(false);step8(22,false);'
    second=action(p,press+'step8(125,false);'+press)
    assert second['shots']==2 and second['mag']==6,second
    action(p,'step8(430);key8("KeyR")')
    stages=[]
    for name,ms in [('opened',494),('extract',405),('load',326),('closed',890)]:
        stage=action(p,'step8('+str(ms)+')')
        stages.append(stage)
        snapshot(p,out,'reload-'+name)
    assert stages[0]['drum'][1]>1.3 and not stages[1]['drum'][-1],stages
    assert stages[2]['drum'][3] and stages[3]['drum'][1]==0,stages
    assert stages[3]['display']==stages[3]['mag']==8 and not stages[3]['reload'],stages
    # A cancelled reload must not freeze the clip indicator or moving parts.
    action(p,press+'step8(380);key8("KeyR");step8(663)')
    swap=action(p,'key8("Digit2");step8(654)')
    assert swap['id']=='kx4' and swap['mag']==swap['display']==30,swap
    stow=action(p,'step8(2700,false);key8("Digit1");step8(680)')
    assert stow['id']=='p9' and stow['mag']==stow['display']==8,stow
    assert stow['drum'][1]==0 and stow['drum'][3:]==[False,True],stow
    # Empty the drum at the rated cadence while holding ADS.
    action(p,'mouse8(true,2);step8(420)')
    sweep=[]
    for i in range(8):
        s=action(p,press)
        assert s['mag']==s['display']==7-i,s
        sweep.append(s)
        action(p,'step8(340,false)')
    dry=action(p,'step8(60)')
    assert dry['reload'] and not dry['ads'] and not dry['aim'] and dry['mag']==0,dry
    full=action(p,'mouse8(false,2);step8(2160)')
    assert full['mag']==full['display']==8 and not full['reload'],full
    (out/'revolver.json').write_text(json.dumps(dict(first=first,recovered=recovered,hold=hold,reload=stages,
      swap=swap,stow=stow,clip=sweep,dry=dry,ready=full),indent=2),'utf8')
    print('Eight shots, recovery, speedloader, partial interruption, stowed and automatic reload OK',flush=True)
    reload_page(p)

def etching(p,out):
    rig(p)
    results=[]
    for gun in ('sr50','cr7'):
        action(p,f"gun8('{gun}');mouse8(true,2);step8(525)")
        for blur in (True,False):
            shot=p.evaluate("""blur=>{
              const g=__rangeGame,r=g.renderer,gl=r.getContext()
              const m=g.gun.guns[g.gun.current].userData.dot
              g.settings.gfx.adsBlur=blur
              g.render()
              const hole=g._scopeHoleUV(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
              const x=width>>1,y=height>>1,bytes=new Uint8Array(4)
              const pick=(i,j)=>{
                gl.readPixels(x+i,y+j,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
                return Array.from(bytes.slice(0,3))
              }
              // Isolate native glass on a white card to count dashes and the
              // central clear zone without confusing map edges with etching.
              const previous=r.getClearColor(new m.material.color.constructor()).clone()
              const alpha=r.getClearAlpha()
              r.setClearColor(0xffffff,1);r.clear()
              g._drawScopeCross(m,hole)
              const core=pick(0,0),clear=pick(8,0)
              const axis=Array.from({length:88},(_,i)=>pick(i+11,0))
              const lines=axis.map(v=>Math.min(...v)<224)
              const gaps=lines.filter((ink,i)=>ink&&!lines[i+1]).length
              const cross=Array.from({length:11},(_,i)=>pick(14,i-5))
              const thickness=cross.filter(v=>Math.min(...v)<224).length
              const neutral=axis.every(v=>Math.max(...v)-Math.min(...v)<3)
              r.setClearColor(previous,alpha);g.render()
              return {width,height,blur,core,clear,neutral,gaps,thickness,centre:hole.center.toArray(),radius:hole.radius}
            }""",blur)
            assert all(abs(x-.5)<.001 for x in shot['centre']) and .38<shot['radius']<.46,shot
            assert min(shot['clear'])>250 and shot['core'][0]>shot['core'][1]+70,shot
            assert shot['neutral'] and 4<=shot['gaps']<=9 and 1<=shot['thickness']<=2,shot
            results.append(dict(id=gun,**shot))
        snapshot(p,out,'optic-'+gun)
        action(p,'mouse8(false,2);step8(420)')
    (out/'optics.json').write_text(json.dumps(results,indent=2),'utf8')
    print('Both optical paths use a thin neutral broken reticle, open centre and coloured point',flush=True)
    reload_page(p)

def phone(p,out):
    from verify_phone import size
    tap(p,'#menu-weapon-data')
    p.wait_for_function('!!__rangeGame._catalogPrev?.gun')
    hands=Hands(p)
    for w,h in [(390,844),(844,390),(568,320),(320,568)]:
        size(p,w,h)
        p.wait_for_function("""()=>{
          const prev=__rangeGame._catalogPrev,c=document.getElementById('catalog-preview')
          return c.clientWidth===prev.w&&c.clientHeight===prev.h&&prev.w>265&&prev.h>100
        }""")
        hit(p,'#catalog-pop .pop-close')
        hit(p,'#catalog-stats')
        hit(p,'#weapon-summary')
        dims=p.evaluate("""()=>{const c=document.getElementById('catalog-pop')
            return [c.clientWidth,c.scrollWidth,c.clientHeight,c.scrollHeight]}""")
        assert dims[0]+1>=dims[1] and dims[2]+1>=dims[3],(w,h,dims)
        label='phone-'+str(w)
        if w==390:
            tap(p,'[data-catalogweapon=vx9]')
            for expected in ['238','204']:
                tap(p,'.data-streak')
                assert p.locator('#weapon-summary strong').first.inner_text()==expected
            angle=p.evaluate('__rangeGame._catalogPrev.holder.rotation.y')
            hands.swipe(hit(p,'#catalog-preview'),92,0)
            delta=p.evaluate('__rangeGame._catalogPrev.holder.rotation.y')-angle
            assert .80<abs(delta)<1.45,delta
            item=p.locator('#catalog-weapon-list')
            # Real swipe in the vertically scrolling list after page rotation.
            rect=item.bounding_box()
            start=hands.offset((rect['x']+rect['width']/2,rect['y']+rect['height']/2),0,58)
            hands.swipe(start,0,-137)
            assert item.evaluate('s=>s.scrollTop>20')
            tap(p,'[data-catalogweapon=sg12]')
            assert p.evaluate('__rangeGame._catalogPrev.gunId==="sg12" && !__rangeGame.skinOf')
            assert '128' in p.inner_text('#catalog-stats')
            hands.swipe(hit(p,'#catalog-metres'),70,0)
            assert int(p.input_value('#catalog-metres'))>=25
            assert p.locator('.data-row strong').all_text_contents()[:3]==['32']*3
            hands.swipe(hit(p,'#catalog-metres'),-230,0)
            assert int(p.input_value('#catalog-metres'))<=7
            assert p.locator('.data-row strong').all_text_contents()[:3]==['128']*3
        if w==844:
            tap(p,'[data-catalogweapon=cr7]')
        p.screenshot(path=out/(label+'.jpg'),quality=94,scale='css')
    tap(p,'#catalog-pop .pop-close')
    assert not p.is_visible('#catalog-pop')
    print('Rotated phone weapon data, vertical scroll, model drag and resizing OK',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',choices=['chrome','msedge'],default='chrome')
    parser.add_argument('--public',action='store_true')
    parser.add_argument('--only',choices=['desktop','phone','all'],default='all')
    args=parser.parse_args()
    out=ROOT/'output/epex-v10'/(('public-' if args.public else '')+'arsenal-'+args.channel)
    out.mkdir(parents=True,exist_ok=True)
    targets.out=out
    if args.only!='phone':
        with session(args.channel,public=args.public) as p:
            loadout(p,out)
            shots(p,out)
            motion(p,out)
            etching(p,out)
    if args.only!='desktop':
        with session(args.channel,mobile=True,public=args.public) as p:
            phone(p,out)
    print('Passed',args.channel,'public' if args.public else 'offline',sha256(STANDALONE.read_bytes()).hexdigest())
