"""Guarded real-time Edge/Chrome comparison. Use --software only with a local file."""
import argparse, hashlib, json, math, statistics as stats
from pathlib import Path
from lab import ROOT, GUARD, STANDALONE, ready, test_site
from playwright.sync_api import sync_playwright

V8 = ROOT/'backups/epex-20261222-before-v9/EPEX单机版.html'
OUT = ROOT/'output/epex-v9'

OBSERVE="""() => {
  const g=__rangeGame, gl=g.renderer.getContext(), dbg=gl.getExtension('WEBGL_debug_renderer_info')
  const R=g.renderer, canvas=R.domElement
  const t=performance.now.bind(performance)
  const bench=window.bench={rows:[],raf:[],events:[],started:0}
  const phase=label=>{bench.phase=label;bench.events.push([label,t()]);bench.lastEvent=t()}
  window.phase=phase
  const frame=tick=>{bench.raf.push([tick,t()]);requestAnimationFrame(frame)}
  requestAnimationFrame(frame)
  const button=(button,down)=>canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',
    {button,buttons:down?(button?2:1):0,bubbles:true,cancelable:true}))
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
  const info=R.info
  info.autoReset=false
  const old=g.render,update=g.updatePlaying
  let logic=0
  g.updatePlaying=function(...args){
    const s=t()
    if(g.state==='playing'){
      const dt=Math.min(.1,args[0]), b=bench
      if(!b.started){b.started=s;phase('enter');g.settings.invincible=true;g.player.spawnProtect=500}
      if(b.turn){
        const sign=Math.sin((s-b.started)*.0025)>0?1:-1
        const n=dt*b.hz
        b.pending+=n
        while(b.pending>=1){
          document.dispatchEvent(new MouseEvent('mousemove',{movementX:sign*Math.max(1,Math.round(3800/b.hz)),bubbles:true}))
          b.mouse++
          b.pending--
        }
      }
    }
    update.apply(this,args)
    logic+=t()-s
  }
  g.render=function(...args){
    const s=t()
    info.reset()
    old.apply(this,args)
    const e=t()
    bench.rows.push([bench.phase,s,e-s,logic,canvas.width,canvas.height,info.render.calls,info.render.triangles,
      g._rawDt*1000,info.programs.length,g.player.yaw,g.state,g.stats?.shots||0])
    logic=0
  }
  bench.hz=1000;bench.mouse=0;bench.pending=0
  bench.set=label=>{
    if(label==='turn'){bench.turn=true;key('KeyD',true)}
    if(label==='fire'){button(0,true)}
    if(label==='ads'){key('KeyD',false);button(0,false);button(2,true)}
    if(label==='smoke'){
      const s=g.player.pos.clone(),a=g.abilityWorld
      s.x-=Math.sin(g.player.yaw)*3;s.z-=Math.cos(g.player.yaw)*3
      a.spawnSmoke(s,1.3)
    }
    if(label==='swap'){button(0,false);button(2,false);key('Digit2',true);key('Digit2',false)}
    if(label==='end'){bench.turn=false;key('KeyD',false);button(2,false);button(0,false)}
    phase(label)
  }
  phase('menu')
  document.getElementById('kit-deploy')?.addEventListener('click',()=>phase('deploy'),true)
  return {gpu:dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),attrs:gl.getContextAttributes(),gfx:{...g.settings.gfx},
    dpr:devicePixelRatio,canvas:[canvas.width,canvas.height],v:[innerWidth,innerHeight]}
}"""

RUN="""async ({phases,ms,hz})=>{
  const g=__rangeGame
  bench.hz=hz
  for(const label of phases) {
    bench.set(label)
    await new Promise(r=>setTimeout(r,ms))
  }
  bench.set('end')
  return {rows:bench.rows,raf:bench.raf,events:bench.events,mouse:bench.mouse,started:bench.started,
    state:g.state,bots:g.bots.length,shots:g.stats.shots,weapon:g.gun.current,settings:g.settings.gfx,match:g.roundTime}
}"""

def summary(values):
    v=sorted(values)
    if not v:return {}
    def percentile(q):return round(v[math.ceil(q*len(v))-1],2)
    return dict(n=len(v),avg=round(stats.mean(v),2),p50=percentile(.5),p95=percentile(.95),
                p99=percentile(.99),worst=round(v[-1],2),over17=sum(x>17 for x in v),over33=sum(x>33.4 for x in v))

def report(result):
    rows=result['rows']
    active=[r for r in rows if r[11]=='playing']
    assert len(active)>2,(result['state'],len(active))
    groups={}
    for a,b in zip(active,active[1:]):
        group=groups.setdefault(b[0],[])
        group.append([b[1]-a[1],b[2],b[3],b[8],*b[4:8],b[9]])
    totals={}
    for label,group in groups.items():
        details={k:summary(v) for k,v in zip(['interval','render','logic','gameDt','width','height','calls','tris','programs'],zip(*group))}
        totals[label]=details
        a=details['interval']
        print('  %-7s %4s frames  med %6.2f  p95 %6.2f  p99 %6.2f  max %7.2f  >33ms %3d  %4dx%-4d'%
          (label,a['n'],a['p50'],a['p95'],a['p99'],a['worst'],a['over33'],details['width']['p50'],details['height']['p50']), flush=True)
    return totals

