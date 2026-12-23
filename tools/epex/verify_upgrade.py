"""Browser-level regression suite for the single-file game. All inputs are synthetic."""
import argparse
import json
import math
from base64 import b64decode
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--channel", choices=("chrome","chromium","msedge"),default="chrome")
parser.add_argument("--only", default="all")
parser.add_argument("--previews", action="store_true",help="Record fresh in-engine map cards")
parser.add_argument("--report",default="tactics")
parser.add_argument("--seconds",type=int,default=45)
parser.add_argument("--maps",default="arena,forts,quay,court,polar,ridge")
parser.add_argument("--mode",default="both")
parser.add_argument("--difficulty",default="normal",choices=["normal","skilled","hard","hell"])
args = parser.parse_args()
out = root/"output"/("epex-upgrade-"+args.channel)
out.mkdir(exist_ok=True,parents=True)

def snap(p, label):
    p.screenshot(path=out/(label+".jpg"),quality=93)

def verify_clean(p):
    problems = p.evaluate("""() => [
      ...window.__EPEX_ERRS__, ...window.lockRequests, !!document.pointerLockElement,
      !!document.fullscreenElement].filter(Boolean)""")
    assert not problems and not errors, (problems,errors)

def start(p, field="arena", mode="ffa", bots=0):
    p.click("#menu-solo-game")
    p.click(f'#sg-mode [data-v="{mode}"]')
    p.click(f'#sg-map [data-v="{field}"]')
    p.click(f'#sg-diff [data-v="{args.difficulty}"]')
    p.fill("#sg-bots",str(bots))
    p.click("#sg-start")
    p.click("#kit-deploy")
    p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.roundTime>.1")
    assert p.evaluate("__rangeGame.mapId") == field
    assert p.evaluate("__rangeGame.bots.length") == bots
    verify_clean(p)

def shot(p,down=True):
    p.locator("#range-canvas").dispatch_event("mousedown" if down else "mouseup",{"button":0,"buttons":int(down)})

def trial_combat(p):
    p.click("#btn-settings")
    p.wait_for_selector("#n-sens:visible")
    assert p.input_value("#n-fov")=="103" and p.input_value("#n-sens")=="4.00"
    for num,val in (("sens","4.18"),("adssens","1.07"),("fov","94"),("fov","103")):
        p.fill("#n-"+num,val)
        p.keyboard.press("Tab")
        assert float(p.input_value("#n-"+num))==float(val)
    snap(p,"sensitivity")
    p.click("#btn-settings-close")
    p.reload()
    p.wait_for_function("!!window.__rangeGame")
    start(p)
    p.wait_for_function("__rangeGame.switchCd<=0")
    result=p.evaluate("""() => {
      const g=__rangeGame, prior=[g.player.yaw,g.player.pitch];
      document.dispatchEvent(new MouseEvent('mousemove',{movementX:1000,movementY:-200,bubbles:true}));
      g.updatePlaying(1/60,performance.now());
      return {fov:g.camera.fov,sens:g.settings.sens,ads:g.settings.adsSens,
        horizontal:2*Math.atan(Math.tan(g.camera.fov*Math.PI/360)*16/9)*180/Math.PI,
        dx:(prior[0]-g.player.yaw)*180/Math.PI,dy:(g.player.pitch-prior[1])*180/Math.PI};
    }""")
    assert result["sens"]==4.18 and result["ads"]==1.07, result
    assert abs(result["dx"]-4.18*6.6)<1e-5 and abs(result["dy"]-4.18*1.32)<1e-5, result
    assert abs(result["horizontal"]-103)<.01, result
    print("Simulated camera and settings", result, flush=True)
    # Fire the entire first magazine, swap on the dry trigger and fire the second.
    for primary,other in (("vx9","kx4"),("kx4","vx9")):
        p.wait_for_function("__rangeGame.switchCd<=0")
        shot(p)
        try:
            p.wait_for_function("(id)=>__rangeGame.ammo[id].mag===0",arg=primary,timeout=15000)
        finally: shot(p,False)
        p.keyboard.press("2" if primary=="vx9" else "1")
        p.wait_for_function("(id)=>__rangeGame.settings.weapon===id && __rangeGame.switchCd<=0",arg=other)
        shot(p)
        try: p.wait_for_function("(id)=>__rangeGame.ammo[id].mag<__rangeGame._capacity[id]-2",arg=other)
        finally: shot(p,False)
        state=p.evaluate("""([a,b])=>{const g=__rangeGame;return [g.ammo[a].mag,g.ammo[b].mag,g.reloading]}""",[primary,other])
        assert state[0]==0 and not state[2], state
        snap(p,"loading-"+primary)
        p.wait_for_function("id=>__rangeGame.ammo[id].mag===__rangeGame._capacity[id]",arg=primary)
        assert p.evaluate("(id)=>__rangeGame.ammo[id].mag",other)==state[1]
        print("Dry -> switched -> reloaded without changing held weapon", primary, state, flush=True)
    # A bot is marked killed by the same path used after a hit. No other player
    # is present to cause damage in the middle of these assertions.
    rewards=p.evaluate("""() => {
        const g=__rangeGame,p=g.player;
        p.shield=7;p.hp=34;
        advanceTime(3000);
        const natural=[p.shield,p.hp];
        g.onBotKilled({mpLocalBot:true,index:5,label:'TEST',pos:p.pos});
        return {natural,after:[p.shield,p.hp],max:p.maxShield};
    }""")
    assert rewards["natural"]==[7,34] and rewards["after"]==[rewards["max"],34],rewards
    snap(p,"armor-return")
    print("Armor reward",rewards,flush=True)
    verify_clean(p)

