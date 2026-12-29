// Adapt the existing round controller, time step, reload and hit pipeline.
// The patches run last so upstream changes fail at build time, not mid-match.
export function patchDeadeye(path,src,replace){
  const patch=(a,b)=>{src=replace(src,a,b)}
  if(path==='range/game/sound.js'){
    src="import {duelShot,primeGuns,previewGun} from 'epex-extra/deadeye-sound.mjs';\n"+src
    patch("  shot(weapon = 'vx9', gainScale = 1) {",`  setSingleMode(on){
    this.duelMode=on;
    if(on)primeGuns(this);
  }
  previewGun(id){return previewGun(this,id,SELF_SHOT_GAIN)}
  shot(weapon = 'vx9', gainScale = 1, fired=null) {`)
    patch('    gainScale *= SELF_SHOT_GAIN;',`    gainScale *= SELF_SHOT_GAIN;
    if(duelShot(this,weapon,gainScale,fired))return;`)
    patch('  enemyShot(origin, weapon = null, sourceId = null) {',
      '  enemyShot(origin, weapon = null, sourceId = null, fired=null) {')
    patch('    const near = Math.max(0, Math.min(1, 1 - lp / 45));',`    const near = Math.max(0, Math.min(1, 1 - lp / 45));
    if(duelShot(this,weapon,OTHER_SHOT_GAIN*this.enemyVolume,fired,origin,SoundKit.EnemyShotSpatial,near))return;`)
    // The shield transient used to mask the different weapons, especially
    // on successive hits. Keep the same hit samples and shield-break cue.
    patch('    gainScale *= HIT_GAIN;',
      '    gainScale *= HIT_GAIN * (this.duelMode ? (shield ? .56 : .82) : 1);')
    patch('  _sample(buf, { gain = 0.45,','  _sample(buf, { shaped=false, gain = 0.45,')
    patch(`    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);`,`    if(shaped)g.gain.value=gain;
    else{
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    }`)
  }
  if(path==='range/game/feel.js'){
    src="import {pulseKick} from 'epex-extra/deadeye.mjs';\n"+src
    patch('    if(handling[w.id]?.cycle)return precisionCone',`    if(w.duel)return ads?0:w.spreadHip+this.spread;
    if(handling[w.id]?.cycle)return precisionCone`)
    patch('    if (now < this.cycles[w.id]?.until)', '    if (!w.duel && now < this.cycles[w.id]?.until)')
    patch('    startCycle(this,w,now);','    if(!w.duel)startCycle(this,w,now);')
    patch('    if(ctx.deterministic){',`    if(w.duel){
      const up=w.id==='kx4'?pulseKick(this.idx):w.fan?.48:w.id==='sr50'&&!ads?.08:0;
      pitch=up*recScale;
      yaw=w.fan?rndR(-.22,.22)*recScale:0;
      this.pitch+=pitch*DEG;
      this.yaw+=yaw*DEG;
    }else if(ctx.deterministic){`)
  }
  if(path==='range/game/hud.js'){
    patch('this.el.wMode.textContent=fireMode(w);','this.el.wMode.textContent=w.duelInfo||fireMode(w);')
  }
  if(path==='range/game/gun.js'){
    src="import {feedLever} from 'epex-extra/lever-feed.js';\n"+src
    patch('    if (this.shellT > 0) {\n      this.shellT += dt / this.shellDur;', `    if(model?.userData.lever){
      this.shellT=state.viewShell??0;
      feedLever(this,model,state,handL);
    }else if (this.shellT > 0) {
      this.shellT += dt / this.shellDur;`)
    patch('    const kickZ = isRifle ? baseKickZ : (w.vmKickZ ?? baseKickZ);',
      `    const kickZ = w.duel && w.id==='kx4' ? .097 : isRifle ? baseKickZ : (w.vmKickZ ?? baseKickZ);`)
    // Keep normal and single-weapon models in separate caches. Instantiate the
    // second set on first use only and detach it outside the match.
    patch('  setReticle({ size =',`  duelModels(on,ids) {
    this._arenaModels??=Object.create(null);
    this._duelModels??=Object.create(null);
    for(const id of ids){
      const held=this.guns[id];
      if(!this._arenaModels[id])this._arenaModels[id]=held;
      if(on&&!this._duelModels[id]){
        const built=buildGun(id);
        skipHiddenParts(built);
        this._duelModels[id]=built;
      }
      const next=(on?this._duelModels:this._arenaModels)[id];
      if(held===next)continue;
      held.removeFromParent();
      next.visible=held.visible;
      this.spinPivot.add(next);
      this.guns[id]=next;
    }
  }

  setReticle({ size =`)
    patch('  if (!b.knife) batchGunMeshes(id, g);',"  if(!b.knife)batchGunMeshes(spec.duel?'duel-'+id:id,g);")
    patch("    if(this.current==='p9')indexDrum(this.guns.p9);",`    if(this.current==='p9')indexDrum(this.guns.p9);
    if(w.duel&&this.current==='rk9')this.guns.rk9.userData.lever.elapsed=0;`)
    patch('    const adsDur = adsTimeFor(w?.kind);','    const adsDur = w?.zoomTime ?? adsTimeFor(w?.kind);')
    patch("    if (this.current === 'sr50') {\n      // 拉栓", "    if (this.current === 'sr50' && !w.duel) {\n      // 拉栓")
  }
  if(path!=='range/game/main.js')return src
  src="import {singles} from 'epex-extra/deadeye.mjs';\n"+src
  patch('    this.watching=m.spectate===true;',`    this.watching=m.spectate===true;
    this.deadeye.mode(m.mode==='duel');`)
  patch("    this.mpRoomName = room.name || room.code || '单人训练';\n    this.mpMode = m.mode === 'tdm'",
    "    this.mpRoomName = room.name || room.code || '单人训练';\n    this.mpMode = this.duelMode ? 'duel' : m.mode === 'tdm'")
  patch("const mode = (isTdm?'团队竞技':'个人竞技')+", "const mode = (this.duelMode?'枪法死斗':isTdm?'团队竞技':'个人竞技')+")
  patch("ffa: '个人乱斗', tdm: '团队竞技', range: '靶场房'", "ffa:'个人乱斗',tdm:'团队竞技',duel:'枪法死斗',range:'靶场房'")
  patch("      b.mpLoadout = rollBotPair(b.mpRole === 'sniper');",`      b.mpLoadout=this.duelMode?[singles[i%singles.length]]:rollBotPair(b.mpRole==='sniper');
      if(this.duelMode)b.mpRole=b.mpLoadout[0]==='sr50'?'sniper':'assault';`)
  patch('b.ability=skills[i%skills.length];','b.ability=this.duelMode?null:skills[i%skills.length];')
  patch('  abilityId() {','  abilityId() {\n    if(this.duelMode)return null;')
  for(const method of ['_abilityHold()','_abilityFire()','_abilityHud()','_abilityTick(dt)','quickKnifeMelee()',
    'switchToKnife()','swapWeapon()','switchSlot(i)']){
    patch('  '+method+' {','  '+method+' {\n    if(this.duelMode)return;')
  }
  patch('  setEmptyHands(on) {','  setEmptyHands(on) {\n    if(this.duelMode&&on)return;')
  patch("    items.push({ key: 3, wid: 'kn', on: cur === 'kn' });","    if(!this.duelMode)items.push({ key: 3, wid: 'kn', on: cur === 'kn' });")
  patch("    if(!tab || tab==='reticle')this.sights?.reset();", "    if(!tab || tab==='reticle')this.sights?.reset();\n    if(!tab || tab==='game')this.deadeye?.defaults();")
  patch('  adsFovOf(w) {','  adsFovOf(w) {\n    if(w?.duel)return w.adsVertical||this.hipVertical();')
  patch('  lookZoomGain(adsSensitivity) {','  lookZoomGain(adsSensitivity) {\n    if(this.duelMode)return this.deadeye.gain();')
  patch('    const aim = (this.keyHit(...(K.aim || []))', '    let aim = (this.keyHit(...(K.aim || []))')
  patch('    if (fire && !this._fireDown) {','    if(this.duelMode)aim=this.deadeye.aim(aim);\n    if (fire && !this._fireDown) {')
  patch('  get aiming() {','  get aiming() {\n    if(this.duelMode&&!WEAPONS[this.settings.weapon]?.adsVertical)return false;')
  patch('    this.updatePickups(dt);','    this.updatePickups(dt);\n    if(this.duelMode)this.deadeye.step(dt);')
  patch("      if (this.settings.weapon === 'sg12' && isClick && this.ammo.sg12?.mag>0) this.cancelReload();",
    "      if(this.duelMode&&isClick){if(!this.deadeye.loader.interrupt('fire'))return false;}\n"+
    "      else if(this.shellReload && isClick && this.ammo[this.settings.weapon]?.mag>0)this.cancelReload();")
  patch('    const w = WEAPONS[id];\n    const slot = this.ammo[id];\n    if (!slot) return false;',`    const base=WEAPONS[id];
    const w=this.duelMode?this.deadeye.sample(base):base;
    const slot=this.ammo[id];
    if(!w || !slot)return false;`)
  patch('    const perShot = w.ammoPerShot || 1;',`    const perShot = w.duel?Math.max(1,Math.min(slot.mag,w.ammoPerShot)):(w.ammoPerShot||1);`)
  patch('instantShot(this,eye,pdir,tracerOrigin,footBox,null,w.dmgBody,segSphere,armorTierFor,batch);',
    'instantShot(this,eye,pdir,tracerOrigin,footBox,null,w.dmgBody,segSphere,armorTierFor,batch,w.duel?w:null);')
  patch('    else this.audio.shot(id, this.settings.audio.shotVol);','    else this.audio.shot(id,this.settings.audio.shotVol,w.duel?w:null);')
  // Keep alternate gun sounds in spectator mode and on the death camera.
  patch('this.audio.shot(wid,this.settings.audio.shotVol);',
    'this.audio.shot(wid,this.settings.audio.shotVol,bot?._duelShot);')
  patch('this.audio.enemyShot(muzzle, wid || null, bot ? `bot-${bot.index}` : null);',
    'this.audio.enemyShot(muzzle,wid||null,bot?`bot-${bot.index}`:null,bot?._duelShot);')
  patch('this.audio.shot(wid, (this.settings.audio?.shotVol ?? 1) * 0.85);',
    'this.audio.shot(wid,(this.settings.audio?.shotVol??1)*.85,msg.fireStyle);')
  const thirdPerson='this.audio.enemyShot(start, wid, msg.shooter);'
  if(src.split(thirdPerson).length!==3)throw Error('Expected victim and bystander audio paths')
  src=src.replaceAll(thirdPerson,'this.audio.enemyShot(start,wid,msg.shooter,msg.fireStyle);')
  patch('    slot.mag -= perShot;\n    if(!slot.mag)this.dropEmptySight();',`    slot.mag -= perShot;
    if(w.duel)this.deadeye.fired(w,slot.mag);
    if(!slot.mag)this.dropEmptySight();`)
  patch("      if (wid === 'sg12') {\n        // 霰弹枪逐发塞弹",`      if(w?.duel&&wid==='rk9'){
        this.gun.reloadT=0;
        this.gun.onShellIn=null;
        this.gun.shellMode=true;
      }else if (wid === 'sg12') {
        // 霰弹枪逐发塞弹`)
  patch('    this.reloadWeapon = id;\n    if (id === \'sg12\') {',`    this.reloadWeapon = id;
    if (id==='sg12' || (w.duel&&id==='rk9')) {`)
  patch('      this.gun.onShellIn = () => this._onSgShellIn();\n      this.feel.clear();',`      this.gun.onShellIn = () => this._onSgShellIn();
      const next=this.feel.nextDue;
      this.feel.clear();
      if(w.duel){
        this.feel.nextDue=next;
        this.deadeye.loader.begin();
      }`)
  patch('    this.gun.reloadDur = w.reloadTime;', '    this.gun.reloadDur = w.reloadTime;\n    if(w.duel)this.deadeye.loader.begin();')
  patch('    this.gun.endShellReload();   // 左手回护木', '    if(this.gun.shellProp)this.gun.shellProp.visible=false;\n    this.gun.endShellReload();   // 左手回护木')
  patch('    this.gun.onShellIn = null;   // 断开塞入回调', '    if(this.duelMode&&this.gun.shellMode)this.gun.endShellReload();\n    this.gun.onShellIn = null;   // 断开塞入回调')
  patch('    this.roundTime += dt;', '    this.roundTime += dt;\n    if(this.duelMode)this.deadeye.loader.step();')
  patch('    this.gun.update(dt, gunState);','    if(this.duelMode)this.deadeye.loader.pose(gunState);\n    this.gun.update(dt, gunState);')
  patch('    const progress = !loading ? 0 : shell', '    const progress = !loading ? 0 : this.duelMode ? this.deadeye.loader.progress() : shell')
  patch('      p.speed=0;p.sprinting=false;p.externalUpd=null;', '      if(this.duelMode)this.deadeye.reset();\n      p.speed=0;p.sprinting=false;p.externalUpd=null;')
  patch('    if (this.reloading && now >= this.reloadEnd) this.finishReload();',`    if (this.reloading && now >= this.reloadEnd) this.finishReload();
    if(this.duelMode&&this.player.alive&&!this.reloading&&!this.mpKillcamPlay&&
       this.ammo[this.settings.weapon]?.mag===0 && now-this.lastShotAt>=160)this.startReload();`)
  return src
}
