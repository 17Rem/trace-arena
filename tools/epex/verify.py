"""Exercise an isolated, renamed EPEX file. Mouse events never leave headless Chromium."""
from base64 import b64encode
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import shutil
import time

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
args = argparse.ArgumentParser()
args.add_argument('--channel', choices=('chrome', 'msedge', 'chromium'), default='chrome')
args.add_argument('--release', action='store_true', help='Validate and run the packaged download')
args.add_argument('--live', choices=('ffa', 'tdm', 'duel'), help='Let the local bots finish in real time')
args.add_argument('--field', choices=('quay','court','polar','ridge','arena','forts'), help='Map for a live round')
opts = args.parse_args()
out = root / 'output' / ('epex-qa-' + opts.channel + ('-' + opts.live if opts.live else ''))
out.mkdir(exist_ok=True, parents=True)

def live(p, mode):
    """Use only menu controls and ordinary in-page inputs. Do not change score or time."""
    start_match(p, mode)
    fire(p)
    p.keyboard.press('r')
    start = time.monotonic()
    elapsed = -16
    while True:
        state = current(p)
        wall = time.monotonic() - start
        if wall - elapsed >= 15 or state['state'] == 'results':
            elapsed = wall
            print('wall', round(wall,1), 'game', state['clock'], 'kills',
                  [r['kills'] for r in state['score']], flush=True)
        if state['state'] == 'results':
            break
        assert wall < 3600 and not errors, errors
        p.wait_for_timeout(1500)
    assert state['result']['reason'] == 'killLimit'
    assert max(state['result']['teamScores'] if mode=='tdm' else [r['kills'] for r in state['score']])==state['goal']
    assert p.evaluate("__rangeGame.loadLocalProfile().matches") == 1
    snap(p, 'final')
    (out / 'match.json').write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding='utf8')
    p.click('#local-replay')
    if mode=='duel':assert p.is_visible('#single-guns') and not p.is_visible('#kit-weapons')
    p.click('#kit-deploy')
    fire(p)
    assert current(p)['mode']==mode
    assert p.evaluate("__rangeGame.loadLocalProfile().matches") == 1

def snap(p, name):
    p.screenshot(path=out/(name+'.jpg'), quality=94)

def current(p):
    data = p.evaluate("""() => ({
        state: JSON.parse(render_game_to_text()), locks:lockRequests,
        active: !!document.pointerLockElement || !!document.fullscreenElement,
        errors: window.__EPEX_ERRS__
    })""")
    assert not data['locks'] and not data['active'] and not data['errors'], data
    return data['state']

def start_match(p, mode):
    p.click('#menu-solo-game')
    game_map = (opts.field if opts.live else None) or ('arena' if mode == 'ffa' else 'forts')
    p.click(f'#sg-mode [data-v="{mode}"]')
    p.click(f'#sg-map [data-v="{game_map}"]')
    p.locator('#sg-kill').fill('20')
    p.click('#sg-start')
    p.click('#kit-deploy')
    p.wait_for_function('__rangeGame.state==="playing" && __rangeGame.roundTime>.05')
    s = current(p)
    assert s['mode']==mode and s['map']==game_map and s['goal']==20 and len(s['bots'])==7
    snap(p, mode+'-play')

def fire(p):
    p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.switchCd<=0")
    before = current(p)['player']['shots']
    target = p.locator('#range-canvas')
    # In-page MouseEvents only. These cannot click the user's desktop or move its cursor.
    target.dispatch_event('mousedown', {'button':0, 'buttons':1})
    try:
        p.wait_for_function("n => __rangeGame.stats.shots >= n + 5", arg=before, timeout=6000)
    finally:
        target.dispatch_event('mouseup', {'button':0, 'buttons':0})
    assert current(p)['player']['shots'] >= before+5