views={
  "quay":[-10,8,12, 4,6,-11,58],
  "court":[-9,6,19, 1,5,-9,61],
  "polar":[-12,9,18, 3,6,-19,53],
  "ridge":[25,7,-14, -2,6,11,63],
  "forts":[21,11,29, -13,2,-6,54],
  "arena":[24,11,23, -4,3,-9,57],
}

def trial_controls(p):
    # Migrate an earlier local save. Preserve unrelated choices and check
    # both ends of the new numeric controls with fresh navigation.
    p.evaluate("""() => {
      const g=__rangeGame,s={...g.settings,fov:115,sens:1.3,adsSens:1,uiFontScale:1};
      delete s.owInput; localStorage.setItem('epex.offline.settings.v2',JSON.stringify(s))
    }""")
    p.reload()
    p.wait_for_function("!!window.__rangeGame")
    assert p.evaluate("[__rangeGame.settings.sens,__rangeGame.settings.fov,__rangeGame.settings.adsSens]")==[4,103,1]
    p.click("#btn-settings")
    for sensitivity in ("0.99","13.52","4.00"):
        p.fill("#n-sens",sensitivity)
        p.keyboard.press("Tab")
        assert p.evaluate("__rangeGame.settings.sens")==float(sensitivity)
    p.click("#btn-settings-close")
    start(p,"court","ffa",1)
    p.wait_for_function("__rangeGame.switchCd<=0 && __rangeGame.roundTime>.65")
    # Freeze just the target's footwork to reproduce the same shot in both
    # browsers. Use the original projectile, damage, awards and HUD paths.
    p.evaluate("""() => {
        const g=__rangeGame,b=g.bots[0],p=g.player;
        b.update=()=>{}; b.spawnProtect=0; b.shield=0;b.hp=36;
        b.pos.set(0,0,6);b.group.position.copy(b.pos);b.yaw=Math.PI;b.model.rotation.y=b.yaw;
        b.crouch=0;b._updateSpheres();
        p.pos.set(0,0,16);p.yaw=0;p.pitch=-.044;p.shield=11;p.hp=29;p.spawnProtect=0;
        g.mouseDX=g.mouseDY=0;
    }""")
    target=p.locator("#range-canvas")
    target.dispatch_event("mousedown",{"button":2,"buttons":2})
    p.wait_for_function("__rangeGame.gun.ads>=.99")
    zoom=p.evaluate("({fov:__rangeGame.camera.fov,k:__rangeGame.lookZoomGain(1)})")
    assert 40<zoom["fov"]<43 and .54<zoom["k"]<.56,zoom
    # Let the old spawn indicator and animated shield bars settle before
    # recording the before-and-after pair for this controlled shot.
    p.wait_for_timeout(480)
    assert p.evaluate("[__rangeGame.player.shield,__rangeGame.player.hp]")==[11,29]
    snap(p,"scope")
    target.dispatch_event("mousedown",{"button":0,"buttons":3})
    try: p.wait_for_function("__rangeGame.kills>0",timeout=4000)
    finally:
        target.dispatch_event("mouseup",{"button":0,"buttons":2})
        target.dispatch_event("mouseup",{"button":2,"buttons":0})
    p.wait_for_function("__rangeGame.gun.ads===0")
    s=p.evaluate("""() => {
        const g=__rangeGame,p=g.player;
        return [p.shield,p.maxShield,p.hp,g.kills,g.stats.hits,g.camera.fov,document.querySelector('#armor-return').textContent]
    }""")
    snap(p,"live-reward")
    assert s[0]==s[1] and s[2]==29 and s[3]==1 and s[4]>0 and 70.5<s[5]<70.56,s
    assert str(s[1]-11) in s[6]
    print("Controlled hitscan burst",zoom,s,flush=True)
    p.evaluate("__rangeGame.mpLeaveMatch()")
    p.wait_for_selector("#menu-solo-game:visible")
    start(p,"ridge","tdm",0)
    p.evaluate("""() => {
      const g=__rangeGame;g.slots=['vx9','vx9'];g.resetAmmo();g.activeSlot=0;g.setWeapon('vx9',true);
      g.ammo.vx9.mag=4;
    }""")
    p.keyboard.press("3")
    p.wait_for_function("__rangeGame.settings.weapon==='kn'")
    p.keyboard.press("2")
    p.wait_for_function("__rangeGame.activeSlot===1 && __rangeGame.settings.weapon==='vx9'")
    assert p.evaluate("[__rangeGame.ammo.vx9.mag,__rangeGame._slotMagSave[0].mag]")==[27,4]
    p.evaluate("__rangeGame.ammo.vx9.mag=12")
    p.wait_for_function("__rangeGame._slotMagSave[0].mag===27")
    p.keyboard.press("1")
    p.wait_for_function("__rangeGame.activeSlot===0")
    assert p.evaluate("[__rangeGame.ammo.vx9.mag,__rangeGame._slotMagSave[1].mag]")==[27,12]
    p.keyboard.press("3")
    p.wait_for_function("__rangeGame._slotMagSave[1].mag===27")
    assert p.evaluate("!__rangeGame.reloading")
    p.evaluate("__rangeGame.mpLeaveMatch()")
    p.wait_for_selector("#menu-solo-game:visible")
    p.click("#menu-solo")
    p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.mapId==='range'")
    p.evaluate("""()=>{
      const g=__rangeGame;
      g.player.shield=2; g.player.hp=35;
      g.onBotHit(g.bots[0],{point:g.bots[0].pos.clone()},false,1000);
    }""")
    assert p.evaluate("[__rangeGame.player.shield,__rangeGame.player.hp]")==[2,35]
    print("Migration, duplicate slots, knife and training isolation passed",flush=True)
    verify_clean(p)

