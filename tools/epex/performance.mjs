// The live score strip belongs to the arena OR to the range. Neither should
// invalidate the other's HTML when a pellet, frame counter, or magazine changes.
export function tuneFrames(path,source,replace,splice){
  const patch=(a,b)=>{source=replace(source,a,b)}
  const cut=(a,b,c)=>{source=splice(source,a,b,c)}
  if(path==='range/game/config.js'){
    patch('res: 1, adaptiveResolution: false,\n    lightGrenadeSmoke: mobile,',
      'res: 1, adaptiveResolution: !mobile,\n    lightGrenadeSmoke: true,')
  }
  if(path==='range/game/gun.js'){
    source="import {skipHiddenParts} from 'epex-extra/visible-parts.js';\n"+source
    patch('      this.spinPivot.add(model);','      skipHiddenParts(model);\n      this.spinPivot.add(model);')
  }
  if(path==='range/game/hud.js'){
    patch('    const on = t > 0;\n    this.el.spawnShield.classList.toggle(\'on\', on);\n    if (on && this.el.spawnShieldT) this.el.spawnShieldT.textContent = t.toFixed(1);',
      `    const on=t>0, label=on?t.toFixed(1):'';
    if(this._shieldTimer===label)return;
    this._shieldTimer=label;
    this.el.spawnShield.classList.toggle('on',on);
    if(on && this.el.spawnShieldT)this.el.spawnShieldT.textContent=label;`)
    source="import {fireMode} from 'epex-extra/arsenal.mjs';\n"+source
    cut('  setStats(s) {','  /** 槽位条：',
      "  setStats(s,arena=false) {\n"+
      "    const write=(el,v)=>{if(el&&el.textContent!==String(v))el.textContent=v};\n"+
      "    const e=this.el;write(e.shots,s.shots);write(e.dmg,Math.round(s.dmg));\n"+
      "    write(e.acc,s.shots?((s.hits/s.shots)*100).toFixed(1)+'%':'0.0%');\n"+
      "    write(e.head,s.heads);write(e.kill,s.kills);write(e.fps,s.fps);write(e.clock,s.clock||'');\n"+
      "    e.fire.classList.toggle('off',!arena&&!s.fireback);\n"+
      "    if(arena)return;\n"+
      "    write(e.mode,MODES[s.mode]?.name||'');write(e.diff,'人机 · 同玩家');\n"+
      "    write(e.fire,s.fireback?'受击边缘提示 开':'受击边缘提示 关');\n"+
      "  }\n\n")
    // A fresh damage float starts its CSS animation on insertion. Alternate
    // equivalent keyframes for reused nodes, no synchronous layout per hit.
    patch('    void this.el.hitmark.offsetWidth;',
      "    const marker=this.el.hitmark;marker.classList.toggle('repeat-fx');")
    cut("    item.el.style.animation = 'none';",'\n  }',
      "    item.el.classList.toggle('repeat-fx');")
    cut('    /* 强制触发动画：元素刚 append','    const isVec = !!(anchorPos && anchorPos.isVector3);')
    // Never query another target's DOM rect. Share screen-space anchors by
    // actor so bursts on two nearby players stay attached to the right one.
    cut('    /* ★ 顺序很重要：**先更新合并数字','    this._updateDamageSums(dt, camera, width, height);')
    patch('    item.bot = (anchorPos && anchorPos.isVector3) ? null : anchorPos;',
      '    item.anchor=anchorPos;item.bot=anchorPos?.pos?anchorPos:null;')
    cut('      // 固定显示在血条左侧：','      item.el.style.opacity = String(clamp(item.t / 0.45, 0, 1));',
      "      const dist=camera.position.distanceTo(item.pos);\n"+
      "      item.cx=px-80*clamp(1-(dist-14)/90,.55,1)-33;item.cy=py-9;\n"+
      "      item.el.style.display='block';\n"+
      "      item.el.style.translate=(item.cx+32).toFixed(1)+'px '+item.cy.toFixed(1)+'px';\n")
    cut('    const alive = this.dmgFloats.filter','    this.dmgFloats.push({',
      "    let occupied=0;\n"+
      "    for(const f of this.dmgFloats)if(f.anchor===anchorPos)occupied|=1<<f.stagger;\n"+
      "    let stagger=0;while(stagger<5&&(occupied&(1<<stagger)))stagger++;\n")
    patch("    this.dmgFloats.push({\n      el,", "    this.dmgFloats.push({\n      el,anchor:anchorPos,")
    cut('      /* ★ 水平位置：与合并数字','      /* ★ 距离缩放必须烘进创建时的字号',
      "      let centerX=px-80*clamp(1-(dist-14)/90,.55,1)-33,yEnd=py-9-rise;\n"+
      "      for(const sum of this.dmgSums.values()){\n"+
      "        if(sum.anchor!==it.anchor||sum.el.style.display==='none')continue;\n"+
      "        centerX=sum.cx;yEnd=sum.cy+(sum.head?17:14)+gap;break;\n"+
      "      }\n"+
      "      const travel=Math.max(8,py-9-yEnd);\n"+
      "      const y=yEnd+it.stagger*17;\n"+
      "      it.el.style.display='block';it.el.style.translate=centerX.toFixed(1)+'px '+y.toFixed(1)+'px';\n")
    patch("    this.el.banner.className = \x60banner \x24{cls}\x60;\n    void this.el.banner.offsetWidth;",
      "    const again=this.el.banner.classList.contains('repeat-fx');\n"+
      "    this.el.banner.className='banner '+cls+(again?'':' repeat-fx');")
    cut('    this.el.wName.textContent = ', '    this.el.weapon.classList.toggle(',
      "    if(this._displayedGun!==id){\n"+
      "      this._displayedGun=id;\n"+
      "      this.el.wName.textContent=w.name;\n"+
      "      this.el.wMode.textContent=fireMode(w);\n"+
      "      this.el.wRes.textContent=w.id==='cr7'?'能量武器':w.knife?'':w.role;\n"+
      "    }\n"+
      "    if(!this._magNode){\n"+
      "      this._magNode=document.createTextNode('');this._reserveNode=document.createElement('small');\n"+
      "      this.el.wMag.replaceChildren(this._magNode,this._reserveNode);\n"+
      "    }\n"+
      "    this._magNode.data=w.knife?'—':String(mag);\n"+
      "    const extra=w.knife?'':' / '+reserve;\n"+
      "    if(extra!==this._reserveNode.textContent)this._reserveNode.textContent=extra;\n"+
      "    this.el.wMag.classList.toggle('low',!w.knife&&mag<=Math.max(1,Math.floor(w.mag*.25)));\n")
  }
  if(path!=='range/game/main.js')return source
  source="import {AdaptiveResolution,renderRatio,requestMSAA,softwareGL,runtimeGraphics,graphicsNotice} from 'epex-extra/frame-budget.mjs';\n"+source
  patch('import { FrameCadence, AdaptiveResolution }','import { FrameCadence }')
  patch('    this._antialiasRequested = this.settings.gfx.antialias === true;',
    '    this._antialiasRequested=requestMSAA(this.settings.gfx);')
  patch('    const aaPending = aa !== this._antialiasRequested;',
    `    const wanted=aa&&!(this.softwareRenderer&&this.settings.gfx.adaptiveResolution);
    const aaPending=wanted!==this._antialiasRequested;`)
  patch('    const actualAttributes = this.renderer.getContext().getContextAttributes();',
    `    this.softwareRenderer=softwareGL(this.renderer.getContext());
    const actualAttributes = this.renderer.getContext().getContextAttributes();`)
  patch('    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));',
    `    this._adaptiveResolution=new AdaptiveResolution();
    this._adaptiveResolutionEnabled=this.settings.gfx.adaptiveResolution===true;
    this.renderer.setPixelRatio(renderRatio(this,this.resolveIsTouch(),window.devicePixelRatio));`)
  patch('    this._adaptiveResolution = new AdaptiveResolution();','')
  patch('  applyGfx() {\n    const gfx = this.settings.gfx;',
    `  applyGfx() {
    const gfx=runtimeGraphics(this);
    if(this.softwareRenderer)this.syncLowLatencyUI();`)
  cut('  _syncRenderRatio() {','    if (this.renderer.getPixelRatio() !== ratio)',
    `  _syncRenderRatio() {
    const ratio=renderRatio(this,this.resolveIsTouch(),window.devicePixelRatio);
`)
  patch("    $('btn-lowlatency-reload').classList.toggle('hidden',", "    graphicsNotice(this);\n    $('btn-lowlatency-reload').classList.toggle('hidden',")
  patch('    const started = probe ? performance.now() : 0;',
    '    const started = (probe || this._adaptiveResolutionEnabled) ? performance.now() : 0;')
  patch('        if (this._adaptiveResolution.observe(rawDt * 1000, budgetMs)) this._syncRenderRatio();',
    `        const target=this.softwareRenderer?Math.max(25,budgetMs):budgetMs;
        if(this._adaptiveResolution.observe(rawDt*1000,target,this._lastLogicMs,this.softwareRenderer?2:undefined))this._syncRenderRatio();`)
  patch('    this.render();\n    if (probe) probe(now, performance.now() - started);',
    `    if(this._adaptiveResolutionEnabled)this._lastLogicMs=performance.now()-started;
    this.render();
    if (probe) probe(now, performance.now() - started);`)
  patch('      this._speedEl.style.opacity = k.toFixed(2);',
    `      const alpha=k.toFixed(2);
      if(this._windOpacity!==alpha){
        this._windOpacity=alpha;
        this._speedEl.style.opacity=alpha;
        this._speedEl.classList.toggle('wind-moving',+alpha>0);
      }`)
  source="import {visualPool} from 'epex-extra/visible-parts.js';\n"+source
  patch('    this.effects = new Effects(this.scene);','    this.effects = visualPool(this.scene,Effects);')
  source="import {createMapQueue,releaseWorld} from 'epex-extra/prepare-map.js';\n"+source
  patch('  bindOffline(game,WEAPONS,ABILITIES);',
    '  bindOffline(game,WEAPONS,ABILITIES);\n  game.mapQueue=createMapQueue(game,buildWorld);')
  cut('    if (this.world) {\n      this.world.disposeSurfaceMaps();','    this.world.setGraphics(this.settings.gfx);',
    '    releaseWorld(this.world);\n    this.world=this.mapQueue?.take(id) || buildWorld(this.scene,id);\n')
  patch('    this.world.setGraphics(this.settings.gfx);','    this.world.setGraphics(runtimeGraphics(this));')
  patch("      const map = mapChoice === 'random' ? rotation[Math.floor(Math.random()*rotation.length)] : mapChoice;",
    '      const map = this.mapQueue.selected(mapChoice);')
  patch('      this.mpPrevMap = this.mapId;\n      this.setMap(map);',
    '      this.mpPrevMap = this.mapId;\n      this.setMap(map);\n      this.mapQueue.cancel();')
  // The previous release deleted gfxTouched on save. Migrate only an exact
  // desktop default profile. Custom graphics and all explicit v3 choices win.
  patch('    delete d.gfxTouched;',
    "    if(!mobile&&!saved.tracePerformance&&!saved.gfxTouched){\n"+
    "      const before={...defaultGraphics(false),adaptiveResolution:false,lightGrenadeSmoke:false};\n"+
    "      if(Object.keys(before).every(k=>oldGfx[k]===before[k])){\n"+
    "        d.gfx.adaptiveResolution=d.gfx.lightGrenadeSmoke=true;\n"+
    "      }\n"+
    "    }\n"+
    "    d.tracePerformance=true;\n    delete d.gfxTouched;")
  patch('    const cap = this.fpsCap();\n    if (!this._frameCadence.shouldRender(now, cap)) {',
    "    const idle=this.state==='menu'||this.state==='over'||this.traceModal;\n"+
    "    const cap=idle?30:this.fpsCap();\n    if (!this._frameCadence.shouldRender(now, cap)) {")
  patch("    this.hud.setStats(data);","    this.hud.setStats(data,this.mpLocalSim);")
  // Skip allocations and formatting when no visible counter changes.
  patch('    const s = this.stats;\n    const clock = this.mpLocalSim || this.settings.endless',
    "    const s=this.stats;\n"+
    "    const sec=Math.floor(this.mpLocalSim||this.settings.endless?this.roundTime:Math.max(0,this.dur-this.roundTime));\n"+
    "    const p=this._traceHud||={};\n"+
    "    if(!force && p.shots===s.shots&&p.hits===s.hits&&p.dmg===s.dmg&&p.heads===s.heads&&p.kills===this.kills&&\n"+
    "      p.fps===this.fps&&p.sec===sec&&p.mode===this.settings.mode&&p.fireback===this.settings.fireback&&p.endless===this.settings.endless)return;\n"+
    "    p.shots=s.shots;p.hits=s.hits;p.dmg=s.dmg;p.heads=s.heads;p.kills=this.kills;p.fps=this.fps;p.sec=sec;\n"+
    "    p.mode=this.settings.mode;p.fireback=this.settings.fireback;p.endless=this.settings.endless;\n"+
    "    const clock = this.mpLocalSim || this.settings.endless")
  cut('    const key = JSON.stringify(data);','    this.hud.setStats(data,this.mpLocalSim);')
  patch("    if (this.mpActive) this.mpHudTop();   // 联机顶栏：房间名 / 模式 / 时间 / 比分",
    "    if(this.mpActive && !this.mpLocalSim)this.mpHudTop();")
  patch("    const scores = [0, 0];\n    if (this.mpMode !== 'tdm') return scores;",
    "    const scores=this._localTotals||=[0,0];scores[0]=scores[1]=0;\n"+
    "    if(this.mpMode!=='tdm')return scores;")
  patch("    const modeEl = $('mode-hud');",
    "    if(this.mpLocalSim){\n"+
    "      const top=this._traceScore||={};\n"+
    "      if(top.stats===this.stats&&top.t===t&&top.limit===limit&&top.blue===blue&&top.red===red&&top.k===this.kills&&top.m===mode)return;\n"+
    "      Object.assign(top,{stats:this.stats,t,limit,blue,red,k:this.kills,m:mode});\n"+
    "    }\n    const modeEl = $('mode-hud');")
  patch('    this._bulletPool = [];   // 子弹对象池：连发/人多时不反复 new Vector3','')
  return source
}
