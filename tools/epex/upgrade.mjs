import {matchMaps} from './fields.mjs'
import {skills} from './bot-skill.mjs'
import {readFileSync} from 'node:fs'

// Transform a throwaway copy of the supplied modules. All substitutions are
// anchored so a changed upstream file cannot silently skip a gameplay fix.
export function upgradeModule(path,source,replace,splice) {
  const patch = (a,b) => {source = replace(source,a,b)}
  const section = (a,b,c) => {source = splice(source,a,b,c)}
  if (path === 'range/game/config.js') {
    source="import {fieldMeta} from 'epex-extra/fields.mjs';\n"+source
    patch('export const MAPS = {','export const MAPS = {\n  ...fieldMeta,')
    section("  arena: { id: 'arena', name: '决斗广场'",'\n};','')
    patch('  sens: 1.0,','  sens: 4.00,')
    patch('  fov: 104,','  fov: 103,')
  }
  if (path==='shared/range-maps.js') {
    source="import {fields} from 'epex-extra/fields.mjs';\n"+source
    section('export const RANGE_MAPS = {','  range: {','export const RANGE_MAPS = {\n  ...fields,\n')
    section('  // 地图 B：双堡对峙','export function mapDef(id)','};\n\n')
  }
  if(path==='range/game/world.js') {
    source="import {fields} from 'epex-extra/fields.mjs';\nimport {fieldWorld} from 'epex-extra/landscape.js';\nimport {bakedShadow} from 'epex-extra/ground.js';\n"+source
    patch('  const cfg = LAYOUTS[mapId] || LAYOUTS.arena;',
      '  if(fields[mapId]) return fieldWorld(scene,mapId,mapBoundaryBoxes);\n  const cfg = LAYOUTS[mapId] || LAYOUTS.arena;')
    patch('  const mapLights = group.children.filter(', '  const baked = bakedShadow(cfg.bounds,obstacles,group,0.32);\n  const mapLights = group.children.filter(')
    patch('if (shadow) shadow.visible = gfx.contactShadows !== false;', 'if (shadow) shadow.visible = gfx.contactShadows !== false;\n      baked.visible=gfx.contactShadows!==false;')
  }
  if (path==='range/game/gun.js') {
    source="import {advanceSight,centerSight,sightTexture} from 'epex-extra/optics.js';\n"+source
    section('function dotTexture() {','const DOT_TEX =', 'function dotTexture() { return sightTexture(THREE); }\n')
    patch('if (cur?.userData?.isScope && dot) {','if (dot && (cur.userData.isScope || dot.userData.adsOnly)) {')
    patch('dot.material.opacity = ck;', 'dot.material.opacity=ck*(dot.userData.reticleAlpha ?? 1);')
    // Retain only the central point during the short lens transition.
    section('function crosshairTexture() {','const CROSS_TEX =',`function crosshairTexture() {
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.beginPath(); ctx.arc(128,128,1.25,0,Math.PI*2); ctx.fill();
  return new THREE.CanvasTexture(c);
}
`)
    patch('setReticle({ size = 1.15, alpha = 0.8 } = {})', 'setReticle({ size = 1.15, alpha = 0.8, color = 0xff3b26 } = {})')
    patch('if (!d.userData.noReticleScale) d.scale.setScalar(0.0024 * size);',
      'd.material.blending=THREE.NormalBlending; d.material.toneMapped=false;\n'+
      '      d.material.color.setHex(color); d.userData.reticleAlpha=clamp(alpha,0,1);\n'+
      '      if(d.isSprite)d.scale.setScalar((d.userData.diameter??0.0024)*size);')
    patch('    this.time += dt;', '    this.time += dt;\n    this.pivot.position.set(0,0,0);')
    // Share the camera's ADS clock. Feed the change of the reference pose
    // forward, leaving the original filters to soften movement and animation.
    patch('    const adsDur = adsTimeFor(w?.kind);',
      '    const previousAds = this.ads;\n    const adsDur = adsTimeFor(w?.kind);')
    patch('    this._swTargetY = this._pos.y + (this._swDropY || 0);',
      "    this._swTargetY = this._pos.y + (this._swDropY || 0);\n"+
      "    if (ads!==previousAds && !w.knife && !holster && !this._swPhase) advanceSight(this,ads-previousAds,hip,adsPose);")
    section('    /* ★ 积分器必须等「枪身真的到位」才启动。','    // 攀爬：左手离开枪往下扒拉',
      '    if(!state.reloading && this.reloadT<=0 && this.boltT<=0 && !this.shellMode && !this._swPhase && !holster) centerSight(this,ads);\n\n')
    patch('const targetFov = ads > 0.5 ? (w.vmZoom || 42) : 56;',
       'const targetFov = 56+((w.vmZoom||42)-56)*ads;')
    patch('this.camera.fov = damp(this.camera.fov, targetFov, 24, dt);','this.camera.fov = targetFov;')
  }
  if (path==='range/game/feel.js') {
    // Exponential decay makes the visual recovery independent of frame rate.
    for (const [name,rate] of [['kick',17],['camShake',20],['shake',13]]) {
      patch('this.'+name+' = lerp(this.'+name+', 0, Math.min(1, dt * '+rate+'));',
        'this.'+name+' *= Math.exp(-dt*'+(rate+2)+');')
    }
  }
  if (path==='range/game/hud.js') {
    patch('drawRadar(player, bots, world) {','drawRadar(player, bots, world, teamMode=false, view=103) {')
    patch('    const S = this.el.radar.width;', '    const S = 152;\n    const scale=this.el.radar.width/S;\n    ctx.setTransform(scale,0,0,scale,0,0);')
    patch("    ctx.fillStyle = 'rgba(150,170,180,.35)';\n    for (const o of world.obstacles) {",
      "    ctx.fillStyle='rgba(147,221,255,.09)';\n    ctx.beginPath();ctx.moveTo(half,half);\n    const fov=view*Math.PI/360;\n    ctx.arc(half,half,half-7,-Math.PI/2-fov,-Math.PI/2+fov);ctx.closePath();ctx.fill();\n    for (const o of world.obstacles) {\n      ctx.fillStyle = (o.kind==='slope'||o.kind==='deck')?'rgba(104,244,213,.44)':'rgba(174,200,216,.39)';")
    patch("      ctx.translate(ex, ey);\n      ctx.fillStyle = '#ff4a36';",
      "      ctx.translate(ex, ey);\n      ctx.rotate(yaw-(bot.yaw||0));\n      const friend=teamMode && bot.mpLocalTeam===0;\n      ctx.fillStyle=friend?'#56caff':'#ff634f';")
    patch('ctx.moveTo(0, -7); ctx.lineTo(6, 6); ctx.lineTo(-6, 6);',
      "ctx.moveTo(0, -6.4); ctx.lineTo(4.9, 4.5);ctx.lineTo(0,2.5);ctx.lineTo(-4.9, 4.5);ctx.closePath();\n      ctx.strokeStyle='#04151e';ctx.lineWidth=1.7;ctx.stroke();")
  }
  if (path==='range/game/bots.js') {
    source="import {botStep} from 'epex-extra/tactics.mjs';\nimport {squeeze} from 'epex-extra/duelist.mjs';\nimport {adsTimeFor as scopeTime} from './config.js?v=20261218ads7';\n"+source
    section('  updateMatchBot(dt, ctx) {','    this.group.position.copy(this.pos);',
      '  updateMatchBot(dt, ctx) {\n    const {target,dist,mx,mz,floor,sliding,sprint}=botStep(this,dt,ctx,WEAPONS,eyeHeight,scopeTime);\n')
    section('  matchFire(dt, ctx, target, dist) {','function dampLocal(',
      '  matchFire(dt,ctx,target,dist){squeeze(this,dt,ctx,target,dist,WEAPONS[this.fireWeapon],eyeHeight);}\n}\n\n')
  }
  if (path !== 'range/game/main.js') return source
  source="import {skillIndex} from 'epex-extra/bot-skill.mjs';\n"+source
  patch('    if (moveRes.stepped && p.slideT <= 0) this.audio.step(moveRes.sprint);',
    '    if (moveRes.stepped && p.slideT <= 0) {this.audio.step(moveRes.sprint);reportStep(this,p,moveRes.sprint);}')
  patch("this._localAimMul = diff === 'easy' ? 2.2 : (diff === 'hard' ? 0.45 : 1);",
    "this.botTier=skillIndex(diff);")
  patch('      aimMul: this._localAimMul || 1,\n','')
  // Both actors pass their inputs to the very same player controller, including lifts.
  const lift='    {\n      if (p._updraftEjectT > 0)',end='    const grapplePull = this.grapple.tick(input, now);'
  const code=source.slice(source.indexOf(lift),source.indexOf(end))
  section(lift,end,'    this.applyUpdraft(p,input,dt);\n')
  patch('  simulatePlaying(dt, now) {','  applyUpdraft(p,input,dt){\n'+code+'  }\n\n  simulatePlaying(dt, now) {')
  source="import {drawMark} from 'epex-extra/optics.js';\n"+source
  patch('this.dotHex = dot.hex;', 'this.dotHex=dot.hex; this.applyReticle();')
  patch('alpha: this.settings.dotAlpha });','alpha: this.settings.dotAlpha, color:this.dotHex });')
  patch('const cross = scopeHolder?.userData?.isScope ? scopeHolder.userData.dot : null;', 'const cross=scopeHolder?.userData?.dot;')
  patch('if (cross && crossWasVisible && hole.center) {','if (cross && crossWasVisible && (hole.center || cross.isSprite)) {')
  patch('this._drawScopeCross(cross);','this._drawScopeCross(cross,hole);')
  section('  _drawScopeCross(cross) {','  /** 狙击镜筒口的屏幕坐标与半径。',
    '  _drawScopeCross(cross,hole) { drawMark(this,cross,THREE,hole); }\n\n')
  patch('this.hud.drawRadar(p, this.mpInMatch ? this.mpRadarUnits() : this.bots, this.world);',
    "this.hud.drawRadar(p,this.mpInMatch?this.mpRadarUnits():this.bots,this.world,this.mpLocalSim && this.mpMode==='tdm',Math.atan(Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect)*360/Math.PI);")
  patch("const mode = isTdm ? '团队竞技' : '个人对战';",
    "const mode = (isTdm?'团队竞技':'个人竞技')+' · '+MAPS[this.mapId].name;")
  patch('mode, duration: 300, killLimit: kill, map,','mode, killLimit: kill, map,')
  patch('this.mpTimeLeft = m.duration || 300;', 'this.mpTimeLeft = null;')
  patch('this.dur = m.duration || 300;\n    this.goal = this.mpKillLimit;', 'this.dur = Infinity;\n    this.goal = this.mpKillLimit;')
  patch('this.mpTimeLeft = Math.max(0, Math.ceil(this.dur - this.roundTime));', '')
  patch('const tl = Number.isFinite(this.mpTimeLeft) ? this.mpTimeLeft : 0;', 'const tl=this.mpLocalSim?this.roundTime:(this.mpTimeLeft||0);')
  patch('const clock = this.settings.endless', 'const clock = this.mpLocalSim || this.settings.endless')
  patch('diffEl.textContent = `目标 ${limit} 杀 · 剩余 ${clock}`;',
    "diffEl.textContent = (isTdm?'目标 '+limit+' 杀 · ':'') + '用时 ' + clock;")
  source="import {selectEnemy,reportShot,reportStep,resetPlan} from 'epex-extra/tactics.mjs';\n"+source
  patch('      player: p,','      game:this,\n      player: p,')
  patch('  resetLocalBotCombat(bot) {','  resetLocalBotCombat(bot) {\n    faceLane(bot,this.world);\n    resetPlan(bot,this.roundTime);')
  patch('    const target = b._mpTarget && b._mpTarget.alive ? b._mpTarget : this.player;',
    '    const target=b._aim?.lock;\n    if (!target || !b._aim.engaged || b._plan?.maneuver || target.spawnProtect>0 || !this.localBotSees(b.pos.clone().setY(b.pos.y+eyeHeight(b.crouch)),target)) return;')
  patch("kind === 'smoke' && (reloading || hurt || dist > 10)", "kind === 'smoke' && (reloading || hurt)")
  section('  mpPickLocalBotTarget(bot) {','  /** 生成单人本地局的人机',
    '  mpPickLocalBotTarget(bot) {\n    return selectEnemy(this,bot,eyeHeight);\n  }\n\n')
  patch('  onEnemyShot(bot, muzzle, dir, dmg, wid, silent, target, pellets) {',
    '  onEnemyShot(bot, muzzle, dir, dmg, wid, silent, target, pellets) {\n    reportShot(this,bot);')
  source=source.replaceAll('this.stats.shots++;','this.stats.shots++; reportShot(this,this.player);')
  patch('    const startPt = this.pickLocalRespawnPoint(null, true);',
    '    this.player._heardShot=-Infinity;this.player._footstep=null;\n    const startPt = this.pickLocalRespawnPoint(null, true);')
  source="import {rotation} from 'epex-extra/fields.mjs';\nimport {illuminate} from 'epex-extra/weather.js';\nimport {faceLane,startPad} from 'epex-extra/deploy.mjs';\n"+source
  patch("['arena', 'forts'][Math.floor(Math.random() * 2)]", "rotation[Math.floor(Math.random()*rotation.length)]")
  patch("const mapName = (v) => (v === 'forts' ? 'TWIN-FORTS 双堡对峙' : 'ARENA-X 决斗广场');",
    "const mapName = v => MAPS[v]?.name || MAPS.arena.name;")
  section('    const indoor = this.world.indoor;', '    if (this.player) {\n      this.player.world', '    illuminate(this,id);\n')
  section('      const slot = Math.floor(i / 2);','      const b = this._makeWorldBot(i);','      const [x,z] = startPad(pool,this.bots);\n')
  patch('this.player.pos.set(startPt.x, 0, startPt.z);','this.player.pos.set(startPt.x, 0, startPt.z);\n    faceLane(this.player,this.world);')
  patch('p.pos.set(point.x, 0, point.z);\n      if (this.mpLocalSim)', 'p.pos.set(point.x, 0, point.z);\n      if (this.mpLocalSim) faceLane(p,this.world);\n      if (this.mpLocalSim)')
  section('    const others = this.bots.filter((b) => b !== self && b.alive);\n    const isEnemy', '    const bnd = this.world.bounds ||',
    "    const others = [...this.bots,this.player].filter(o => o.alive && o !== (isPlayer?this.player:self));\n    const side = o => o===this.player ? 0 : this.mpLocalBotTeam(o);\n    const enemies = others.filter(o=>!tdm || side(o)!==myTeam);\n    const mates = others.filter(o=>tdm && side(o)===myTeam);\n")
  patch('        if (nearEnemy < 14) continue;', '        if (nearEnemy < 14 || nearMate < 3) continue;')
  patch('      for (const o of enemies) d = Math.min(d, Math.hypot(o.pos.x - x, o.pos.z - z));',
     '      for (const o of others) d = Math.min(d, Math.hypot(o.pos.x - x, o.pos.z - z));')
  source = "import {hipVertical,scopeVertical,mouseRadians,counterRecoil,clearStow,selectMagazine,tickMagazines,rewardKill} from 'epex-extra/combat.mjs';\n"+source
  patch('const APEX_SENS_MUL = 0.55;', 'const MAG_CAPACITY = Object.fromEntries(Object.entries(WEAPONS).map(([id,w]) => [id, w.mag]));')
  patch('this._adaptiveResolution = new AdaptiveResolution();', 'this._capacity = MAG_CAPACITY;\n    this._adaptiveResolution = new AdaptiveResolution();')
  // Don't reinterpret saved Apex settings as OW settings. Leave binds, volume,
  // profile and gun choices alone, including when importing an old local save.
  patch(`    d.sens = clamp(Number(d.sens ?? 1.0), 0.1, 10);
    d.fov = clamp(Number(d.fov ?? 104), 90, 120);`,
    `    d.sens = saved.owInput && Number.isFinite(+saved.sens) ? clamp(Math.round(saved.sens*100)/100,0.01,100) : DEFAULT_SETTINGS.sens;
    d.fov = saved.owInput && Number.isFinite(+saved.fov) ? clamp(Math.round(saved.fov),80,103) : DEFAULT_SETTINGS.fov;
    d.owInput = true;`)
  // Match the units printed in the value fields. The old percentage controls
  // silently rounded 32% to 30% while leaving the typed number on screen.
  section("    const STEP = {\n      'o-dotalpha':","    const bindSlider = (id, key, fmt) => {",
    "    const physOf=(el,ui)=>{\n"+
    "      const raw=uiToPhys(el,ui);\n"+
    "      if(el.id.startsWith('o-pad-'))return Number(raw.toFixed(4));\n"+
    "      const precision=el.id==='o-fov'?0:2;\n"+
    "      return Number(raw.toFixed(precision));\n"+
    "    };\n")
  section("    const bindSlider = (id, key, fmt) => {","    bindSlider('o-sens'",source.slice(
    source.indexOf("    const bindSlider = (id, key, fmt) => {"),source.indexOf("    bindSlider('o-sens'"))
    .replace("const uiR = Math.round(ui * 10) / 10;", "const uiR = ui;")
    .replace("const ui = Math.round(physToUi(el, phys) * 10) / 10;", "const ui = physToUi(el,phys);"))
  patch("const uiR = Math.round(ui * 10) / 10;", "const uiR=ui;")
  patch("const ui = Math.round(physToUi(el, phys) * 10) / 10;", "const ui=physToUi(el,phys);")
  patch("        num.value = physToNum(el, phys);","        num.value=physToNum(el,physOf(el,ui));")
  patch("        commit(typed);","        const safe=Number(typed.toFixed(dec));commit(safe);num.value=safe.toFixed(dec);")
  section('  /** 开镜 FOV（Apex','  /** 开镜灵敏度按倍镜缩放',
    `  hipVertical() {
    return hipVertical(this.settings.fov);
  }
  adsFovOf(w) {
    const alternate=this.scopes?.fov(w?.id);
    if(alternate!=null)return alternate;
    if(w?.unityOptic)return this.hipVertical();
    return scopeVertical(this.hipVertical(), ADS_FOV_TIERS[w?.kind], w?.adsFovScale);
  }

`)
  patch('Math.tan(this.settings.fov * Math.PI / 360)', 'Math.tan(this.hipVertical() * Math.PI / 360)')
  patch('const hipFov = this.settings.fov;', 'const hipFov = this.hipVertical();')
  patch('this.camera.fov = v;', 'this.camera.fov = hipVertical(v);')
  patch('this._hipFov = v;', 'this._hipFov = hipVertical(v);')
  source = source.replaceAll('this.camera.fov = this.settings.fov;', 'this.camera.fov = this.hipVertical();')
    .replaceAll('this._hipFov = this.settings.fov;', 'this._hipFov = this.hipVertical();')
  patch('const sprintFov = this.settings.fov + (moveRes.sprint && !this.aiming && p.alive ? 5 : 0);',
    'const sprintFov = this.hipVertical();')
  patch('const scale = this.settings.sens * APEX_SENS_MUL * this.lookZoomGain(this.settings.adsSens);\n      const gain = SENS_BASE * scale;',
    'const gain = mouseRadians(this.settings.sens) * this.lookZoomGain(this.settings.adsSens);')
  // Preserve the ballistic kick. At full zoom a decorative oscillation would
  // make the rendered reticle disagree with the view used to sample shots.
  patch('const cs = Math.min(1, this.feel.camShake) * this.feel.camShakeEnv;',
    'const cs = Math.min(1, this.feel.camShake) * this.feel.camShakeEnv * 0.37 * (1 - this.gun.ads);')
  patch('shake: this.feel.shake,\n        time:', 'shake: this.feel.shake * 0.48 * (1 - this.gun.ads),\n        time:')
  patch('this.hud.flashWhite(0.16);\n    this.hud.banner(', 'this.hud.flashWhite(0.065);\n    this.hud.banner(')
  patch('this._slotMagSave = {};','this._slotMagSave = {};\n    clearStow(this);')
  patch('  startReload() {', '  startReload() {\n    if (!this.player.alive || this._crHeld || this._queuedWeaponSwitch) return;')
  section('    // 同武器换槽（1/2','    this.setWeapon(id, true);',
    '    selectMagazine(this,i,prevSlot);\n')
  patch('    this._queuedWeaponSwitch = null;\n    // ★ 换枪前',
    `    this._queuedWeaponSwitch = null;
    this._dryAfter = null;
    if (id !== 'kn' && this._stowed) this._stowed[this.activeSlot] = null;
    // ★ 换枪前`)
  section('    if (slot.mag < perShot) {\n      setTimeout(', '    return true;\n  }\n\n  startReload() {')
  section('    // 崩完才换弹：延迟到崩 FX 结束', '  }\n\n  /** 每帧：按住滋')
  patch('    this.switchCd = Math.max(0, this.switchCd - dt);',
    '    this.switchCd = Math.max(0, this.switchCd - dt);\n    tickMagazines(this,dt);')
  patch('  onBotKilled(bot) {', '  onBotKilled(bot,melee=false) {\n    if (bot.mpLocalBot) rewardKill(this,this.player,melee);')
  patch('  onBotKilledByBot(victim, shooter) {','  onBotKilledByBot(victim, shooter) {\n    if (shooter?.mpLocalBot) rewardKill(this,shooter);')
  patch('if (this.mpLocalSim && shooter?.mpLocalBot) shooter.kills = (shooter.kills || 0) + 1;',
    'if (this.mpLocalSim && shooter?.mpLocalBot) {shooter.kills = (shooter.kills || 0) + 1; rewardKill(this,shooter);}')
  patch('      this.deaths++;\n      this.audio.kill(this.settings.weapon);',
    '      this.deaths++;\n      this.cancelReload();\n      clearStow(this);\n      this.audio.kill(this.settings.weapon);')
  return source
}

