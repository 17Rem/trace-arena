"""Exercise the software-only fallback in a disposable, offline Edge/Chrome page."""
import argparse
from lab import GUARD, ROOT, STANDALONE, snapshot, ready, sync_playwright
from verify_arsenal import rig, action, etching, reload_page

parser=argparse.ArgumentParser()
parser.add_argument('--channel',choices=('msedge','chrome'),default='msedge')
args=parser.parse_args()
out=ROOT/'output/epex-v9'/('software-'+args.channel)
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=args.channel,headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'])
    p=b.new_page(viewport=dict(width=1920,height=1080),locale='zh-CN',service_workers='block')
    p.context.set_offline(True)
    p.set_default_timeout(20000)
    p.add_init_script(GUARD)
    errs=[]
    p.on('request',lambda r:errs.append('external request') if r.url.split('?')[0]!=STANDALONE.as_uri() else None)
    p.on('pageerror', lambda e:errs.append(str(e)[:200]))
    p.on('console',lambda m:errs.append(m.text[:230]) if m.type=='error' else None)
    p.goto(STANDALONE.as_uri()+'?test=1&nolock=1')
    ready(p)
    report="""() => {const g=__rangeGame,c=g.renderer.domElement;return {software:g.softwareRenderer,
      ratio:g.renderer.getPixelRatio(),resolution:[c.width,c.height],aa:g.renderer.getContext().getContextAttributes().antialias,
      settings:g.settings.gfx, notice:document.getElementById('o-adaptive-res')?.closest('label')?.nextElementSibling?.textContent,
      aaNote:document.getElementById('v-antialias')?.textContent}}"""
    settings=lambda:p.evaluate(report)
    first=settings()
    assert first['software'] and first['settings']['adaptiveResolution'] and not first['aa'],first
    assert first['settings']['antialias'] and first['settings']['adsBlur'] and first['settings']['res']==1
    assert '软件渲染' in first['notice'] and first['resolution'][0]<900
    p.click('#btn-settings')
    p.click('[data-tabbtn=gfx]')
    box=p.locator('#o-adaptive-res')
    box.evaluate('e=>e.click()')
    manual=settings()
    assert not manual['settings']['adaptiveResolution'] and manual['resolution']==[1920,1080],manual
    assert '刷新' in manual['aaNote'] and '软件渲染' in manual['notice'],manual
    assert p.is_visible('#btn-lowlatency-reload')
    box.evaluate('e=>e.click()')
    assert settings()==first and not p.is_visible('#btn-lowlatency-reload'),settings()
    p.locator('#o-adaptive-res').scroll_into_view_if_needed()
    snapshot(p,out,'soft-graphics')
    p.click('#btn-settings-close')
    reload_page(p)
    assert settings()==first,settings()
    print('Manual override, AA status, software hint and settings persistence passed.')
    rig(p,1)
    for gun in ['sr50','cr7','p9','vx9']:
        info=action(p,f"gun8('{gun}',12,false);mouse8(true,2);step8(540)")
        assert info['aim'] and info['ads']>.99,info
        snapshot(p,out,'soft-aim-'+gun)
        if gun=='vx9':
            hit=action(p,'const g=__rangeGame;g.abilityWorld.spawnSmoke(g.player.pos.clone().addScalar(-.4),1);step8(340);mouse8(true);step8(80);mouse8(false);step8(32)')
            assert hit['hits']>0,hit
            snapshot(p,out,'soft-smoke')
        action(p,"mouse8(false,2);step8(440)")
    assert settings()['settings']==first['settings']
    print('Active buffer',settings()['resolution'])
    reload_page(p)
    etching(p,out)
    assert not p.evaluate('[...__EPEX_ERRS__,...lockRequests,!!document.pointerLockElement,!!document.fullscreenElement].filter(Boolean)')
    assert not errs,errs
    b.close()
