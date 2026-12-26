"""Portable lobby, controls and in-match tracking review. All inputs synthetic."""
from lab import fresh, event, ready, play, snapshot, ROOT
import argparse
import json
import re

def save(p, name):
    p.wait_for_timeout(140)
    snapshot(p, out, name)

def refresh(p):
    p.reload()
    ready(p)
    p.wait_for_function('!!__rangeGame.lobby')

def check_profile(p):
    assert p.title() == '循迹 TRACE · 单人竞技'
    assert p.locator('.trace-brand').is_visible()
    assert p.locator('#author-home,.author-main,.byline').count() == 0
    assert not re.search(r'EPEX|交流群|B\s*站\s*UID|\b\d{8,}\b',p.locator('#menu').inner_text())
    assert p.evaluate("document.querySelectorAll('[data-icon] path[d=undefined]').length")==0
    nick=p.locator('#menu-nick')
    local_id=p.locator('#trace-id').inner_text()
    assert re.fullmatch(r'TR-[A-Z0-9]{6}',local_id)
    save(p,'home')
    initial=p.locator('#trace-badge').evaluate('b=>b.style.color')
    p.click('#trace-badge')
    color=p.locator('#trace-badge').evaluate('b=>b.style.color')
    assert color!=initial
    nick.fill('暮山')
    nick.press('Enter')
    assert p.evaluate('__rangeGame.mp.nickname')=='暮山'
    nick.fill('取消')
    nick.press('Escape')
    assert nick.input_value()=='暮山'
    assert p.locator('#trace-session,#drill-start,[data-path]').count()==0
    for mode in ['tdm','ffa']:
        btn=p.locator('[data-mode="'+mode+'"]')
        btn.click()
        assert btn.get_attribute('aria-pressed')=='true'
        assert p.locator('#sg-mode .on').get_attribute('data-v')==mode
    refresh(p)
    assert nick.input_value()=='暮山' and p.locator('#trace-id').inner_text()==local_id
    assert p.locator('#trace-badge').evaluate('b=>b.style.color')==color
    p.click('#trace-badge')
    p.click('#trace-badge')
    print('Mode selection synced. Profile, badge and local ID survived a reload.',flush=True)

def tab(p,name):
    p.click('[data-tabbtn="'+name+'"]')
    assert p.locator('#settings').get_attribute('data-tab')==name
    assert p.locator('#settings .drawer-body').evaluate('e=>e.scrollTop')<1

