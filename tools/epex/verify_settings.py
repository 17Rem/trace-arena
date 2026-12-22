"""Settings entry, discovery and persistence on synthetic input."""
import argparse
from lab import ROOT,ready,snapshot
from verify_targets import session

def check(p,out):
    p.click('#btn-settings')
    assert p.get_attribute('#settings','data-tab')=='game'
    def modes():
        return p.evaluate("""()=>{const s=__rangeGame.settings
          return [s.aimMode,s.sprintMode,s.autoSprint,s.keys.crouchToggle.includes('KeyC'),s.keys.aim[0]]}""")
    def visible_in_body(selector):
        return p.locator(selector).first.evaluate("""e=>{
          const r=e.getBoundingClientRect(),a=document.querySelector('#settings .drawer-body').getBoundingClientRect()
          return r.height>0 && r.top>=a.top-1 && r.bottom<=a.bottom+1
        }""")
    for key in ('#aim-row','#sprint-row','#tune-toggle','#o-autosprint','#n-sens','#n-adssens','#n-fov','#o-raw'):
        assert visible_in_body(key),key
    assert modes()[:4]==['hold','toggle',False,False],modes()
    snapshot(p,out,'common')
    p.click('[data-aim=toggle]')
    p.click('[data-sprint=hold]')
    p.click('#o-autosprint')
    p.click('#tune-toggle')
    p.click('[data-bind-to=aim]')
    p.wait_for_selector('.keyrow.setting-focus')
    assert visible_in_body('[data-keyname=aim]')
    p.click('[data-bind="aim:0"]')
    p.keyboard.press('u')
    p.click('#quick-back')
    assert p.locator('[data-bind-to=aim]').inner_text().upper()=='U'
    assert modes()==['toggle','hold',True,True,'KeyU'],modes()
    p.reload()
    ready(p)
    p.click('#btn-settings')
    assert modes()==['toggle','hold',True,True,'KeyU']
    assert p.get_attribute('[data-aim=toggle]','aria-pressed')=='true'
    p.keyboard.press('Control+f')
    assert p.evaluate("document.activeElement.id==='tune-search'")
    def query(name):
        p.fill('#tune-search',name)
        p.wait_for_selector('#tune-results button')
        return p.locator('#tune-results button').all_text_contents()
    assert query('开镜')[0].startswith('开镜方式')
    snapshot(p,out,'search')
    p.keyboard.press('ArrowDown')
    p.keyboard.press('Enter')
    p.wait_for_selector('#sight-link.setting-focus')
    assert p.get_attribute('#settings','data-tab')=='reticle'
    for mode,target in [('native','#optic-hex'),('own','#sight-hex'),('match','#sight-back')]:
        p.click('[data-optic='+mode+']')
        p.click('[data-sight=hip]')
        assert query('开镜准星颜色')[0].startswith('开镜准星颜色')
        p.keyboard.press('Enter')
        p.wait_for_selector('.setting-focus '+target)
        assert visible_in_body(target) and p.get_attribute('[data-optic='+mode+']','aria-pressed')=='true'
    for name,tab,option in [('跑步','game','#sprint-row'),('ADS','game','#aim-row'),
                            ('按住开镜','game','#aim-row'),('按住下蹲','game','#tune-hold'),
                            ('腰射准星颜色','reticle','#sight-hex'),('按住奔跑','game','#sprint-row'),
                            ('换弹','keys','[data-keyname=reload]'),('FOV','game','#n-fov'),
                            ('自动奔跑','game','#o-autosprint'),('烟雾','gfx','#o-light-grenade-smoke'),
                            ('主音量','audio','#n-mastervol'),('按住 蹲下','game','#tune-hold')]:
        labels=query(name)
        p.locator('#tune-results button').first.click()
        p.wait_for_function("t=>document.querySelector('#settings').dataset.tab===t",arg=tab,timeout=2500)
        p.wait_for_timeout(95)
        assert visible_in_body(option),(name,option,labels)
    p.fill('#tune-search','xyz-no-such')
    assert p.is_visible('#tune-results p')
    p.keyboard.press('Escape')
    assert p.is_visible('#settings') and not p.is_visible('#tune-results')
    p.click('#o-reset')
    p.click('#btn-confirm-alt')
    assert modes()[:3]==['hold','toggle',False] and modes()[4]=='KeyU',modes()
    for w,h in [(1280,720),(1024,640),(844,390),(667,375),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(120)
        nodes=p.evaluate("""()=>[...document.querySelectorAll('#settings,.drawer-body,.tune-nav,.quick-controls,.tune-preview')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])""")
        assert not nodes,(w,h,nodes)
        if w==844:snapshot(p,out,'landscape')
        assert visible_in_body('#aim-row'),(w,h)
        assert visible_in_body('#sprint-row'),(w,h)
    p.keyboard.press('Escape')
    assert not p.is_visible('#settings')
    print('Settings OK. ADS, run, crouch, sensitivity, rebinding, synonyms, reset, persistence, 5 viewports.')

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--public',action='store_true')
    args=cli.parse_args()
    out=ROOT/'output/epex-v11'/('settings-'+args.channel+('-live' if args.public else ''))
    out.mkdir(parents=True,exist_ok=True)
    with session(args.channel,public=args.public) as p:
        check(p,out)