def verify(p):
    p.wait_for_function('Object.values(__rangeGame.audio.samples || {}).flat().length===68')
    assert current(p)['samples']==68 and p.evaluate('!__rangeGame.audio._bell && __rangeGame.audio.footfalls.length===11520')
    assert p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--amber').trim()") == '#f2a24a'
    for key in ('#menu-play','#menu-create','#menu-rooms'):
        assert not p.is_visible(key)
    snap(p,'menu')
    p.fill('#menu-nick','青岚')
    p.keyboard.press('Tab')
    p.click('#menu-weapon-data')
    p.wait_for_timeout(300)
    snap(p, 'weapon-data')
    p.keyboard.press('Escape')
    p.click('#menu-operator')
    p.wait_for_timeout(300)
    snap(p,'operator')
    p.keyboard.press('Escape')
    p.click('#btn-settings')
    snap(p, 'settings')
    p.click('#btn-settings-close')
    start_match(p,'ffa')
    assert p.evaluate('__rangeGame.settings.endless')
    fire(p)
    p.keyboard.down('Tab')
    p.wait_for_selector('#mp-scoreboard:visible')
    snap(p,'tab')
    p.keyboard.up('Tab')
    assert p.is_hidden('#mp-scoreboard')

    # Start one elimination short. Use the game's own damage and elimination
    # handlers for the last kill, including a player death from a bot bullet.
    p.evaluate("""() => {
        const g=__rangeGame, b=g.bots[0];
        g.player.spawnProtect=0; b.kills=g.goal-1; g.onPlayerHit(1000,b.pos,false,b);
    }""")
    def check(name, verdict, reason, total):
        p.wait_for_selector('#mp-end:visible', timeout=5000)
        s=current(p)
        r=s['result']
        assert s['state']=='results' and r['verdict']==verdict and r['reason']==reason, s
        assert p.locator('#mp-end .ms-row:not(.ms-headrow)').count()==8
        assert p.locator('#mp-end .ms-row.me').count()==1
        assert p.is_hidden('#pause') and p.is_hidden('#settings') and p.is_hidden('#loadout-pop')
        assert p.is_hidden('#death') or not p.locator('#death').evaluate("e=>e.classList.contains('on')")
        assert p.evaluate('__rangeGame.loadLocalProfile().matches')==total
        for button in ['#local-home','#local-replay']:
            box=p.locator(button).bounding_box()
            assert box and 0 <= box['y'] and box['y']+box['height']<=p.viewport_size['height']+1, box
        p.wait_for_timeout(320)
        assert current(p)['clock']==s['clock'] and current(p)['result']==r
        assert p.evaluate('__rangeGame.loadLocalProfile().matches')==total
        snap(p,name)
        return r
    loss=check('ffa-bot','loss','killLimit',1)
    assert loss['winner']=='bot-0' and loss['scores'][0]['deaths']==1
    p.click('#local-replay')
    p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.state === 'playing'")
    assert current(p)['player']['kills']==0 and current(p)['player']['deaths']==0
    fire(p)
    p.evaluate("""() => {
        const g=__rangeGame, b=g.bots[0];
        b.spawnProtect=0; g.kills=g.goal-1; g.stats.kills=g.kills;
        g.onBotHit(b, {point:b.pos.clone()}, true, 300);
    }""")
    win=check('ffa-win','win','killLimit',2)
    assert win['winner']=='local-player' and win['scores'][0]['kills']==20
    assert p.evaluate('__rangeGame.loadLocalProfile().kills')==20
    p.keyboard.press('Escape')
    p.wait_for_selector('#menu-solo-game:visible')
    start_match(p,'tdm')
    # TDM must use the whole team even when every individual is below the goal.
    p.evaluate("""() => {
        const g=__rangeGame;
        g.kills=4; g.bots[1].kills=9; g.bots[3].kills=7; g.bots[0].kills=8;
    }""")
    r=check('tdm-win','win','killLimit',3)
    assert r['winnerTeam']==0 and r['teamScores']==[20,8]
    p.click('#local-replay')
    p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.state === 'playing'")
    p.keyboard.press('F2')
    p.wait_for_selector('#pause:visible')
    p.click('#btn-pause-settings')
    p.evaluate("""() => {
        const g=__rangeGame;
        g.settings.endless=false; g.bots[0].kills=12; g.bots[2].kills=8;
    }""")
    r=check('tdm-loss','loss','killLimit',4)
    assert r['winnerTeam']==1
    p.click('#local-replay')
    p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.state === 'playing'")
    p.evaluate("""() => {
        const g=__rangeGame;
        g.roundTime=299.92; g.kills=4; g.bots[0].kills=4;
    }""")
    p.wait_for_function("__rangeGame.roundTime>300.2")
    assert current(p)['state']=='playing' and '用时 05:00' in p.locator('#diff-hud').inner_text()
    p.evaluate("__rangeGame.roundTime=782;__rangeGame.kills=20")
    r=check('tdm-time','win','killLimit',5)
    assert r['teamScores']==[20,4] and '13:02' in p.locator('#mp-end-kicker').inner_text()
    p.click('#local-home')
    p.click('#menu-solo')
    p.keyboard.press('1')
    p.wait_for_function("__rangeGame.settings.weapon==='vx9'")
    fire(p)
    p.keyboard.press('r')
    p.wait_for_function('__rangeGame.ammo.vx9.mag===27')
    snap(p,'range')
    p.evaluate("__rangeGame.roundTime=__rangeGame.dur-.05")
    p.wait_for_selector('#result:visible')
    assert p.is_hidden('#mp-end')
    assert p.evaluate('__rangeGame.loadLocalProfile().matches')==6
    p.click('#btn-menu')
    assert p.locator('#local-count').inner_text() == '6'
    p.reload()
    p.wait_for_function("typeof window.render_game_to_text==='function'")
    assert p.locator('#menu-nick').input_value()=='青岚'
    p.click('#menu-news')
    assert p.locator('#pf-matches').inner_text()=='6'
    snap(p,'profile')
    p.click('#news-ok')
    start_match(p,'ffa')
    p.evaluate("""() => {
        const g=__rangeGame;
        g.settings.endless=true; g.roundTime=299.95; g.kills=9; g.bots[0].kills=9;
    }""")
    p.wait_for_function("__rangeGame.roundTime>300.2")
    assert current(p)['state']=='playing' and current(p)['duration'] is None
    p.evaluate("__rangeGame.roundTime=3903; __rangeGame.bots[1].kills=20")
    r=check('ffa-tie','loss','killLimit',7)
    assert r['rank']==2 and r['sharedRank'] and '65:03' in p.locator('#mp-end-kicker').inner_text()
    p.click('#local-replay')
    p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.state==='playing'")
    p.keyboard.press('F2')
    p.click('#btn-mp-leave')
    p.click('#btn-confirm-ok')
    p.wait_for_selector('#menu-solo-game:visible')
    assert p.evaluate('__rangeGame.loadLocalProfile().matches')==7
    p.click('#menu-solo')
    p.keyboard.press('1')
    p.wait_for_function("__rangeGame.settings.weapon==='vx9'")
    fire(p)
    assert current(p)['duration'] is None and current(p)['map']=='range'
    print('FFA, TDM, win, loss, overtime, rematch, profile, training and exit passed', flush=True)