def settings(p):
    p.click('#btn-settings')
    assert p.is_checked('#o-raw') and p.is_checked('#o-light-grenade-smoke') and p.is_checked('#o-adaptive-res')
    assert p.input_value('#n-sens')=='4.00' and p.input_value('#n-fov')=='103'
    assert p.locator('#tune-cm').inner_text()=='43.3'
    save(p,'settings')
    p.click('#o-raw')
    p.click('#tune-toggle')
    assert p.evaluate("__rangeGame.settings.keys.crouchToggle.includes('KeyC')")
    for key,val in [('tune-dpi','1600'),('n-sens','3.21'),('n-fov','90')]:
        p.fill('#'+key,val); p.keyboard.press('Enter')
    assert p.locator('#tune-cm').inner_text()==f'{360*2.54/(1600*3.21*.0066):.1f}'
    tab(p,'gfx')
    p.click('[data-gfx="mid"]')
    assert not p.is_checked('#o-muzzlelight')
    p.click('#o-adaptive-res')
    p.click('#o-light-grenade-smoke')
    tab(p,'audio')
    p.fill('#n-mastervol','32');p.keyboard.press('Enter')
    assert abs(p.evaluate('__rangeGame.settings.audio.master')-.32)<.011
    tab(p,'keys')
    p.click('[data-bind="crouchToggle:0"]')
    p.keyboard.press('v')
    assert p.evaluate("__rangeGame.settings.keys.crouchToggle.includes('KeyV')")
    tab(p,'game')
    assert p.is_visible('#tune-rebind')
    p.click('#tune-rebind')
    p.click('[data-bind="crouchToggle:0"]')
    p.keyboard.press('c')
    for name in ['pad','touch','game']:tab(p,name)
    p.keyboard.press('Escape')
    assert p.is_hidden('#settings')
    refresh(p)
    p.click('#btn-settings')
    assert not p.is_checked('#o-raw')
    assert not p.is_checked('#o-light-grenade-smoke') and not p.is_checked('#o-adaptive-res')
    assert p.input_value('#tune-dpi')=='1600'
    assert p.locator('#tune-toggle').get_attribute('aria-pressed')=='true'
    p.click('#tune-hold')
    assert p.evaluate("__rangeGame.settings.keys.crouch.includes('KeyC') && !__rangeGame.settings.keys.crouchToggle.includes('KeyC')")
    p.click('#o-reset')
    p.click('#btn-confirm-alt')
    assert p.is_checked('#o-raw') and p.input_value('#n-sens')=='4.00' and p.input_value('#n-fov')=='103'
    assert not p.is_checked('#o-adaptive-res')
    p.click('#o-reset')
    p.click('#btn-confirm-ok')
    assert p.is_checked('#o-adaptive-res') and p.is_checked('#o-light-grenade-smoke')
    p.fill('#tune-dpi','800');p.keyboard.press('Enter')
    tab(p,'gfx')
    save(p,'graphics')
    p.click('#btn-settings-close')
    # Migrate v2 only on first use. An unrelated custom bind is left alone.
    p.evaluate("""()=>{
      const s=__rangeGame.settings
      delete s.holdCV3;delete s.rawInput;delete s.tracePerformance
      s.keys.crouch=['ControlLeft'];s.keys.crouchToggle=['KeyC'];s.keys.jump=['Space','Mouse4']
      s.gfx.adaptiveResolution=false;s.gfx.lightGrenadeSmoke=false
      localStorage.setItem('epex.offline.settings.v2',JSON.stringify(s))
    }""")
    refresh(p)
    assert p.evaluate("""()=>{
      const s=__rangeGame.settings
      return s.rawInput&&s.keys.jump.join()==='Space,Mouse4'&&s.keys.crouch.join()==='ControlLeft,KeyC'&&s.keys.crouchToggle.length===0&&s.gfx.adaptiveResolution&&s.gfx.lightGrenadeSmoke
    }""")
    print('Settings, C hold, manual rebinding, raw input, graphics, DPI and migration passed.',flush=True)