export function upgradePage(html, replace, splice,bootstrap=false) {
  const patch = (a,b) => {html = replace(html,a,b)}
  const chips=skills.map(({id,name},i)=>'<button class="chip'+(i?'':' on')+'" data-v="'+id+'" type="button">'+name+'</button>').join('')
  html=splice(html,'<div class="chip-row" id="sg-diff">','</div></div>',
    '<div class="skill-choice"><div class="chip-row" id="sg-diff">'+chips+'</div><small id="sg-skill-note" aria-live="polite"></small>')
  patch('鼠标灵敏度（APEX 0.1–10.0）','鼠标灵敏度 · 守望先锋')
  patch('id="v-sens">1.00','id="v-sens">4.00')
  patch('视野 FOV</span><output id="v-fov">104','水平视野 · 16:9</span><output id="v-fov">103')
  for (const [id,min,max,step] of [
    ['sens',0.01,100,0.01],['fov',80,103,1],['adssens',0.4,1.8,0.01],
    ['dotsize',.5,2,.01],['dotalpha',.15,1,.01],['uifont',.8,1.6,.01],
    ['padsens',.2,30,.01],['padadssens',.4,7.2,.01],['gyrosens',.1,3,.01],
    ['touchsize',.6,1.3,.01],['touchalpha',.2,1,.01],
    ['res',.5,1,.01],['mastervol',0,1,.01],['shotvol',0,1.6,.01],
    ['enemyvol',0,1.5,.01],['stepvol',0,1.5,.01]
  ]) {
    for (const prefix of ['n','o']) {
      const start = 'id="'+prefix+'-'+id+'"'
      const before = html.indexOf(start)
      const original = html.slice(before,html.indexOf('/>',before))
      const percent=prefix==='n' && (id==='res'||id.endsWith('vol'))
      const attr = percent ? ' min="'+Math.round(min*100)+'" max="'+Math.round(max*100)+'" step="1" '
        : ' min="'+min+'" max="'+max+'" step="'+step+'" data-phys="'+min+','+max+'" '
      patch(original,original.split(' min=')[0]+attr)
    }
  }
  patch('<div class="vitals">','<div class="vitals"><div id="armor-return"></div>')
  patch('<canvas id="radar" width="152" height="152">','<canvas id="radar" width="304" height="304">')
  const cards=Object.values(matchMaps).map(({id,name,code,desc})=>{
    const url=new URL('./previews/'+id+'.jpg',import.meta.url)
    const cover=bootstrap?'<img alt="" src="data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E">':
      '<img alt="" src="data:image/jpeg;base64,'+readFileSync(url,'base64')+'">'
    return '<button type="button" class="chip field-card" data-v="'+id+'">'+cover+'<b>'+name+'</b><small>'+desc+'</small><i>'+code+'</i></button>'
  })
  html=splice(html,'<div class="mp-row"><span class="mp-lab">地图</span><div class="chip-row" id="sg-map">','<div class="mp-row"><span class="mp-lab">人机数量</span>',
    '<div id="sg-map"><button type="button" class="chip on field-random" data-v="random">随机地图</button>'+cards.join('')+'</div>\n          ')
  return html
}