def trial_optics(p):
    p.reload()
    p.wait_for_function("!!window.__rangeGame")
    start(p,"polar")
    measurements=p.evaluate("""()=>{
        const g=__rangeGame,a=g.gun,c=document.querySelector('#range-canvas'),samples=[];
        const pictures={},gfx=g.settings.gfx,originalBlur=gfx.adsBlur;
        let ms=performance.now();
        function button(down){
          c.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{bubbles:true,button:2,buttons:down?2:0}))
        }
        function clock(dt){
          ms+=dt*1000;g._time+=dt;g.updatePlaying(dt,ms)
        }
        function error(){
          const mark=a.guns[a.current].userData.dot;
          if(!mark)return null;
          mark.updateWorldMatrix(true,false);
          a.camera.updateMatrixWorld();
          const loc=mark.getWorldPosition(a.camera.position.clone()).project(a.camera);
          return [loc.x*640,loc.y*360].map(v=>Math.round(v*100)/100);
        }
        function checkSight(id,blur){
          const m=a.guns[id].userData.dot;
          gfx.adsBlur=blur;
          g.render();
          const gl=g.renderer.getContext(),px=new Uint8Array(4);
          gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
          if(blur && ['vx9','p9','sr50','cr7'].includes(id))
            pictures[id]=c.toDataURL('image/jpeg',.95).split(',')[1];
          if(m.isSprite && m.renderOrder>=0){
            if(!m.visible || m.material.color.getHex()!==g.dotHex ||
               (blur && (!g._dotMark?.visible || g._crossMark.visible)))
              throw Error('Incorrect sight overlay '+id);
            if(px[0]<px[1]+45 || px[0]<px[2]+45)throw Error('Faint center '+id+' blur='+blur+' '+px);
          }else if(m.isSprite){
            if(m.visible)throw Error('Visible iron sight anchor '+id);
          }else if(!g._crossMark?.visible || g._dotMark.visible)
            throw Error('Missing scope overlay '+id);
          return [...px];
        }
        for(const id of Object.keys(g._capacity).filter(k=>k!=='kn')){
          g.slots=[id,id==='vx9'?'kx4':'vx9'];g.activeSlot=0;g.setWeapon(id,true)
          for(let i=0;i<49;i++)clock(1/60);
          for(const fps of [30,60,144,240]){
            button(true);
            for(let i=0;i<fps*.4 && a.ads<.99999;i++)clock(1/fps);
            if(a.ads<.999 || a.current!==id)throw Error('ADS failed for '+id+' / '+a.current+' '+a.ads);
            const landed=error();
            for(let i=0;i<fps*.38;i++)clock(1/fps)
            const settled=error();
            let pixels;
            if(fps===60){
              pixels=[checkSight(id,false),checkSight(id,true)];
              gfx.adsBlur=originalBlur;
            }
            let moving=0;
            const strafe=fps===30||fps===144?'KeyA':'KeyD';
            g.keys.add(strafe);
            for(let i=0;i<30;i++){
              document.dispatchEvent(new MouseEvent('mousemove',{movementX:i<15?5:-5,movementY:i<15?-1:1,bubbles:true}));
              clock(1/fps);
              moving=Math.max(moving,Math.hypot(...error()));
            }
            g.keys.delete(strafe);
            samples.push({id,fps,landed,settled,moving,pixels});
            button(false);
            for(let i=0;i<32;i++)clock(1/60);
          }
        }
        g.render();return {samples,pictures};
    }""")
    for name,data in measurements['pictures'].items():
        (out/("reticle-"+name+".jpg")).write_bytes(b64decode(data))
    measurements=measurements['samples']
    (out/(args.report+"-optics.json")).write_text(json.dumps(measurements,indent=1))
    from verify_arsenal import GUNS
    expected={(gun,fps) for gun in GUNS for fps in (30,60,144,240)}
    actual={(sample['id'],sample['fps']) for sample in measurements}
    assert actual==expected and len(measurements)==len(expected),actual^expected
    worst=max(max(math.hypot(*x["landed"]),math.hypot(*x["settled"]),x["moving"]) for x in measurements)
    print(len(GUNS),"optics at 30/60/144/240 FPS, maximum alignment error",worst,flush=True)
    assert worst<1.0, [x for x in measurements if max(math.hypot(*x["landed"]),math.hypot(*x["settled"]),x["moving"])>=1][:6]
    verify_clean(p)

