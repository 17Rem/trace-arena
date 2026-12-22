"""Test a caller-specified public deployment in a new anonymous browser context."""
from lab import ROOT, GUARD, STANDALONE, event, snapshot, ready, test_site
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from hashlib import sha256
import argparse
import json

def run(url,channel,mode,feedback=False):
    expected=sha256(STANDALONE.read_bytes()).hexdigest()
    folder=ROOT/'output'/'epex-v10'/('site-'+channel)
    folder.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=channel,headless=True,args=['--enable-unsafe-swiftshader','--mute-audio'])
        context=browser.new_context(locale='zh-CN',viewport={'width':1366,'height':768},service_workers='block')
        p=context.new_page()
        p.set_default_timeout(22000)
        p.add_init_script(GUARD)
        issues=[]
        p.on('pageerror',lambda e:issues.append(str(e)[:180]))
        p.on('websocket',lambda _:issues.append('websocket'))
        p.on('request',lambda r:issues.append('external host '+str(urlsplit(r.url).hostname))
            if r.url.startswith(('http://','https://')) and urlsplit(r.url).hostname!=urlsplit(url).hostname else None)
        try:
            assert context.cookies()==[]
            resp=p.goto(url,wait_until='domcontentloaded',timeout=65000)
            assert resp is not None
            mime=resp.headers.get('content-type','')
            report={'channel':channel,'mode':mode,'status':resp.status,'host':urlsplit(resp.url).hostname,
                    'mime':mime,'hash':sha256(resp.body()).hexdigest(),'noRedirect':not resp.request.redirected_from}
            print(report,flush=True)
            assert resp.ok and mime.startswith('text/html') and report['host']==urlsplit(url).hostname
            assert report['noRedirect'] and report['hash']==expected
            ready(p)
            assert p.title()=='循迹 TRACE · 单人竞技'
            assert p.is_visible('#menu-solo-game')
            assert p.evaluate('window.isSecureContext')
            p.wait_for_function('Object.values(__rangeGame.audio.samples||{}).flat().length===68 && __rangeGame.audio._bell?.buffer?.length===4560')
            p.click('[data-mode="'+mode+'"]')
            snapshot(p,folder,'home')
            p.click('#menu-solo-game')
            p.click('#sg-start')
            assert p.is_visible('#armory')
            assert p.locator('#kit-weapons [data-gun]').count()==8
            assert p.locator('#kit-abilities [data-skill=dome]').count()==int(mode=='tdm')
            p.click('[data-skill='+('dome' if mode=='tdm' else 'stim')+']')
            snapshot(p,folder,'loadout')
            p.click('#kit-deploy')
            p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.roundTime>.8 && __rangeGame.switchCd<=0")
            event(p,True)
            p.wait_for_function('__rangeGame.stats.shots>=4')
            event(p,False)
            snapshot(p,folder,'play')
            p.keyboard.press('F2')
            p.click('#pause-review')
            assert p.is_visible('#match-review')
            p.click('#review-close')
            g=p.evaluate("JSON.parse(render_game_to_text())")
            assert g['mode']==mode and len(g['bots'])==7
            assert p.evaluate('!document.pointerLockElement&&!document.fullscreenElement&&!lockRequests.length&&!__EPEX_ERRS__.length')
            assert not issues,issues
            report.update({'title':p.title(),'shots':g['player']['shots'],'bots':len(g['bots']),'map':g['map'],
                           'ability':g['player']['ability'],'sounds':g['samples'],'review':True})
            print('Passed public game smoke test',report,flush=True)
            (folder/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
            if feedback:
                import verify_feedback as checks
                target=ROOT/'output'/'epex-v8'/('public-'+channel)
                target.mkdir(parents=True,exist_ok=True)
                p.set_viewport_size({'width':1280,'height':720})
                for case in (checks.feedback,checks.native,checks.death,checks.observatory):
                    resp=p.reload(wait_until='domcontentloaded',timeout=65000)
                    assert resp.ok and sha256(resp.body()).hexdigest()==expected
                    ready(p)
                    case(p,target)
                    assert p.evaluate('!document.pointerLockElement&&!document.fullscreenElement&&!lockRequests.length&&!__EPEX_ERRS__.length')
                    assert not issues,issues
        except Exception:
            if p.url.startswith(url):snapshot(p,folder,'failed')
            raise
        finally:
            browser.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--url')
    parser.add_argument('--channel',choices=['chrome','msedge'],default='chrome')
    parser.add_argument('--mode',choices=['ffa','tdm'],default='ffa')
    parser.add_argument('--feedback',action='store_true')
    args=parser.parse_args()
    run(args.url or test_site(),args.channel,args.mode,args.feedback)
