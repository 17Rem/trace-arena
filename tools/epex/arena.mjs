// Offline gameplay changes are applied only to the in-memory build.
// The renderer and sight tests consume seconds. Replay events use milliseconds.
export const smokeSeconds=8
export const protectionMs=3500
export function patchArena(path,source,replace,splice){
  const patch=(a,b)=>{source=replace(source,a,b)}
  const cut=(a,b,c='')=>{source=splice(source,a,b,c)}
  if(path==='shared/pvp.js'){
    patch('spawnProtectMs: 1800','spawnProtectMs: '+protectionMs)
    cut('  respawnMs: 5000,','\n','  respawnMs: 3000,')
    patch("export function rollLoadouts() {", "export function rollLoadouts(pool=ABILITY_POOL) {")
    patch('shuffle([...ABILITY_POOL])','shuffle([...pool])')
  }
  if(path==='range/game/abilities.js'){
    source="import {STIM} from 'epex-extra/stim.mjs';\n"+source
    patch('export const ABILITIES = {', 'export const ABILITIES = {\n  stim:STIM,')
    patch('mat, time, dur: 14 }',`mat, time, dur: ${smokeSeconds} }`)
    patch('发射烟雾弹，落地散成三团烟',`落地散成三团烟，每团持续 ${smokeSeconds} 秒`)
  }
  if(path==='range/game/grapple.js'){
    patch("const equipped = g.settings.ability === 'grapple';","const equipped=g.abilityId()==='grapple';")
  }
  if(path==='range/game/player.js'){
    patch('    if (ads) maxSpeed *= 0.70;', '    if (ads) maxSpeed *= opts.adsMoveScale ?? 0.70;\n    maxSpeed*=this.stimFactor||1;')
    // The slices behind the slanted surface still block shots and lateral
    // movement. Sampling their padded box tops turns a ramp into stairs.
    patch('  topAt(x, z) {\n    let top = 0;\n    for (const o of this.world.obstacles) {',
      "  topAt(x, z, walking=false) {\n    let top = 0;\n    for (const o of this.world.obstacles) {\n      if(walking && o.kind==='slope')continue;")
    patch('return Math.max(base, this.topAt(x, z));','return Math.max(base,this.topAt(x,z,true));')
    // Ground following also raises the feet on an incline. Only a ledge
    // that still has a significant climb left should pull the hand off the gun.
    patch('        this.climbT = Math.max(this.climbT, 0.30);\n      } else if (this.pos.y > gy + 0.4)',
      '        if(gy-this.pos.y>.06)this.climbT=Math.max(this.climbT,.30);\n      } else if (this.pos.y > gy + 0.4)')
  }
  if(path==='range/game/gun.js'){
    patch('const kc = climbBlend;', 'const kc = climbBlend * (1-ads);')
    patch('const kc = this.climbBlend || 0;', 'const kc = (this.climbBlend || 0) * (1-ads);')
  }
  if(path==='range/game/killcam.js'){
    // Leave half a second after the lethal hit in the three-second replay.
    patch('const LEAD_MS = 2400;', 'const LEAD_MS = 1750;')
    patch('const SWITCH_MS = 740;', 'const SWITCH_MS = 510;')
    patch('const REVEAL_MS = 200;', 'const REVEAL_MS = 145;')
    patch('const FADE_MS = 300;', 'const FADE_MS = 150;')
  }
  if(path!=='range/game/main.js')return source
  // Turning and switching guns leave the clock running. Editing a loadout pauses it.
  patch('  openDeathLoadout() {\n    if (this.state !== \'playing\' || !this.mpActive || this.player.alive) return;',`  canEquip(){
    return !this.watching && this.state==='playing' && this.mpActive &&
      (!this.player.alive || (this.mpLocalSim && this.player.spawnProtect>0));
  }
  dropProtection(){
    if(this.mpLocalSim && this.player.spawnProtect>0){
      this.player.spawnProtect=0;
      this.hud.setSpawnShield(0);
    }
  }
  openDeathLoadout() {
    if(!this.canEquip())return;`)
  patch("if (e.code === 'KeyB' && this.state === 'playing' && this.mpActive\n          && !this.player.alive && !this.uiOpen()) {",
        "if (e.code === 'KeyB' && this.canEquip() && !this.uiOpen()) {")
  patch("    $('death-loadout')?.addEventListener('click', () => this.openDeathLoadout());",
    "    for(const id of ['death-loadout','spawn-edit'])$(id)?.addEventListener('click',()=>this.openDeathLoadout());")
  patch("    const moveRes = p.update(dt, input, {",`    const beforeX=p.pos.x,beforeY=p.pos.y,beforeZ=p.pos.z;
    const moveRes = p.update(dt, input, {`)
  patch('    if (moveRes.stepped && p.slideT <= 0)',`    if(p.spawnProtect>0 && (Math.abs(input.fwd)+Math.abs(input.side)>.01 || input.jump ||
      input.wheelPulse || Math.abs(p.pos.x-beforeX)+Math.abs(p.pos.z-beforeZ)+Math.abs(p.pos.y-beforeY)>.0005))
      this.dropProtection();
    if (moveRes.stepped && p.slideT <= 0)`)
  patch('    const firedYaw = this.player.yaw + this.feel.yaw;\n    const firedPitch = this.player.pitch + this.feel.pitch;\n    // 连发枪',
    '    this.dropProtection();\n    const firedYaw = this.player.yaw + this.feel.yaw;\n    const firedPitch = this.player.pitch + this.feel.pitch;\n    // 连发枪')
  patch('      this.stats.shots++; reportShot(this,this.player);','      this.dropProtection();\n      this.stats.shots++; reportShot(this,this.player);')
  patch('    this._startMeleeStep();', '    this.dropProtection();\n    this._startMeleeStep();')
  patch('    const res = this.player.damage(dmg);','    if(this.mpLocalSim && (this.watching || this.player.spawnProtect>0))return;\n    const res = this.player.damage(dmg);')
  source=source.replaceAll('if(this._goalMet || !bot.alive)return;','if(this._goalMet || !bot.alive || (this.mpLocalSim && bot.spawnProtect>0))return;')
  patch('    if (this.mpLocalSim) p.spawnProtect = MATCH.spawnProtectMs / 1000;',
    `    if(this.mpLocalSim){
        p.pos.y=p.camY=p.groundAt(point.x,point.z);
        p.spawnProtect=MATCH.spawnProtectMs/1000;
        this.hud.setSpawnShield(p.spawnProtect);
        p.applyCamera(this.camera,{adsBlend:0,recoilPitch:0,recoilYaw:0,shake:0,time:this._time});
      }`)
  // Avoid keeping a fractional frame of invulnerability at 30/60/144/240 Hz.
  patch('      p.spawnProtect = Math.max(0, Number(p.spawnProtect || 0) - dt);',
    '      p.spawnProtect=p.spawnProtect>dt+1e-7?p.spawnProtect-dt:0;')
  // Keep ADS sprint and bob rules. Only the weapon's walking multiplier varies.
  patch('      ads: this.aiming && !this.grapple.active,',
    '      ads: this.aiming && !this.grapple.active,\n      adsMoveScale: WEAPONS[this.settings.weapon]?.adsMoveScale,')
  for(const key of ['id','kind']){
    patch(`${key} === 'smoke' ? 14000`,`${key} === 'smoke' ? ${smokeSeconds*1000}`)
  }
  source="import {clearKick,resetSweep,trackSweep,profiles} from 'epex-extra/recoil.mjs';\n"+source
  source="import {useStim,botPool,kitPool,botStim,stimHud} from 'epex-extra/stim.mjs';\n"+source
  // Old range presets can carry unequal shield tiers. Arena spawns share
  // purple armour. Leave the saved range preferences untouched.
  patch('    // 护甲与武器：用本地靶场口径（单人无服务端权威）\n    const armorTier = ARMOR_TIERS[this.settings.armor] || ARMOR_TIERS.purple;',
    '    const armorTier=(this.duelMode && ARMOR_TIERS[this.settings.armor]) || ARMOR_TIERS.purple;')
  patch("    const tdm = this.mpMode === 'tdm';\n    const tier = ARMOR_TIERS[this.settings.botArmor] || ARMOR_TIERS.purple;",
    "    const tdm = this.mpMode === 'tdm';\n    const tier=(this.duelMode && ARMOR_TIERS[this.settings.botArmor]) || ARMOR_TIERS.purple;")
  // Reset any exit animation before releasing the actor on map changes.
  patch('      this.scene.remove(b.group);',
    '      b.clearPhysicsRagdoll();\n      this.scene.remove(b.group);')
  patch('  uiOpen() {','  uiOpen() {\n    if(this.traceModal)return true;')
  patch('    const onMouseDown = (e) => {','    const onMouseDown = (e) => {\n      if(this.traceModal)return;')
  patch("      } else if (this.state === 'playing' && !this.testMode && !this.menuOpen) {",
    "      } else if (this.state === 'playing' && !this.testMode && !this.menuOpen && !this.traceModal) {")
  patch("!t.closest('.menu-nav')","!t.closest('.menu-nav, .trace-rail, .arena-dialog')")
  patch('    this._mpLastSrvWeapon = null;\n    this.setMap(prevMap);','    this._mpLastSrvWeapon=null;this.lobby?.sync();\n    this.setMap(prevMap);')
  patch('  updatePlaying(dt, now) {','  updatePlaying(dt, now) {\n    if(this.traceModal)return;')
  // Collect manual horizontal movement before any touch/gamepad assistance.
  patch('  simulatePlaying(dt, now) {',`  simulatePlaying(dt, now) {
    const originalYaw=this.player.yaw,originalPitch=this.player.pitch;
    this.manualPan=0;`)
  patch('      let dx = look.dx, dy = look.dy;',
    '      this.manualPan=look.dx*(this.settings.invertX?-1:1);\n      let dx = look.dx, dy = look.dy;')
  patch('      p.yaw -= this.mouseDX * gain * invX;',
    '      this.manualPan+=this.mouseDX*gain*invX;\n      p.yaw -= this.mouseDX * gain * invX;')
  patch('      let dx = this.touchDX, dy = this.touchDY;',
    '      this.manualPan+=(this.touchDX+this.gyroDX)*SENS_BASE*scale*invX;\n      let dx = this.touchDX, dy = this.touchDY;')
  patch('    // 移动输入：全部走可自定义绑定（每动作两键）',`    const inputTurn=originalYaw-p.yaw;
    this.pendingYaw=-inputTurn;
    this.pendingPitch=p.pitch-originalPitch;
    if(p.alive&&!this.duelMode&&profiles[this.settings.weapon]&&this.aiming&&this.gun.ads>=.9
       &&!this.reloading&&this.switchCd<=0&&!this._queuedWeaponSwitch){
      trackSweep(this.feel,this.manualPan,dt);
    }else resetSweep(this.feel);
    if(p.alive && this.settings.weapon!=="kn")counterRecoil(p,this.feel,originalPitch,originalYaw);
    // 移动输入：全部走可自定义绑定（每动作两键）`)
  patch('    this.feel.pitch = clamp(this.feel.pitch, -0.5, 0.5);',
    '    this.pendingPitch=this.pendingYaw=0;\n    this.feel.pitch = clamp(this.feel.pitch, -0.5, 0.5);')
  patch('    // 跟枪误差\n    if (this.firing) {','    // Training keeps its original range score.\n    if (!this.mpLocalSim && this.firing) {')
  patch('    updateLabels(this);','    updateLabels(this);\n    if(this.mpLocalSim)this.review.step(dt,inputTurn);')
  patch('    this.menuOpen = true;\n    this.firing = false;', '    this.menuOpen = true;this.review?.cut();\n    this.firing = false;')
  patch("    const held = !climbing && ((this.state === 'playing' && this.player.alive",
    "    const held = !this.uiOpen() && !climbing && ((this.state === 'playing' && this.player.alive")
  patch("      if (this.state === 'playing' && this.player.alive && !climbing) this._abilityFire();",
    "      if (!this.uiOpen() && this.player.alive && !climbing) this._abilityFire();")
  patch("      ['ability', '战术技能（按住）'],","      ['ability', '战术技能'],")
  patch('  mpShowLoadouts(loadouts, local = false) {','  mpShowLoadouts(loadouts, local = false) {\n    if(local && this.mpLocalSim)return this.armory.open(true);')
  patch('      const localPick = !!this._loadoutLocal;', '      if(this.mpLocalSim)return;\n      const localPick = !!this._loadoutLocal;')
  patch("  abilityId() { return ABILITIES[this.settings.ability] ? this.settings.ability : 'smoke'; }",
    `  abilityId() {
    const id=this.mpLocalSim?this.matchKit?.ability:this.settings.ability;
    if(this.mpLocalSim && this.mpMode!=='tdm' && id==='dome')return 'stim';
    return ABILITIES[id]?id:'smoke';
  }`)
  patch('  abilityCdLeft() { return Math.max(0, this.abilityCdUntil - performance.now()) / 1000; }',
    '  abilityCdLeft() { return Math.max(this.player.stimCd||0, (this.abilityCdUntil-performance.now())/1000); }')
  patch('    this.pollPad(dt);\n    const queued = this._queuedWeaponSwitch;',
    '    this.pollPad(dt);\n    useStim(this,dt);\n    const queued = this._queuedWeaponSwitch;')
  patch('      this.keys.add(e.code);', `      if(!e.repeat && this.settings.keys.ability.includes(e.code))this._stimTap=true;
      this.keys.add(e.code);`)
  patch("    if (this.abilityId() === 'grapple') return;",
    "    if (this.abilityId() === 'grapple' || this.abilityId()==='stim') return;")
  patch('  _abilityFire() {',"  _abilityFire() {\n    if(this.abilityId()==='stim')return;")
  patch("    const el = $('ability-slot');","    const el = $('ability-slot');\n    if(this.abilityId()==='stim')return stimHud(this,el);")
  patch('    const fresh = () => rollServerLoadouts().map(', '    const fresh = () => rollServerLoadouts(kitPool(this.mpMode)).map(')
  patch('      b.ability = ABILITY_ORDER[i % ABILITY_ORDER.length];',
    '      const skills=botPool(this.mpMode); b.ability=skills[i%skills.length];')
  patch('    const kind = b.ability;\n    const cd = ABILITIES[kind]?.cd || 12;',
    `    const kind=b.ability;
    if(kind==='stim'){botStim(b,dist);return;}
    if(kind==='dome' && this.mpMode!=='tdm')return;
    const cd=ABILITIES[kind]?.cd||12;`)
  patch("    this._localRecNext = 0;\n    this.mpStopEndCountdown();",
    "    this._localRecNext=0;this.abilityCdUntil=0;this._abilityRelease();\n    this.mpStopEndCountdown();")
  patch('    this.resetAmmo();\n    this.slots = [\'vx9\', \'kx4\'];\n    this.activeSlot = 0;\n    this.settings.weapon = this.slots[0];\n    this.setWeapon(this.slots[0], true);\n    this.mpClearRemotes();',
    `    this.matchKit=this.armory.selection(this.mpMode);
    this.review.begin();
    this.slots=[...this.matchKit.guns];this.activeSlot=0;
    this.resetAmmo();
    this.settings.weapon=this.slots[0];this.setWeapon(this.slots[0],true);
    this.mpClearRemotes();`)
  patch("    $('sg-start')?.addEventListener('click', () => {", "    this.deployLocal = () => {")
  patch("      this.audio.ui();\n    });\n\n    /* 游玩卡：", "      this.audio.ui();\n    };\n\n    /* 游玩卡：")
  patch("    if (this.mpInMatch) this.mpShowLoadouts(this._mpLoadouts || []);\n    else this.mpShowLoadouts([], true);",
    "    if(this.mpLocalSim)this.armory.open(true);\n    else if(this.mpInMatch)this.mpShowLoadouts(this._mpLoadouts||[]);")
  // Fold any residual kick into the actual heading at the input edge.
  // The next frame may zoom out but never drags the view back to pre-burst aim.
  patch('  get aiming() {',`  keepHeading(){
    const p=this.player,f=this.feel;
    clearKick(f);
    if(!p?.alive || this.state!=='playing' || this.mpKillcamPlay)return;
    if(f.pitch || f.yaw || f.camShake || f.shake){
      const last=this.camera.rotation;
      // When input and a final shot land together, only keep kick that was
      // already on the screen. Never inherit the third-person orbit camera.
      if(!this.thirdPerson){
        // Empty-mag auto reload runs between the look update and render.
        p.pitch=clamp(last.x+(this.pendingPitch||0),-1.45,1.45);
        p.yaw=last.y+(this.pendingYaw||0);
      }else{
        p.pitch=clamp(p.pitch+f.pitch,-1.45,1.45);
        p.yaw+=f.yaw;
      }
      f.pitch=f.yaw=f.camShake=f.camShakeEnv=f.shake=0;
    }
  }
  get drySight() {
    const id=this.settings?.weapon;
    if(!id || id==='kn' || (id==='cr7' && this._crHeld))return false;
    return this.ammo?.[id]?.mag<=0 || (this.reloading && this.reloadWeapon===id);
  }
  dropEmptySight(){
    if(!this.drySight)return;
    if(this.settings.aimMode==='toggle')this.aiming=false;
    this.clearTouchToggle();
  }
  clearTouchToggle(){
    if(this._touchAimToggled?.size){
      for(const src of this._touchAimToggled){
        const key=src.slice(4);
        this._touchAimHeld.delete(src);
        this.touch?._toggled?.delete(key);
        this.touch?.root?.querySelector('[data-tkey="'+CSS.escape(key)+'"]')?.classList.remove('pressed');
      }
      this._touchAimToggled.clear();
      this._touchTogglePending=false;
      this._touchAim=this._touchAimHeld.size>0;
      if(!this._touchAim&&!this.keyHit(...(this.settings.keys.aim||[])))this._aimDown=false;
      this.aiming=false;
    }
  }
  get aiming() {`)
  patch('return this._aimRequested && !this._queuedWeaponSwitch','return this._aimRequested && !this._waitAimUp && !this.drySight && !this._queuedWeaponSwitch')
  patch('    this._aimDown = aim;', '    this._aimDown = aim;\n    if(!aim)this._waitAimUp=false;\n    this.dropEmptySight();')
  // Retire held/toggled ADS once on input. Keep the queue visible until
  // setWeapon commits it so a fresh press during lowering is respected.
  patch('      this._queuedWeaponSwitch = null;\n      if (this.player.alive) {',
    '      if (!this.player.alive) this._queuedWeaponSwitch=null;\n      if (this.player.alive) {')
  patch('  deferWeaponSwitch(id, slot = null) {',`  deferWeaponSwitch(id, slot = null) {
    this.keepHeading();
    if(!this._queuedWeaponSwitch || this.gun.ads>0){
      this.clearTouchToggle();
      this._waitAimUp=!!this._aimDown;
      this.aiming=false;
      this._releaseFire.clear();
      this._releaseFirePending=false;
    }`)
  patch('    // 允许开着镜换弹（瞄准姿态保持）\n    const empty = slot.mag <= 0;',`    const empty = slot.mag <= 0;
    this.keepHeading();
    if(!empty){
      this.clearTouchToggle();
      this._waitAimUp=!!this._aimDown;
      this.aiming=false;
    }`)
  patch('      this.reloading = true;\n      this.shellReload = { need: avail, inserted: 0 };',
    '      this.reloading = true;\n      this.dropEmptySight();\n      this.shellReload = { need: avail, inserted: 0 };')
  patch('    this.reloading = true;\n    this.gun.reloadEmpty = empty;',
    '    this.reloading = true;\n    this.dropEmptySight();\n    this.gun.reloadEmpty = empty;')
  patch('    slot.mag -= perShot;', '    slot.mag -= perShot;\n    if(!slot.mag)this.dropEmptySight();')
  patch('      this.audio.dryFire();\n      this.startReload();',
    '      this.dropEmptySight();\n      this.audio.dryFire();\n      this.startReload();')
  patch('    this._crHeld = false;\n    // 联机权威局：提前松手', '    this._crHeld = false;\n    this.dropEmptySight();\n    // 联机权威局：提前松手')
  patch('        list.splice(i, 1);\n        this._crHeld = false;', '        list.splice(i, 1);\n        this._crHeld = false;this.dropEmptySight();')
  patch('      const scopeIn = this._aimRequested || kcAds;', '      const scopeIn = this.aiming || kcAds;')
  // The automatic shooting loop must not cancel a just-started insert on an
  // empty, single-fire shotgun every frame while the trigger remains down.
  patch("if (this.settings.weapon === 'sg12') this.cancelReload();",
    "if (this.settings.weapon === 'sg12' && isClick && this.ammo.sg12?.mag>0) this.cancelReload();")
  // Timeouts and skips must use the same placement, loadout, vitals and HUD
  // path. Never advance the match clock or a dead bot's timer to skip a clip.
  const timer='    if (!this.mpInMatch && !p.alive && p.deathT <= 0) {'
  const deploy='      p.respawn();'
  const resume='    // 视角增量清零'
  const start=source.indexOf(deploy,source.indexOf(timer))
  const end=source.indexOf('\n    }',start)
  if(start<0 || end<0 || end>source.indexOf(resume,start))throw Error('Missing player respawn path')
  const body=source.slice(start+deploy.length,end).replace(/^  /gm,'')
  cut(timer,resume,'    if(!this.mpInMatch && !p.alive && p.deathT<=1e-7)this.respawnPlayer();\n\n')
  patch('  bindKeys() {',`  respawnPlayer(skip=false){
    const p=this.player;
    if(p.alive || this.mpInMatch || this.watching || (this.mpLocalSim && (this._goalMet || this.mpLocalEnded)))return;
    if(skip && (!this.mpLocalSim || !this.mpActive || this.uiOpen()))return;
    this.mpStopKillcam();
    if(skip){
      this._kcFadeOutAt=0;
      this._kcFadeTick(0);
    }
    if(this.mpLocalSim){
      // An immediate return can precede both the camera cut and the decay
      // of the previous life's slide velocity, fire buffer or recoil.
      p.reset();
      p.speed=0;p.sprinting=false;p.externalUpd=null;
      this.kcHistory.frames.length=0;
      this._localRecNext=0;
      this._jumpPress=this.wheelJumpPulse=this._fireBufferArmed=false;
      this.wheelFwdPress=this._fireBuffer=this._raiseLeft=this.switchCd=0;
      this._sprintIntent=false;this.sprintBlock=0;
      this._queuedWeaponSwitch=this._quickMelee=this._knifePending=null;
      this.cr7CdUntil=this._quickMeleeUntil=0;
      this._releaseFire.clear();this._releaseFirePending=false;
      this.firing=this.aiming=this._waitAimUp=false;
      p.stimLeft=0;p.stimFactor=1;
      this.feel.reset();
      this.grapple.clear();
      if(this._crHeld)this.stopCrBeam();
      this.gun.cancelInspect();
      this.gun.setWeapon(this.settings.weapon,true,true);
      this.gun.ads=this.gun.kick=this.gun.flashT=0;
      this.mouseDX=this.mouseDY=this.touchDX=this.touchDY=0;
    }else p.respawn();${body}
  }

  bindKeys() {`)
  patch('      if (this.mpLocalSim && shooter) {\n        this.player.deathT = MATCH.respawnMs / 1000;',
    '      if(this.mpLocalSim)this.player.deathT=MATCH.respawnMs/1000;\n      if(this.mpLocalSim && shooter){')
  patch("if (kicker) kicker.textContent = 'KILLCAM · 击杀者视角';","if(kicker)kicker.textContent='击杀回放';")
  patch("if (kicker) kicker.textContent = 'INCAPACITATED';","if(kicker)kicker.textContent='';")
  patch('3.2 - (b.deadT || 0)', 'MATCH.respawnMs/1000-(b.deadT||0)')
  // Replay actors are separate. Dead bots still need their normal clocks,
  // otherwise a killcam would inadvertently extend the respawn delay.
  patch('    this.grapple.pullBot(dt);', `    this.grapple.pullBot(dt);
    if(this.mpLocalSim && this.mpKillcamPlay){
      for(const bot of this.bots){
        if(!bot.alive){
          bot.deadT+=dt;
          if(bot.deadT>=MATCH.respawnMs/1000-1e-7){
            this.respawnBot(bot);
            bot.group.visible=false;
          }
        }else if(bot.spawnProtect>0)bot.spawnProtect=Math.max(0,bot.spawnProtect-dt);
      }
    }`)
  patch('    this._kcFadeTick(now);',`    const replayNow=this.mpLocalSim && this.mpKillcam
      ? this.mpKillcam.clip.startRt + MATCH.respawnMs - Math.max(0,this.player.deathT-dt)*1000 : now;
    this._kcFadeTick(replayNow);`)
  patch('      if (this.mpKillcamUpdate(now)) {','      if (this.mpKillcamUpdate(replayNow)) {')
  patch('opacity = clamp(1 - (now - this._kcFadeOutAt) / 350, 0, 1);',
    'opacity = clamp(1 - (now - this._kcFadeOutAt) / 145, 0, 1);')
  return source
}
