"""Run the portable build without ever moving or grabbing the OS cursor."""
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import shutil
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
STANDALONE=ROOT/'EPEX单机版.html'
PREVIOUS=ROOT/'backups/epex-20261221-before-v3/EPEX单机版.html'

def test_site():
    url=os.environ.get('TRACE_TEST_URL','').strip()
    if not url.startswith(('https://','http://localhost:', 'http://127.0.0.1:')):
        raise SystemExit('Set TRACE_TEST_URL to your test deployment before using --public')
    return url
GUARD="""(() => {
  window.lockRequests=[];
  for(const [obj,key] of [[Element.prototype,'requestPointerLock'],[Element.prototype,'requestFullscreen'],
      [HTMLElement.prototype,'webkitRequestFullscreen'],[navigator.keyboard,'lock'],[screen.orientation,'lock']]){
    if(obj)Object.defineProperty(obj,key,{configurable:true,value:()=>{
      window.lockRequests.push(key); console.error('Blocked '+key); return Promise.resolve(false);
    }});
  }
})()"""

@contextmanager
def fresh(channel='chrome',source=STANDALONE,width=1280,height=720,seed=None):
    with TemporaryDirectory(prefix='EPEX-Lab-') as folder, sync_playwright() as helper:
        doc=Path(folder)/'独立 测试.html'
        shutil.copyfile(source,doc)
        browser=helper.chromium.launch(channel=channel,headless=True,args=['--enable-unsafe-swiftshader','--mute-audio'])
        errors=[]
        try:
            p=browser.new_page(viewport={'width':width,'height':height},locale='zh-CN',service_workers='block')
            p.context.set_offline(True)
            p.set_default_timeout(16000)
            p.add_init_script(GUARD)
            if seed is not None:
                p.add_init_script("let labRand="+str(int(seed))+";Math.random=()=>((labRand=(Math.imul(1664525,labRand)+1013904223)>>>0)/4294967296)")
            p.on('pageerror',lambda e: errors.append(str(e)[:360]))
            p.on('console',lambda m: errors.append(m.text[:200]) if m.type=='error' else None)
            p.on('request',lambda r: errors.append(r.url[:160]) if r.url.split('?')[0]!=doc.as_uri() else None)
            p.on('websocket',lambda s: errors.append('websocket'))
            p.goto(doc.as_uri()+'?test=1&nolock=1')
            ready(p)
            yield p
            errors.extend(p.evaluate("[...__EPEX_ERRS__,...lockRequests,!!document.pointerLockElement,!!document.fullscreenElement].filter(Boolean)"))
            assert not errors,errors[:8]
        except Exception:
            print('Browser errors',errors[:6],flush=True)
            raise
        finally:
            browser.close()

def ready(p):
    p.wait_for_function("!!window.__rangeGame && __rangeGame.testMode && navigator.webdriver && window.__EPEX_NOLOCK__")

def play(p,field='quay',bots=0,mode='ffa',limit=20,level='normal'):
    p.click('#menu-solo-game')
    for key,value in [('map',field),('mode',mode),('diff',level)]:
        p.click(f'#sg-{key} [data-v="{value}"]')
    p.fill('#sg-bots',str(bots))
    p.fill('#sg-kill',str(limit))
    p.click('#sg-start')
    if p.locator('#kit-deploy').count():
        p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.roundTime>.6 && __rangeGame.switchCd<=0")
    assert p.evaluate("__rangeGame.mapId") == field

def snapshot(p,folder,name):
    p.screenshot(path=folder/(name+'.jpg'),quality=94)

def event(p,pressed,button=0):
    p.locator('#range-canvas').dispatch_event('mousedown' if pressed else 'mouseup',{'button':button,'buttons':1<<button if pressed else 0})
