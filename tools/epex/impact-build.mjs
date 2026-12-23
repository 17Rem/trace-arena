export function patchImpact(path,src,replace,splice){
  const patch=(a,b)=>{src=replace(src,a,b)}
  const cut=(a,b,val)=>{src=splice(src,a,b,val)}
  if(path==='range/game/config.js'){
    patch('audio: { master: 0.42, shotVol: 1, ambient: true }',
      'audio: { master: 0.42, shotVol: 1, enemyVol: 1, stepVol: 1, bellVol: 1, ambient: true }')
  }
  if(path==='range/game/hud.js'){
    // Sustain a dim edge while under fire. Never restart a full-screen
    // flash every tick of an automatic weapon or continuous beam.
    cut('  flashDamage(fromPos, playerPos, playerYaw, opts = {}) {',
      '    if (!this.el.dirs || !fromPos) return;',`  edgeLight(el,level){
    clearTimeout(el._edgeTimer);
    el.style.transition='opacity 65ms ease-out';
    el.style.opacity=String(level);
    if(level)el._edgeTimer=setTimeout(()=>{
      el.style.transition='opacity 300ms ease-out';
      el.style.opacity='0';
    },145);
  }
  flashDamage(fromPos, playerPos, playerYaw, opts = {}) {
    this.edgeLight(this.el.hurt,opts.edge===false?0:.20);
`)
    cut('  flashBreak() {','  flashWhite(',`  flashBreak(edge=true) {
    this.edgeLight(this.el.blue,edge ? .30 : 0);
  }

`)
    patch("      this.el.hurt.style.opacity = '0';",
      "      this.edgeLight(this.el.hurt,0);this.edgeLight(this.el.blue,0);")
    // Head and kill are independent so a lethal headshot keeps its colour.
    patch("    else if (head) this.el.hitmark.classList.add('head');",
      "    if (head) this.el.hitmark.classList.add('head');")
  }
  if(path==='range/game/sound.js'){
    src="import {primeBell,playBell} from 'epex-extra/impact.mjs';\n"+src
    src="import {footfall,primeSteps} from 'epex-extra/footsteps.mjs';\n"+src
    patch('    this.master = null;', '    this.master = null;\n    this.bellVolume=this.enemyVolume=this.stepVolume=this.localVolume=1;')
    patch('      this.master.gain.value = 0.42;', '      this.setVolume(this.volume??1);')
    patch('      this.loadSamples();','      this.loadSamples();\n      primeBell(this);primeSteps(this);')
    patch('const SELF_SHOT_GAIN = 1.5, OTHER_SHOT_GAIN = 1.2, STEP_GAIN = 1.8, HIT_GAIN = 3;',
      'const SELF_SHOT_GAIN=.83, OTHER_SHOT_GAIN=1.42, HIT_GAIN=3;')
    patch('    refDistance: 3,\n    maxDistance: 60,\n    rolloffFactor: 2.6,',
      '    refDistance: 5,\n    maxDistance: 64,\n    rolloffFactor: .68,')
    patch('    gainScale *= SELF_SHOT_GAIN;', '    if(!(gainScale>0))return;\n    gainScale *= SELF_SHOT_GAIN;')
    patch('    if (t - last < 0.075) return;', '    if (!this.enemyVolume || t - last < .046) return;')
    patch('const gain = Math.min(0.75, (SoundKit.ShotGain[cls] || 1.0) * 0.42 * (0.72 + 0.28 * near)) * OTHER_SHOT_GAIN;',
      'const gain=Math.min(.84,(SoundKit.ShotGain[cls]||1)*.61)*(.85+.15*near)*OTHER_SHOT_GAIN*this.enemyVolume;')
    patch('2200 + 6800 * near * near','3300 + 6500 * near')
    patch('const atten = 3 / (3 + 2.6 * Math.max(0, lp - 3));',
      'const atten=this.enemyVolume*5/(5+.68*Math.max(0,lp-5));')
    // The charge rifle has separate attack, loop and finisher paths.
    src=src.replaceAll('const gain = pos ? OTHER_SHOT_GAIN : SELF_SHOT_GAIN;',
      'const gain=pos?OTHER_SHOT_GAIN*this.enemyVolume:SELF_SHOT_GAIN*this.localVolume;\n    if(!gain)return;')
    patch('pos ? 0.30 * OTHER_SHOT_GAIN : 0.5 * SELF_SHOT_GAIN',
      'pos ? .30 * OTHER_SHOT_GAIN*this.enemyVolume : .5 * SELF_SHOT_GAIN*this.localVolume')
    patch('gain: (1.1 + Math.random() * 0.3) * SELF_SHOT_GAIN,',
      'gain:(1.1+Math.random()*.3)*SELF_SHOT_GAIN*this.localVolume,')
    cut('  step(sprint = false) {','  jump() {',
      '  step(sprint=false){footfall(this,sprint)}\n\n')
    cut('  enemyStep(pos, sprint, camera) {','  slideStart()',
      '  enemyStep(pos,sprint,camera,weight=1){\n    if(pos && camera)footfall(this,sprint,pos,camera,weight);\n  }\n\n')
    // Head feedback must run before the early returns for armour and shield breaks.
    patch('  hit(head = false, shield = false, broke = false, gainScale = 1) {',
      '  hit(head = false, shield = false, broke = false, gainScale = 1, killed = false) {')
    patch('    if (broke) return;\n    gainScale *= HIT_GAIN;',
      `    if(head && this.bellVolume>0)return playBell(this,broke,killed,gainScale,shield);
    // With the chime off, keep ordinary flesh and shield feedback.
    if (broke) return;
    gainScale *= HIT_GAIN;`)
    patch('f0: head ? 2650 : 2150, f1: head ? 1750 : 1380','f0: 2150, f1: 1380')
    cut("    if (head) {\n      const s = this._pick('head');", "    const s = this._pick('hitFlesh');", '')
    patch('hitShield: [], head: [], break: [],','hitShield: [], break: [],')
    patch('  shieldBreak(outgoing = false) {','  shieldBreak(outgoing = false, head = false) {')
    patch('    const gain = outgoing ? HIT_GAIN : 1;',
      '    const gain = outgoing ? HIT_GAIN * (head && this.bellVolume>0 ? .24 : 1) : 1;')
  }
  if(path!=='range/game/main.js')return src
  src="import {botStep} from 'epex-extra/footsteps.mjs';\n"+src
  cut('      // 3D 敌人脚步：按其速度累积步距', '    // 本地 PVP 死亡回放录制',
    '      if(this.settings.sound!==false)botStep(this,b,dt);\n    }\n\n')
  const flinch=`    if (this.settings.fireback) {
      this.feel.pitch += rndR(0.004, 0.014);
      this.feel.yaw += rndR(-0.012, 0.012);
    }`
  if(src.split(flinch).length!==3)throw Error('Expected both incoming damage paths')
  src=src.replaceAll(flinch,'').replaceAll('this.hud.flashBreak();','this.hud.flashBreak(this.settings.fireback);')
  patch('this.hud.flashDamage(fromPos, this.player.pos, this.player.yaw);',
    'this.hud.flashDamage(fromPos,this.player.pos,this.player.yaw,{edge:this.settings.fireback,id:shooter?.mpLocalBot?this._localBotId(shooter):undefined});')
  patch('this.hud.flashDamage({ x: msg.x || 0, z: msg.z || 0 }, this.player.pos, this.player.yaw, {',
    'this.hud.flashDamage({x:msg.x||0,z:msg.z||0},this.player.pos,this.player.yaw,{edge:this.settings.fireback,')
  src="import {feedback,pelletImpact} from 'epex-extra/impact.mjs';\n"+src
  patch('    const pellets = w.pellets || 1;\n    for (let i = 0; i < pellets; i++) {',
    `    const pellets = w.pellets || 1;
    const batch=pellets>1?{head:false,hit:false,killed:false,hadShield:false,broke:false}:null;
    for (let i = 0; i < pellets; i++) {`)
  patch('      instantShot(this,eye,pdir,tracerOrigin,footBox,null,0,segSphere,armorTierFor);\n    }',
    `      instantShot(this,eye,pdir,tracerOrigin,footBox,null,0,segSphere,armorTierFor,batch);
    }
    if(batch?.hit)feedback(this,batch.head,batch);`)
  patch('  onBotHit(bot, hit, isHead, dmgOverride = null) {',
    '  onBotHit(bot, hit, isHead, dmgOverride = null, batch = null, melee = false) {')
  patch('this.onBotHit(best.b, hit, false, w.dmgBody);','this.onBotHit(best.b, hit, false, w.dmgBody, null, true);')
  patch('    this.stats.hits++;\n    if (isHead) this.stats.heads++;',
    '    if(batch)pelletImpact(batch,isHead,res);\n    else feedback(this,isHead,res,null,melee);')
  patch('    this.audio.hit(isHead, res.hadShield, res.broke);\n','')
  patch('    this._crHeld = true;', '    this._crHeld = true;\n    this._crImpact={};')
  patch('    this.stats.hits++;\n    this.stats.dmg += dmg;',
    '    feedback(this,isHead,res,this._crImpact);\n    if(this.stats.firstHitAt<0)this.stats.firstHitAt=this.roundTime;\n    this.stats.dmg += dmg;')
  cut('    this.audio.hit(isHead, res.hadShield, res.broke);   // 滋崩', '\n', '')
  patch('    if (res.broke) this.audio.shieldBreak(true);\n    if (res.killed) this.onBotKilled(bot);',
    '    if (res.broke) this.audio.shieldBreak(true,isHead);\n    if (res.killed) this.onBotKilled(bot);')
  patch('      this.effects.shieldBreakBurst(hit.point, armorHex);\n      this.audio.shieldBreak(true);',
    '      this.effects.shieldBreakBurst(hit.point, armorHex);\n      this.audio.shieldBreak(true,isHead||batch?.head);')
  const old='    if (this.settings.hitmarker) this.hud.hit(isHead, res.killed);\n'
  if(src.split(old).length!==3)throw Error('Unexpected HUD hit sites')
  src=src.replaceAll(old,'')
  // Register the new volume with the existing keyboard, touch, save and reset handlers.
  patch("'o-shotvol': 0,", "'o-shotvol': 0, 'o-bellvol': 0, 'o-enemyvol': 0, 'o-stepvol': 0,")
  patch("'o-shotvol': 1 };", "'o-shotvol': 1, 'o-bellvol': 1, 'o-enemyvol': 1, 'o-stepvol': 1 };")
  patch("      'o-shotvol': 'audio.shotVol',","      'o-shotvol': 'audio.shotVol',\n      'o-bellvol': 'audio.bellVol', 'o-enemyvol':'audio.enemyVol', 'o-stepvol':'audio.stepVol',")
  patch('    this.audio = new SoundKit();',`    this.audio = new SoundKit();
    this.audio.localVolume=this.settings.audio.shotVol;
    for(const s of ['bell','enemy','step'])this.audio[s+'Volume']=this.settings.audio[s+'Vol'];`)
  patch('    d.audio = { ...DEFAULT_SETTINGS.audio, ...(saved.audio || {}) };',
    `    d.audio = { ...DEFAULT_SETTINGS.audio, ...(saved.audio || {}) };
    for(const key of ['bellVol','enemyVol','stepVol'])
      d.audio[key]=Number.isFinite(d.audio[key])?clamp(d.audio[key],0,1.5):1;`)
  patch("    physSlider('o-shotvol', (v) => {",`    for(const s of ['bell','enemy','step'])physSlider('o-'+s+'vol',v=>{
      this.settings.audio[s+'Vol']=this.audio[s+'Volume']=v;
      $('v-'+s+'vol').textContent=Math.round(v*100)+'%';
    });
    physSlider('o-shotvol', (v) => {
      this.audio.localVolume=v;`)
  patch("    uiSet('o-shotvol', aud.shotVol);",`    for(const s of ['bell','enemy','step']){
      const v=aud[s+'Vol'];
      uiSet('o-'+s+'vol', v);
      this.audio[s+'Volume']=v;
      $('v-'+s+'vol').textContent=Math.round(v*100)+'%';
    }
    this.audio.localVolume=aud.shotVol;
    uiSet('o-shotvol', aud.shotVol);`)
  return src
}