def trial_fields(p):
    p.reload()
    p.wait_for_function("!!window.__rangeGame")
    p.click("#menu-solo-game")
    p.wait_for_timeout(200)
    snap(p,"choose")
    p.click("#solo-pop .pop-close")
    preview=Path(__file__).parent/"previews" if args.previews else out/"captures"
    preview.mkdir(parents=True,exist_ok=True)
    for field,view in views.items():
        if field not in args.maps.split(','):continue
        start(p,field)
        p.wait_for_function("__rangeGame.roundTime>.55")
        snap(p,field)
        capture=p.evaluate("""([x,y,z,ax,ay,az,fov])=>{
           const g=__rangeGame,c=g.camera;
           c.fov=fov;c.aspect=16/9;c.updateProjectionMatrix();
           c.position.set(x,y,z);c.lookAt(ax,ay,az);c.updateMatrixWorld();
           g.world.sky?.position.copy(c.position);
           g._renderWorld();
           const target=document.createElement('canvas');target.width=544;target.height=306;
           target.getContext('2d').drawImage(g.renderer.domElement,0,0,544,306);
           return {jpg:target.toDataURL('image/jpeg',.93).split(',')[1],calls:g.renderer.info.render.calls,
                   tris:g.renderer.info.render.triangles,geos:g.renderer.info.memory.geometries};
        }""",view)
        (preview/(field+".jpg")).write_bytes(b64decode(capture.pop("jpg")))
        print(field,capture,flush=True)
        verify_clean(p)
        if field=="ridge":
            p.evaluate("""() => {
              const g=__rangeGame; g.player.pos.set(-20,0,17);g.player.yaw=0;g.player.pitch=0;
            }""")
            p.keyboard.down("w")
            try:
                p.wait_for_function("__rangeGame.player.pos.z<4 || __rangeGame.roundTime>7")
            finally: p.keyboard.up("w")
            pos=p.evaluate("__rangeGame.player.pos.toArray()")
            print("Ramp to deck",pos,flush=True)
            snap(p,"elevation")
            assert pos[1]>3 and pos[2]<5, pos
        p.evaluate("__rangeGame.mpLeaveMatch()")
        p.wait_for_selector("#menu-solo-game:visible")
        verify_clean(p)

