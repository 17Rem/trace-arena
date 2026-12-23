// The supplied online replay path remains available to its own message types.
// Solo simulation records exact view/animation state, plus rays after collision.
export function patchLens(path,source,replace,splice){
  const patch=(a,b)=>{source=replace(source,a,b)}
  const section=(a,b,c)=>{source=splice(source,a,b,c)}
  if(path==='range/game/killcam.js'){
    // Keep long-lived abilities, but pose history only spans one replay.
    patch('t - this.frames[0].t > KEEP_MS','t - this.frames[0].t > 3450')
  }
  if(path==='range/game/gun.js'){
    patch('this.ads = clamp(this.ads + (adsTarget ? 1 : -1) * dt / adsDur, 0, 1);',
      'this.ads=state.viewADS??clamp(this.ads+(adsTarget?1:-1)*dt/adsDur,0,1);')
    patch('this.reloadT += dt / duration;',
      'this.reloadT=state.viewReload??(this.reloadT+dt/duration);')
    patch('    const quickSwap = !!this._swPhase',
      '    if(state.viewSwap>0)this._swDropY=-.6*state.viewSwap**2;\n    const quickSwap = !!this._swPhase')
  }
  if(path!=='range/game/main.js')return source
  source="import {SniperTrails} from 'epex-extra/sniper-trails.js';\n"+source
  patch('this.mpTracerBatch = new TracerBatch(this.scene);',
    'this.mpTracerBatch = new TracerBatch(this.scene);\n    this.sniperTrails=new SniperTrails(this.scene);')
  patch('    this.mpTracerBatch.clear();','    this.mpTracerBatch.clear();this.sniperTrails.clear();')
  patch('    this.mpTracerBatch.update(dt);','    this.mpTracerBatch.update(dt);this.sniperTrails.update(dt);')
  patch('      this.mpTracerBatch.flush();','      this.mpTracerBatch.flush();this.sniperTrails.flush();')
  patch('  mpTracer(from, to, color = 0xffc08a) {',`  mpTracer(from,to,color=0xffc08a,weapon=null,firstPerson=false) {
    if(weapon==='sr50')return this.sniperTrails.add(from,to,firstPerson?this.camera:null);`)
  patch('      this.mpTracer(start, end, 0xffc08a);',
    '      this.mpTracer(start,end,0xffc08a,msg.weapon,!!this.mpKillcam && msg.shooter===this.mpKillcam.killerId);')
  source="import {stamp,recordFrame,replayLife,driveRemote,attachView,gunState as viewState} from 'epex-extra/lens.mjs';\n"+source
  patch('    const res = this.player.damage(dmg);',
    '    if(shooter && this.mpLocalSim && dmg>=this.player.hp+this.player.shield)recordFrame(this,true);\n    const res = this.player.damage(dmg);')
  patch('t: performance.now(),\n          weapon: shooter.fireWeapon', 't: stamp(this),\n          weapon: shooter.fireWeapon')
  patch('if (this.mpLocalSim && !silent) this._localRecShot(bot, muzzle, dir, wid || null, pellets);','')
  patch('null,bot,dmg||10,segSphere,armorTierFor);',
    'null,bot,dmg||10,segSphere,armorTierFor,pellets?.length>1?pellets:null);')
  section('  _localRecSnap(frameNow) {','  _localRecImpact(bot,',
    '  _localRecSnap(){recordFrame(this);}\n')
  patch('    if (!this.mpLocalSim || this.mpKillcamPlay) return;\n    this.kcHistory.event(\'impact\', {',
    '    if(!this.mpLocalSim || this.mpKillcam || this.watching)return;\n    this.kcHistory.event(\'impact\', {')
  patch('t: performance.now(), kind: \'body\',','t: stamp(this), kind: \'body\',')
  patch('    const msg = {\n      t: performance.now(), type: \'ability\', phase, kind,',
    '    if(this.mpKillcam||this.watching)return;\n    const msg = {\n      t: stamp(this), type: \'ability\', phase, kind,')
  patch('msg.startAt = performance.now(); msg.endAt', 'msg.startAt = stamp(this); msg.endAt')
  patch('      t: performance.now(), shooter: this._localBotId(B.bot), bot: true, phase, dur: B.dur,',
    '      t: stamp(this), shooter: this._localBotId(B.bot), bot: true, phase, dur: B.dur,')
  patch('    this.kcHistory.event(\'crfx\', {','    if(this.mpKillcam||this.watching)return;\n    this.kcHistory.event(\'crfx\', {')
  patch('    this.audio.crZapStart(start, B);\n      this.audio.setZapPos(start, B);\n      this.plotCrBeam(B, start, hit.end, dt);',
    '    B.bot._beamEnd=hit.end;\n      this.audio.crZapStart(start, B);\n      this.audio.setZapPos(start, B);\n      this.plotCrBeam(B, start, hit.end, dt);')
  patch('      let end = B.end;\n      if (B.firstPerson && !end) {',
    '      let end=B.end;\n      if(B.kc && B.phase==="start" && this.mpLocalSim){\n'+
    '        const p=this._kcFrame?.entities.find(e=>e.id===B.shooter);\n'+
    '        if(p?.beam)end=new THREE.Vector3(...p.beam);\n'+
    '        else if(B.firstPerson)end=null;\n'+
    '      }\n      if (B.firstPerson && !end) {')
  patch('    if (this.mpLocalSim && !this.mpKillcamPlay) this._localRecSnap(now);','')
  patch('    this.updateBotCrBeams(dt);','    this.updateBotCrBeams(dt);\n    if(this.mpLocalSim)this._localRecSnap();')
  patch('    const clip = this.kcHistory.clip({',
    '    const clip=(this.mpLocalSim?opts=>replayLife(this.kcHistory,opts):opts=>this.kcHistory.clip(opts))({')
  patch('    const { killer: en, crouch } = this.mpKillcam;',
    '    const { killer: en, crouch } = this.mpKillcam;\n    if(this.mpLocalSim)return attachView(this.camera,en,eyeHeight);')
  patch('    if (this.feel.camShake > 0.002) {','    if (!this.mpKillcamPlay && this.feel.camShake > 0.002) {')
  patch('const mechanic = this.state === \'playing\' && (this.player.alive || this.mpKillcamPlay)',
    'const mechanic = this.state === \'playing\' && this.player.alive')
  patch('    this.gun.update(dt, gunState);',
    '    if(this.mpLocalSim && this.mpKillcamPlay)Object.assign(gunState,viewState(this.mpKillcam.killer,this.camera,w));\n    this.gun.update(dt, gunState);')
  patch('this._kcSyncViewModel(knife ? \'kn\' : wid, !knife && !!killer.reloading, !k.killer, quickSwap);',
    'this._kcSyncViewModel(knife ? \'kn\' : wid, !knife && !!killer.reloading, !k.killer || (this.mpLocalSim && this.gun.current!==wid),quickSwap);')
  patch('this._kcDriveUnit(victim, victim.yaw, victim.crouch, selfE.sprint, dt, selfE.pitch, selfE.aiming, selfE.reloading);',
    'if(this.mpLocalSim)driveRemote(victim,selfE,dt);else this._kcDriveUnit(victim, victim.yaw, victim.crouch, selfE.sprint, dt, selfE.pitch, selfE.aiming, selfE.reloading);')
  patch('this._kcDriveUnit(u, r.yaw, r.crouch, en.sprint, dt, en.pitch, en.aiming, en.reloading);',
    'if(this.mpLocalSim)driveRemote(u,en,dt);else this._kcDriveUnit(u,r.yaw,r.crouch,en.sprint,dt,en.pitch,en.aiming,en.reloading);')
  patch('    const victimId = this.mpKillcam?.victimId;\n    if (victim && victim.alive',
    '    const victimId = this.mpKillcam?.victimId;\n    if(this.mpLocalSim && this.settings.hitmarker && this.mpKillcam?.killerId===msg.shooter)this.hud.hit(!!msg.head,false);\n    if (victim && victim.alive')
  patch('this.hud.setSpread(spread, this.camera.fov, viewH, hudAds);',
    'this.hud.setSpread(this.mpKillcamPlay?0:spread,this.camera.fov,viewH,hudAds);')
  patch('    if (this.mpLocalSim) this._kcStartSoloUnits();',
    '    if(this.mpLocalSim){this._kcStartSoloUnits();this.hud.setLockHint(false);}')
  patch('    k.killer = killer;',
    '    if(this.mpLocalSim && k.killer?.weapon!==wid){\n'+
    '      const label=this.bots.find(b=>this._localBotId(b)===k.killerId)?.label;\n'+
    '      const tag=document.querySelector("#death .ov-kicker");\n'+
    '      if(tag)tag.textContent=["击杀回放",label,WEAPONS[wid]?.name].filter(Boolean).join("  ·  ");\n'+
    '    }\n    k.killer = killer;')
  patch('    this.hud.setLockHint(!this.pointerLocked && !this.testMode && !this.reloading);',
    '    this.hud.setLockHint(p.alive && !this.pointerLocked && !this.testMode && !this.reloading);')
  return source
}