def match_review(p):
    assert p.evaluate("__rangeGame.mp.nickname==='暮山'")
    play(p,'court',2,'ffa')
    p.evaluate("""()=>{
      const g=__rangeGame,P=g.player
      P.pos.set(0,0,16);P.yaw=0;P.pitch=-.024;P.spawnProtect=0
      for(const [i,b] of g.bots.entries()){
        b.update=()=>{};b.ability=null;b.spawnProtect=0;b.alive=true;b.hp=b.maxHp=100
        b.shield=b.maxShield=100;b.plateT=0;b.crouch=0;b.pos.set(i?5:0,0,3)
        b._updateSpheres();b.group.position.copy(b.pos);b.model.rotation.y=Math.PI
      }
      g.feel.reset()
      window.simulate=(t1,count)=>{
        const b=g.bots[0],rad=g.settings.sens*.0066*Math.PI/180
        let now=performance.now()
        for(let i=0;i<count;i++){
          const t=t1+i/60
          const x=2.4*Math.sin(1.65*t)
          b.pos.x=x;b.group.position.copy(b.pos)
          // Exercise the same relative tracking error on the narrower (.21 vs .24) rig.
          const width=.21/.24
          const desired=Math.atan2(2.4*Math.sin(1.65*(t-.065*width)),13)+Math.sin(t*26)*.005*width
          const movementX=Math.round((desired+P.yaw)/(rad*g.lookZoomGain(g.settings.adsSens)))
          document.dispatchEvent(new MouseEvent('mousemove',{movementX}))
          g._time+=1/60;g.updatePlaying(1/60,now+(i+1)*1000/60)
        }
      }
      advanceTime(100)
    }""")
    for i in range(3):
        event(p,True,2)
        p.evaluate('(i)=>simulate(i*3,100+i*85)',i)
        event(p,False,2)
        p.evaluate('advanceTime(200)')
    stat='JSON.parse(render_game_to_text()).tracking'
    tracked=p.evaluate(stat)
    assert tracked['time']>8 and tracked['parts']==3 and tracked['percent']>60,tracked
    p.keyboard.press('F2')
    save(p,'pause')
    p.click('#pause-review')
    save(p,'review')
    report=p.evaluate(stat)
    assert report['part']==3 and report['source']=='live'
    assert report['time']==tracked['time'] and p.is_visible('#trace-motion')
    clock=p.evaluate('__rangeGame.roundTime')
    p.click('#review-worst')
    assert p.locator('#review-event').get_attribute('data-off')=='true'
    jump=int(p.input_value('#review-cursor'))
    p.locator('#review-cursor').press('Home')
    assert p.input_value('#review-cursor')=='0'
    p.click('#review-play')
    p.wait_for_function("Number(document.getElementById('review-cursor').value)>4")
    p.click('#review-play')
    assert p.locator('#review-play').inner_text()=='播放'
    box=p.locator('#trace-motion').bounding_box()
    p.mouse.click(box['x']+box['width']*.94,box['y']+box['height']*.44)
    assert int(p.input_value('#review-cursor'))>int(p.locator('#review-cursor').get_attribute('max'))*.84
    p.click('#review-worst')
    assert int(p.input_value('#review-cursor'))==jump
    p.click('#review-speed')
    assert p.locator('#review-speed').get_attribute('aria-pressed')=='true'
    save(p,'speeds')
    for w,h in [(844,390),(568,320),(390,844),(1280,720)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(115)
        assert p.evaluate("""()=>{const el=document.querySelector('#review-playbar')
              return el.scrollWidth<=el.clientWidth+1 && [...el.children].every(b=>b.scrollWidth<=b.clientWidth+1)}"""),(w,h)
        if w==568:save(p,'speeds-phone')
    p.click('#review-speed')
    assert int(p.input_value('#review-cursor'))==jump
    p.click('#review-explain')
    assert p.is_visible('#review-method') and p.locator('#review-explain').get_attribute('aria-expanded')=='true'
    p.click('#review-explain')
    assert p.is_hidden('#review-method') and p.evaluate('__rangeGame.roundTime')==clock
    p.click('#review-prev')
    assert p.evaluate(stat)['part']==2
    p.click('#review-prev')
    assert p.locator('#review-prev').is_disabled()
    p.click('#review-next')
    assert p.evaluate(stat)['part']==2
    before=p.evaluate('__rangeGame.roundTime')
    p.evaluate('advanceTime(10000)')
    assert p.evaluate('__rangeGame.roundTime')==before
    p.keyboard.press('Escape')
    assert p.is_visible('#btn-resume') and not p.is_visible('#match-review')
    p.click('#btn-resume')
    p.evaluate('()=>{const g=__rangeGame;g.bots[0].kills=g.goal}')
    p.wait_for_selector('#mp-end:visible')
    save(p,'result')
    p.click('#local-review')
    save(p,'review-end')
    result=p.evaluate(stat)
    assert result=={**report,'source':'end'},(report,result)
    p.keyboard.press('Escape')
    assert p.is_visible('#mp-end')
    p.click('#local-home')
    # Older results store a literal name in addition to the stable weapon ID.
    saved=p.evaluate("""()=>{
      const key='trace.lastMatch.v2',s=JSON.parse(localStorage.getItem(key))
      Object.assign(s.parts.at(-1),{gun:'tr9',name:'曾用名'})
      Object.assign(s.parts.at(-2),{gun:'retired',name:'旧型号'})
      localStorage.setItem(key,JSON.stringify(s))
      return localStorage.getItem(key)
    }""")
    refresh(p)
    p.click('#menu-news')
    save(p,'history')
    p.click('#past-review')
    assert p.evaluate(stat)=={**report,'source':'past'}
    label=p.locator('#review-target')
    assert '青弧' in label.inner_text() and '曾用名' not in label.inner_text()
    p.click('#review-prev')
    assert '旧型号' in label.inner_text()
    assert p.evaluate("localStorage.getItem('trace.lastMatch.v2')")==saved
    assert p.is_visible('#review-speed')
    p.click('#review-speed')
    assert p.locator('#review-speed').get_attribute('aria-pressed')=='true'
    p.click('#review-close')
    assert p.is_visible('#news-pop')
    p.click('#news-ok')
    play(p,'ridge',0,'tdm')
    assert p.evaluate(stat)['time']==0
    p.keyboard.press('F2')
    p.click('#pause-review')
    assert not p.is_visible('#trace-motion')
    assert p.locator('#review-percent').inner_text()=='—'
    save(p,'empty')
    p.keyboard.press('F2')
    p.click('#btn-resume')
    p.evaluate('__rangeGame.mpLeaveMatch()')
    print('Simulated horizontal tracking, review navigation, results, local history and reset passed.',tracked,flush=True)
    (out/'review.json').write_text(json.dumps(report,indent=1),encoding='utf8')

def layout(p):
    widths=[(1920,1080),(1366,768),(1024,576),(844,390),(390,844),(320,640)]
    for w,h in widths:
        p.set_viewport_size({'width':w,'height':h})
        save(p,'home-'+str(w))
        dims=p.evaluate("""()=>[...document.querySelectorAll('#menu,.trace-lobby,.trace-rail,.trace-dock')].map(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])""")
        assert all(x<=1 and y<=1 for x,y in dims),(w,dims)
        p.click('#btn-settings')
        save(p,'settings-'+str(w))
        for name in ['gfx','audio','keys','pad','touch','game']:
            tab(p,name)
            bad=p.evaluate("""()=>[...document.querySelectorAll('#settings,.drawer-body,.tune-nav,.tune-preview')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.clientWidth,e.scrollWidth])""")
            assert not bad,(w,name,bad)
        p.click('#btn-settings-close')
    print('Layout passed across',widths,flush=True)

def numeric_fields(p):
    p.set_viewport_size({'width':1280,'height':720})
    p.click('#btn-settings')
    n, mismatches=p.evaluate("""()=>{
      const g=__rangeGame,rows=Array.from(document.querySelectorAll('#settings input.set-num')),bad=[]
      for(const box of rows){
        const slider=document.getElementById(box.id.replace('n-','o-'))
        const [a,b]=slider.dataset.phys.split(',').map(Number)
        const percent=box.id.endsWith('vol')||box.id==='n-res'?100:1
        const start=+box.min+Math.round((+box.max-box.min)*.34/box.step)*box.step
        const test=Number(start.toFixed(4))
        box.value=String(test)
        box.dispatchEvent(new Event('change',{bubbles:true}))
        const typed=+box.value
        g.syncSettingsUI()
        const saved=+box.value,low=+slider.min,high=+slider.max
        const position=(a+(+slider.value-low)/(high-low)*(b-a))*percent
        if(!box.validity.valid||[typed,saved,position].some(n=>Math.abs(test-n)>.00001))
          bad.push([box.id,test,typed,saved,position,box.validationMessage])
      }
      return [rows.length,bad]
    }""")
    # Headshots share impact audio. There are 30 linked sliders and two
    # independent, percentage-based single-weapon scope inputs.
    assert n==30 and not mismatches,(n,mismatches)
    for gun,val in [('sr50','44.21'),('rk9','63.33')]:
        field=p.locator('#duel-sens-'+gun)
        field.fill(val)
        field.blur()
        assert p.input_value('#single-'+gun)==val
        assert p.evaluate('__rangeGame.deadeye.zoom.'+gun)==float(val)
    p.click('#btn-settings-close')
    print(f'All {n} numeric fields matched their sliders and game state.',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    parser.add_argument('--only',default='all')
    args=parser.parse_args()
    out=ROOT/'output'/('epex-trace-'+args.channel)
    out.mkdir(exist_ok=True,parents=True)
    with fresh(args.channel,seed=223) as p:
        try:
            check_profile(p)
            if args.only in ('all','settings'): settings(p)
            if args.only in ('all','review'): match_review(p)
            if args.only in ('all','layout'): layout(p)
            if args.only in ('all','numbers'): numeric_fields(p)
        except Exception:
            snapshot(p,out,'failed')
            raise
    print(args.channel,'offline, no device capture attempts or script errors.')