with TemporaryDirectory(prefix='EPEX-') as folder, sync_playwright() as driver:
    doc=Path(folder)/'EPEX isolated 单机.html'
    source=root/'EPEX单机版.html'
    bundle=source.read_bytes()
    clips=list((root/'public/epex/assets/audio/user').glob('*.mp3'))
    keep=[c for c in clips if not c.stem.startswith('head_')]
    assert len(clips)==74 and len(keep)==68
    assert all((b64encode(c.read_bytes()) in bundle)==(c in keep) for c in clips)
    for bank in ('steps.wav','duel.wav'):
        assert b64encode((root/'tools/epex/foley'/bank).read_bytes()[44:]) in bundle
    assert b'_bell' not in bundle and b'o-bellvol' not in bundle
    if opts.release:
        from package_release import DEST, release_bytes
        source=DEST/'TRACE.html'
        assert source.read_bytes()==release_bytes(bundle), 'Unexpected changes in packaged game'
    shutil.copyfile(source,doc)
    assert list(doc.parent.iterdir())==[doc]
    assert doc.read_bytes()==source.read_bytes()
    b=driver.chromium.launch(channel=opts.channel,headless=True,args=['--enable-unsafe-swiftshader','--mute-audio'])
    p=b.new_page(viewport={'width':1366,'height':768}, locale='zh-CN', service_workers='block')
    p.context.set_offline(True)
    p.set_default_timeout(16000)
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
    errors, requests = [], []
    p.on('request',lambda r: requests.append(r.url))
    p.on('websocket',lambda s: errors.append('unexpected websocket'))
    p.on('pageerror',lambda e: errors.append(str(e)[:260]))
    p.on('console',lambda m: errors.append(m.text[:260]) if m.type=='error' else None)
    p.goto(doc.as_uri()+'?test=1&nolock=1')
    assert p.evaluate("navigator.webdriver && window.__EPEX_NOLOCK__ === true && __rangeGame.testMode")
    try:
        if opts.live:
            p.evaluate("__rangeGame.settings.gfx.fpsCap=60")
            live(p,opts.live)
        else:
            verify(p)
        current(p)
        assert all(r.split('?')[0]==doc.as_uri() for r in requests),requests
        assert not errors, errors
        print(opts.channel, b.version, 'offline, no network, no pointer, keyboard lock or fullscreen requests')
    except Exception:
        print(errors[:4], p.evaluate('window.render_game_to_text?.()'), flush=True)
        snap(p,'failed')
        raise
    finally:
        b.close()