def trial_ai(p):
    report=[]
    p.reload()
    p.wait_for_function("!!window.__rangeGame")
    for mode in (("ffa","tdm") if args.mode=="both" else (args.mode,)):
        for field in args.maps.split(","):
            start(p,field,mode,7)
            data=p.evaluate("""seconds=>{
              const g=__rangeGame, start=performance.now(), real=performance.now.bind(performance);
              const actors=g.bots, sample=actors.map(b=>({i:b.index,time:0,still:0,longest:0,stall:0,range:0,engage:0,upper:0,states:{},shots:0}));
              const shot=g.onEnemyShot,impact=g._localRecImpact;
              let hitCount=0,stillOut=0,covered=0,meShots=0,meHits=0;
              g._localRecImpact=function(src,tgt,...rest) {
                if(src?.mpLocalBot) {hitCount++;if(tgt===g.player)meHits++}
                return impact.call(this,src,tgt,...rest)
              }
              g.onEnemyShot=function(b,...rest){
                sample[b.index].shots++;
                if(rest[5]===g.player)meShots++;
                return shot.call(this,b,...rest)
              };
              const dt=1/30;
              let tick=0,blocked=0,friendly=0,protectedHit=0,first=-1;
              const seed=field=>Array.from(field).reduce((v,c)=>v*11+c.charCodeAt(0),23)>>>0;
              let rand=seed(g.mapId); const rand0=Math.random;
              Math.random=()=>((rand=(Math.imul(1664525,rand)+1013904223)>>>0)/4294967296);
              performance.now=()=>start+tick*dt*1000;
              try {
                for(;tick<seconds/dt && g.state==='playing';tick++){
                  g._time+=dt;
                  g.updatePlaying(dt,performance.now());
                  if(g.mpKillcamPlay) continue;
                  for(const b of actors) {
                    const m=sample[b.index];
                    if(!b.alive){m.stall=0;continue}
                    m.time+=dt; m.range+=b.speed*dt;
                    if(b.speed<.35) {
                      m.still+=dt; m.stall+=dt; m.longest=Math.max(m.longest,m.stall)
                    } else {m.stall=0}
                    if(b.pos.y>2.95) m.upper+=dt;
                    const target=b._mpTarget;
                    if(target?.alive){
                      m.engage+=dt;
                      if(first<0) first=dt*tick;
                      if(g.mpMode==='tdm' && g.mpLocalBotTeam(target)===g.mpLocalBotTeam(b)) friendly++;
                    }
                    const state=b._plan?.intent||b.action;
                    if(state==='cover')covered+=dt;
                    if(b.speed<.35 && state!=='cover') stillOut+=dt;
                    m.states[state]=(m.states[state]||0)+1;
                    if(tick%6===0 && g.world.obstacles.some(o=>o.h>b.pos.y+.48 &&
                      Math.abs(o.x-b.pos.x)<o.hw-.01 && Math.abs(o.z-b.pos.z)<o.hd-.01)) blocked++;
                  }
                }
              } finally {
                Math.random=rand0;delete performance.now;g.onEnemyShot=shot;g._localRecImpact=impact;
              }
              const sum=key=>sample.reduce((v,m)=>v+m[key],0);
              return {field:g.mapId,mode:g.mpMode,secs:tick*dt,simMS:Math.round(real()-start),
                speed:sum('range')/sum('time'),idle:sum('still')/sum('time'),
                stall:Math.max(...sample.map(b=>b.longest)),engaged:sum('engage')/sum('time'),
                kills:actors.reduce((s,b)=>s+(b.kills||0),0),shots:sum('shots'),deaths:g.deaths,
                first,blocked,friendly,upper:sum('upper'),stillOut,covered,hitCount,meShots,meHits,sample}
            }""",args.seconds)
            report.append(data)
            print(" ".join(k+"="+str(round(v,3) if isinstance(v,float) else v) for k,v in data.items() if k!="sample"),flush=True)
            (out/(args.report+".json")).write_text(json.dumps(report,indent=1),encoding="utf8")
            assert not data["friendly"],data
            p.evaluate("__rangeGame.mpLeaveMatch()")
            p.wait_for_selector("#menu-solo-game:visible")
            verify_clean(p)

