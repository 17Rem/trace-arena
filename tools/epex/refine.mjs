// Local-only integration. The supplied export is always read-only.
export function refineModule(path,source,replace,splice) {
  const patch=(a,b)=>{source=replace(source,a,b)}
  const cut=(a,b,c)=>{source=splice(source,a,b,c)}
  if(path==='range/game/config.js'){
    patch("  sens: 4.00,","  rawInput: true,\n  sens: 4.00,")
    patch("crouch:   ['ControlLeft'],","crouch:   ['ControlLeft','KeyC'],")
    patch("crouchToggle: ['KeyC'],","crouchToggle: [],")
  }
  if(path==='range/game/player.js'){
    // Remember a short second tap through the apex, never the initial jump.
    // All original checks for facing, wall contact and same-wall lock still apply.
    patch('    this._lastKickWall = null;\n    this.climbState',
      '    this._lastKickWall=null;this._kickTap=0;this.jumpLatch=false;\n    this.climbState')
    patch('    if (!input.jump) this.jumpLatch = false;\n    // 蹬墙跳冷却',
      '    if(this.onGround || this.jumpLatch || this.climbState!=="none")this._kickTap=0;\n'+
      '    else if(input.jump && this.vy<2.2)this._kickTap=.095;\n'+
      '    else this._kickTap=Math.max(0,(this._kickTap||0)-dt);\n'+
      '    if (!input.jump) this.jumpLatch = false;\n    // 蹬墙跳冷却')
    patch('input.jump && !this.onGround && !this.jumpLatch && this.vy <= 0.01',
      '(input.jump || this._kickTap>0) && !this.onGround && !this.jumpLatch && this.vy <= 0.01')
    patch('      if (this._inputTowardWall(input)) {','      this._kickTap=0;\n      if (this._inputTowardWall(input)) {')
    patch('const crouchRate = this.onGround ? 12 : 5;', 'const crouchRate = !targetCrouch?17:(this.onGround?12:5);')
    patch('    // 目标速度：蹲下优先，刀/枪都是 3.0；', '    if(!targetCrouch && this.crouch<.006)this.crouch=0;\n    // 目标速度：蹲下优先，刀/枪都是 3.0；')
  }
  if(path==='range/game/hud.js') {
    patch('bots.filter((b) => !b.mpLocalBot).map((b) => {','bots.filter(b=>!b._localMarkers?.isMate).map((b) => {')
    patch("this.el.plates.appendChild(el);",
      "if(b.mpLocalBot){el.classList.add('actor-bar');el.querySelector('.pname').textContent=b.label;el.dataset.actor=b.index;}\n        this.el.plates.appendChild(el);")
    patch('if (!b.alive || !b.plateOn || !(b.plateT > 0)) {','if (!b._barVisible || !b.alive || !(b.plateT>0)) {')
    patch('b.pos.z).project(camera);\n      if (this._tmp.z > 1) { it.el.style.display', 'b.pos.z).project(camera);\n      if (this._tmp.z > 1 || this._tmp.z < -1 || Math.abs(this._tmp.x)>1.08) { it.el.style.display')
    patch("it.el.style.opacity = String(clamp(1 - (dist - 40) / 80, 0.45, 1));",
      "it.el.style.opacity = String(Math.min(1,b.plateT*6));")
  }
  if(path==='range/game/bots.js'){
    patch('this.plateOn = false;', 'this.plateOn=false;this.plateT=0;this._barVisible=false;')
  }
  if(path==='range/game/combat-batches.js'){
    patch('const TRACER_LIFE = 0.10;', 'const TRACER_LIFE = 0.072;')
    patch('const alpha = 0.85 * t.life / TRACER_LIFE;', 'const alpha = 0.62 * t.life / TRACER_LIFE;')
  }
  if(path!=='range/game/main.js')return source
  source="import {requestMovement} from 'epex-extra/raw.mjs';\n"+source
  patch('    if (this.state === \'menu\') {\n      this.updateMenuScene(dt);',
    '    if(this.lobby && this.state==="menu"){this.lobby.draw();return;}\n'+
    '    if (this.state === \'menu\') {\n      this.updateMenuScene(dt);')
  cut('    // 先请求原始输入（不带系统加速）','    // 失败 / 被拒（如 Esc',
    '    const allowed=()=>!this.touch && !this.menuOpen && this.state==="playing" && !this.traceModal;\n')
  cut('    let r = tryLock({ unadjustedMovement: true });','    // 超时检测：1.5s',
    '    const ticket=this._requestSeq=(this._requestSeq||0)+1;\n'+
    '    const current=()=>ticket===this._requestSeq && allowed();\n'+
    '    requestMovement(canvas,this.settings.rawInput!==false,status=>{\n'+
    '      if(ticket!==this._requestSeq)return;\n'+
    '      this._rawStatus=status;\n'+
    '      if(status==="failed"||status==="accepted")this._lockAskedAt=0;\n'+
    '    },current,err=>{\n'+
    '      if(err?.name==="NotAllowedError"||err?.name==="SecurityError")return;\n'+
    '      scheduleRetry();\n'+
    '    });\n'+
    '    if(retry===0 && allowed())this._enterImmersionOnPlay?.();\n')
  patch("if (retry < 3 && this.state === 'playing' && !this.menuOpen && !this.touch) {",
    "if(retry<3 && this._rawStatus!=='failed' && this.state==='playing' && current()){")
  cut('    // 换绑迁移：蹲下拆成','    // 换绑迁移：切武器默认改为',
    "    if(!saved.holdCV3 && d.keys.crouchToggle.includes('KeyC') && d.keys.crouch.length<2){\n"+
    "      d.keys.crouchToggle=d.keys.crouchToggle.filter(k=>k!=='KeyC');\n"+
    "      if(!d.keys.crouch.includes('KeyC'))d.keys.crouch.push('KeyC');\n"+
    "    }\n    d.holdCV3=true;\n")
  patch('      this.keys.add(e.code);',
    '      if(!e.repeat && this.settings.keys.jump.includes(e.code)) this._jumpPress=true;\n      this.keys.add(e.code);')
  patch('const wheelJumpNow = !!this.wheelJumpPulse;',
    'const wheelJumpNow=!!this.wheelJumpPulse || !!this._jumpPress;\n    this._jumpPress=false;')
  patch("window.addEventListener('blur', () => this.keys.clear());",
    "window.addEventListener('blur', () => {this.keys.clear();this._jumpPress=false;this.player._kickTap=0;});")
  source="import {cast,instantShot,updateLabels,crossesSmoke} from 'epex-extra/instant.mjs';\nimport {shouldSettle} from 'epex-extra/rules.mjs';\n"+source
  // Resolve against the transforms at trigger time. Do not emulate a ray by
  // giving a projectile a very large velocity or waiting for the next tick.
  cut('      const b = this.spawnBullet(eye, pdir,','    }\n\n    // 充能步枪：激光',
    '      instantShot(this,eye,pdir,tracerOrigin,footBox,null,w.dmgBody,segSphere,armorTierFor);\n')
  cut('    this.spawnBullet(muzzle, dir, true,','    if (!silent) {',
    '    instantShot(this,muzzle,dir,this.mpLocalSim?bot.muzzle.getWorldPosition(muzzle.clone()):muzzle,null,bot,dmg||10,segSphere,armorTierFor);\n')
  source="import {sightLine,eyeOf} from 'epex-extra/duelist.mjs';\n"+source
  patch('    const hit = this.traceBotCr(bot, start, dir);',
    '    const hit = this.traceBotCr(bot,this.mpLocalSim?eyeOf(bot,eyeHeight):start,dir);')
  patch('    if (B.bot.alive) B.bot.pointCrMuzzle(B.dir);',
    '    if(this.mpLocalSim && B.bot.alive)sightLine(B.bot,B.dir);\n      if(B.bot.alive)B.bot.pointCrMuzzle(B.dir);')
  patch('    const hit = this.traceBotCr(B.bot, start, B.dir);',
    '    const hit = this.traceBotCr(B.bot,this.mpLocalSim?eyeOf(B.bot,eyeHeight):start,B.dir);')
  cut('  /** 狙击枪曳光加粗倍率','  segWorld(p0, p1, skipBox')
  patch('    this.updateBullets(dt);','')
  patch('    const payload = this.mpLocalSim ? { shooter: bot, target } : null;', '')
  cut('    for (const b of this.bullets.concat(this.enemyBullets)) {','  }\n\n  clearTrailFades()', '    this.clearMpTracers();\n')
  patch('      this.startCrBeam();','      this.startCrBeam(); this.updateCrLasers(0);')
  cut('  crAimRay(maxDist = 120) {','  /** 崩：更大的激光',
    "  crAimRay(maxDist=120){\n"+
    "    const eye=this.camera.position, dir=this.camera.getWorldDirection(new THREE.Vector3());\n"+
    "    const h=cast(this,eye,dir,null,maxDist,this.footObstacleHere(),segSphere);\n"+
    "    return {dist:eye.distanceTo(h.point),bot:h.actor,isHead:h.isHead,point:h.point};\n  }\n\n")
  patch('  applyCrTickDamage(bot, point, isHead, dmg) {','  applyCrTickDamage(bot, point, isHead, dmg) {\n    if(this._goalMet || !bot.alive)return;')
  patch('  damageBotCr(B, hit, dmg, silent) {','  damageBotCr(B, hit, dmg, silent) {\n    if(this._goalMet)return;')
  // Stop further pellets, beam ticks and bot fire on the winning elimination.
  // The scoreboard opens at the end of the step, after the trigger stats.
  patch('    this.stats.kills++;\n    if (bot.mpLocalBot)', '    this.stats.kills++;\n    this._goalMet=shouldSettle(this);\n    if (bot.mpLocalBot)')
  patch('    this.effects.killBurst(new THREE.Vector3(victim.pos.x,','    this._goalMet=shouldSettle(this);\n    this.effects.killBurst(new THREE.Vector3(victim.pos.x,')
  patch('shooter.kills = (shooter.kills || 0) + 1; rewardArmor(this,shooter);','shooter.kills = (shooter.kills || 0) + 1; rewardArmor(this,shooter); this._goalMet=shouldSettle(this);')
  patch('  onBotHit(bot, hit, isHead, dmgOverride = null) {','  onBotHit(bot, hit, isHead, dmgOverride = null) {\n    if(this._goalMet || !bot.alive)return;')
  patch('  onEnemyShot(bot, muzzle, dir, dmg, wid, silent, target, pellets) {','  onEnemyShot(bot, muzzle, dir, dmg, wid, silent, target, pellets) {\n    if(this._goalMet)return;')
  // Enemy names stay depth-tested in the world. Damage bars project into
  // the HUD after all weapons fire, and are never occluded by smoke particles.
  cut('    return !this.abilityWorld?.smokes.some((s) => {','\n  }','    return !crossesSmoke(eye,chest,this.abilityWorld?.smokes);')
  cut('        // 白色滞后条：与 PVP 同款','        // 队友穿透显示',
    '        if(!m.plateKey)this._localBotSetPlate(b,false);\n')
  patch('    this.hud.updatePlates(this.camera, viewW, viewH, dt);',
    '    updateLabels(this);\n    this.hud.updatePlates(this.camera, viewW, viewH, dt);')
  return source
}
