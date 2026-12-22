// Share the simulator, but keep observer input out of the player update.
// All matches use the same bot tick, traces, abilities and score cap.
export function patchSpectator(path,source,replace,splice){
  if(path!=='range/game/main.js')return source
  const patch=(a,b)=>{source=replace(source,a,b)}
  const section=(a,b,c)=>{source=splice(source,a,b,c)}
  patch("    this.deployLocal = () => {","    this.deployLocal = (spectate=false) => {")
  patch("Math.max(0, Math.min(7, Number($('sg-bots')?.value ?? 7)))",
    "Math.max(spectate?2:0,Math.min(10,Number($('sg-bots')?.value??7)))")
  patch('      mode, killLimit: kill, map,','      mode, spectate, bots, killLimit:kill,map,')
  patch("maxPlayers: bots + 1, map","maxPlayers:bots+(spectate?0:1),map")
  patch('const n = clamp(count, 0, 7);','const n=clamp(count,0,10);')
  patch('    resetRound(this);\n    const room = m.room || {};','    resetRound(this);\n    this.watching=m.spectate===true;\n    const room = m.room || {};')
  patch('    this.matchKit=this.armory.selection(this.mpMode);','    if(!this.watching){\n    this.matchKit=this.armory.selection(this.mpMode);')
  patch('this.settings.weapon=this.slots[0];this.setWeapon(this.slots[0],true);',
    'this.settings.weapon=this.slots[0];this.setWeapon(this.slots[0],true);\n    }else{\n      this.player.alive=false;this.player.spawnProtect=0;this.player.deathT=0;\n      this.player._heardShot=-Infinity;this.hud.setSpawnShield(0);\n    }')
  patch('    this.mpEntities.set(meId, {','    if(!this.watching)this.mpEntities.set(meId, {')
  patch('    this.spawnLocalSimBots((room.maxPlayers ?? 8) - 1);',
    '    this.spawnLocalSimBots(m.bots??((room.maxPlayers??8)-1));\n    if(!this.watching){')
  patch('    this.player.spawnProtect = MATCH.spawnProtectMs / 1000;\n    this.hud.setSpawnShield(this.player.spawnProtect);\n    this.hud.setVitals(this.player.shield, this.player.hp);',
    '    this.player.spawnProtect=MATCH.spawnProtectMs/1000;\n    this.hud.setSpawnShield(this.player.spawnProtect);\n    this.hud.setVitals(this.player.shield,this.player.hp);\n    }')
  patch('    this.updateHUD(true);\n    this.mpHudTop();\n    if (!this.testMode) this.lockPointer();',
    '    this.updateHUD(true);\n    this.mpHudTop();\n    if(this.watching)this.spectator.enter(eyeHeight);\n    else if (!this.testMode) this.lockPointer();')
  patch('    const list = [{\n      id: meId,','    const list = this.watching?[]:[{\n      id: meId,')
  patch('    scores[0] += this.kills || 0;','    if(!this.watching)scores[0]+=this.kills||0;')
  patch('const cap = Math.max(1, Number(this.mp.room?.maxPlayers) || 8);',
    'const cap=this.mpLocalSim?byId.size:Math.max(1,Number(this.mp.room?.maxPlayers)||8);')
  patch('  recordMatchStats() {','  recordMatchStats() {\n    if(this.watching)return;')
  patch('    if (this.slots?.[0] && this.slots?.[1]) usedPairs.add','    if (!this.watching && this.slots?.[0] && this.slots?.[1]) usedPairs.add')
  patch('  lockPointer(retry = 0) {','  lockPointer(retry = 0) {\n    if(this.watching){this.hud.setLockHint(false);return;}')
  patch('    this.touch.show(inMatch);','    this.touch.show(inMatch&&!this.watching);')
  patch('  syncFireAim() {','  syncFireAim() {\n    if(this.watching){this.firing=this.aiming=false;return;}')
  patch('    const onMouseDown = (e) => {','    const onMouseDown = (e) => {\n      if(this.watching)return;')
  patch("    window.addEventListener('wheel', (e) => {\n      if (this.state !== 'playing' || this.uiOpen()) return;",
    "    window.addEventListener('wheel', (e) => {\n      if (this.watching || this.state !== 'playing' || this.uiOpen()) return;")
  patch("      if (e.code === 'KeyB' && this.canEquip() && !this.uiOpen()) {",
    "      if(this.watching)return;\n      if (e.code === 'KeyB' && this.canEquip() && !this.uiOpen()) {")
  patch('    this.menuOpen = false;\n    $(\'pause\').classList.add(\'hidden\');\n    this.releaseTouchResidue();\n    this.hud.setLockHint(true);',
    '    this.menuOpen=false;\n    $(\'pause\').classList.add(\'hidden\');\n    this.releaseTouchResidue();\n    this.hud.setLockHint(!this.watching);')
  // Extract the complete actor loop, including range and paused replay handling.
  const a='    const mode = MODES[this.settings.mode];\n    const ctx = {'
  const z='    // 本地 PVP 死亡回放录制'
  const begin=source.indexOf(a),end=source.indexOf(z,begin)
  const block=source.slice(begin,end)
  section(a,z,'    this.tickActors(dt,now);\n')
  patch('  simulatePlaying(dt, now) {',
    '  tickActors(dt,now){\n    const p=this.player;\n'+block+'  }\n\n  simulatePlaying(dt, now) {\n'+
    '    if(this.watching){\n      this.roundTime+=dt;this.world.update(dt,this._time);useStim(this,dt);\n'+
    '      this.tickActors(dt,now);this.abilityWorld?.update(dt,this.world);\n'+
    '      this.updateBotCrBeams(dt);this.updateCrBlasts(dt);\n'+
    '      this.effects.update(dt);this.spectator.update(dt);this.updateMpTracers(dt);return;\n    }')
  patch('      this.plotCrBeam(B, start, hit.end, dt);',
    '      if(this.watching && B.bot===this.bots[this.watchSlot])this.spectator.beam(B,hit.end);\n'+
    '      else this.plotCrBeam(B, start, hit.end, dt);')
  patch('    const now = performance.now();\n    if (now < (b.abilityReadyAt || 0)',
    '    const now=this.roundTime*1000;\n    if (now < (b.abilityReadyAt || 0)')
  patch('      b.update(dt, ctx);\n      if (b.spawnProtect > 0)',
    '      const wasAlive=b.alive;\n      b.update(dt,ctx);\n      if(wasAlive && b.spawnProtect>0)')
  patch('      this.audio.enemyShot(muzzle, wid || null, bot ?',
    '      if(this.watching && bot===this.bots[this.watchSlot])this.audio.shot(wid,this.settings.audio.shotVol);\n      else this.audio.enemyShot(muzzle, wid || null, bot ?')
  patch('    if(this._goalMet)return;\n    reportShot(this,bot);',
    '    if(this._goalMet)return;\n    if(this.watching&&!silent)this.spectator.shot(bot);\n    reportShot(this,bot);')
  patch("  _localRecImpact(bot, target, point, dir, head, hadShield, broke) {",
    "  _localRecImpact(bot, target, point, dir, head, hadShield, broke) {\n    if(this.watching)return this.spectator.hit(bot,target,head,hadShield,broke);")
  patch('    const k = this.mpKillcam;\n    if (!k || !wid) return;',
    '    const k=this.watching?this.spectator.view:this.mpKillcam;\n    if (!k || !wid) return;')
  patch('        const kk = this.mpKillcam;\n          if (!kk || !kk.kcReloading',
    '        const kk=this.watching?this.spectator.view:this.mpKillcam;\n          if (!kk || !kk.kcReloading')
  patch('(!this.player || this.player.alive || this.mpKillcamPlay)) {',
    '(!this.player || this.player.alive || this.mpKillcamPlay || (this.watching && this.bots[this.watchSlot]?.alive))) {')
  patch('const kcAdsView = !!(this.mpKillcamPlay && this.mpKillcam && this.mpKillcam.ads);',
    'const kcAdsView=this.watching?this.bots[this.watchSlot]?.aiming:!!(this.mpKillcamPlay && this.mpKillcam && this.mpKillcam.ads);')
  patch('const xray = m.isMate && this.settings.teamXray !== false;','const xray=!this.watching && m.isMate && this.settings.teamXray!==false;')
  return source
}