with TemporaryDirectory(prefix="EPEX-V2-") as tmp, sync_playwright() as driver:
    doc=Path(tmp)/"Standalone 测试.html"
    shutil.copyfile(root/"EPEX单机版.html",doc)
    browser=driver.chromium.launch(channel=args.channel,headless=True,args=["--enable-unsafe-swiftshader","--mute-audio"])
    p=browser.new_page(viewport={"width":1280,"height":720},locale="zh-CN",service_workers="block")
    p.context.set_offline(True)
    p.set_default_timeout(15000)
    p.add_init_script("""(() => {
        window.lockRequests = [];
        const block = (obj, name) => { if(obj) Object.defineProperty(obj, name, {configurable:true,
          value: () => { lockRequests.push(name); return Promise.resolve(false); }}); };
        block(Element.prototype,'requestPointerLock');
        block(Element.prototype,'requestFullscreen');
        block(HTMLElement.prototype,'webkitRequestFullscreen');
        block(navigator.keyboard,'lock');
        block(screen.orientation,'lock');
    })()""")
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)[:200]))
    p.on("console",lambda m:errors.append(m.text[:160]) if m.type=="error" else None)
    p.on("request",lambda r:errors.append(r.url[:160]) if r.url.split("?")[0]!=doc.as_uri() else None)
    p.on("websocket",lambda s: errors.append("websocket"))
    try:
        p.goto(doc.as_uri()+"?test=1&nolock=1")
        p.wait_for_function("!!window.__rangeGame && __rangeGame.testMode && navigator.webdriver && window.__EPEX_NOLOCK__")
        if args.only in ("all","combat"): trial_combat(p)
        if args.only in ("all","controls"): trial_controls(p)
        if args.only in ("all","optics"): trial_optics(p)
        if args.only in ("all","fields"): trial_fields(p)
        if args.only in ("all","ai"): trial_ai(p)
        verify_clean(p)
        print(args.channel,"no lock requests, external requests or runtime errors")
    except Exception:
        print(errors[:3],p.evaluate("window.render_game_to_text?.()"),flush=True)
        snap(p,"failure")
        raise
    finally:
        browser.close()