def main(o):
    source=V8 if o.before else STANDALONE
    if o.source:source=Path(o.source).resolve()
    assert not (o.public and (o.software or o.source or o.before or o.probe or o.jitless))
    assert not (o.source and not source.is_relative_to(ROOT))
    target=test_site() if o.public else source.as_uri()
    OUT.mkdir(exist_ok=True,parents=True)
    args=['--mute-audio']
    if o.software:args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader']
    if o.jitless:args+=['--js-flags=--jitless']
    if o.tag is None:o.tag=('v8-' if o.before else 'current-')+o.channel+('-cpu' if o.software else '-gpu')
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=o.channel,headless=True,args=args)
        try:
            page=browser.new_page(viewport=dict(width=o.width,height=o.height),device_scale_factor=o.dpr,locale='zh-CN',service_workers='block')
            if not o.public:page.context.set_offline(True)
            page.add_init_script(GUARD)
            if o.rate>1:
                page.context.new_cdp_session(page).send('Emulation.setCPUThrottlingRate',{'rate':o.rate})
            if o.no_aa:
                page.add_init_script("""localStorage.setItem('epex.offline.settings.v2',JSON.stringify({
                    gfxDefaultsV2:true,gfx:{antialias:false}}))""")
            page.add_init_script("let rand9=4231;Math.random=()=>((rand9=(Math.imul(1664525,rand9)+1013904223)>>>0)/4294967296)")
            page.on('pageerror',lambda e:errors.append(str(e)[:240]))
            page.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
            page.set_default_timeout(30000)
            res=page.goto(target,wait_until='domcontentloaded',timeout=65000)
            if o.public:assert res.status==200 and not res.request.redirected_from and res.body()==source.read_bytes()
            ready(page)
            page.click('#menu-solo-game')
            for field,value in [('map',o.field),('mode',o.mode)]:page.click(f'#sg-{field} [data-v="{value}"]')
            page.fill('#sg-bots',str(o.bots));page.fill('#sg-kill','60')
            page.click('#sg-start')
            page.wait_for_selector('#kit-deploy')
            if o.probe:page.evaluate((OUT/'debug'/o.probe).read_text('utf8'))
            info=page.evaluate(OBSERVE)
            info.update(version=browser.version,sha256=hashlib.sha256(source.read_bytes()).hexdigest())
            print(o.tag,info['version'],info['gpu'],info['attrs']['antialias'],info['canvas'],flush=True)
            page.click('#kit-deploy')
            page.wait_for_function('bench.started&&__rangeGame.roundTime>.65')
            if o.trace:
                cdp=page.context.new_cdp_session(page)
                cdp.send('Profiler.enable')
                cdp.send('Profiler.setSamplingInterval',{'interval':300})
                cdp.send('Profiler.start')
                cdp.send('Performance.enable')
            results=page.evaluate(RUN,dict(phases=o.phases.split(','),ms=o.ms,hz=o.hz))
            if o.trace:
                results['metrics']={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
                cpu=cdp.send('Profiler.stop')['profile']
                (OUT/(o.tag+'.cpuprofile')).write_text(json.dumps(cpu),'utf8')
            assert not page.evaluate('[...__EPEX_ERRS__,...lockRequests,!!document.pointerLockElement,!!document.fullscreenElement].filter(Boolean)')
            assert not errors,errors
            assert results['state']=='playing' and results['bots']==o.bots
            if 'fire' in o.phases:assert results['shots']>0
            if o.shot:page.screenshot(path=OUT/(o.tag+'.jpg'),quality=93,scale='css')
            if o.probe:results['debug']=page.evaluate('window.probeResult?.()')
            sums=report(results)
            first=next(r for r in results['rows'] if r[11]=='playing')
            print('First gameplay render %.2f ms, update %.2f ms'%(first[2],first[3]),flush=True)
            results.update(info=info,options=vars(o),totals=sums)
            (OUT/(o.tag+'.json')).write_text(json.dumps(results,ensure_ascii=False),'utf8')
            if o.enter_limit:
                assert first[2]<o.enter_limit,('first game frame blocked',first[2],o.enter_limit)
            if o.limit:
                slow={label:d['interval']['p95'] for label,d in sums.items() if label!='enter' and d['interval']['p95']>o.limit}
                assert not slow,('p95 frame intervals over budget',o.limit,slow)
        except Exception:
            print('Script errors',errors[:5])
            raise
        finally:
            browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ['before','public','software','shot','jitless','no-aa','trace']:p.add_argument('--'+k,action='store_true')
    for k in ['source','tag','probe']:p.add_argument('--'+k)
    for k,d in [('width',2560),('height',1600),('bots',7),('ms',1650),('hz',1000)]:
        p.add_argument('--'+k,type=int,default=d)
    p.add_argument('--limit',type=float,default=0)
    p.add_argument('--enter-limit',type=float,default=0)
    p.add_argument('--dpr',type=float,default=1)
    p.add_argument('--rate',type=float,default=1)
    p.add_argument('--channel',choices=['msedge','chrome'],default='msedge')
    p.add_argument('--field',default='arena')
    p.add_argument('--mode',default='ffa')
    p.add_argument('--phases',default='idle,turn,fire,ads,smoke,swap')
    main(p.parse_args())
