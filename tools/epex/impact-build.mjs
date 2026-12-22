export function patchImpact(path,src,replace,splice){
  const patch=(a,b)=>{src=replace(src,a,b)}
  const cut=(a,b,val)=>{src=splice(src,a,b,val)}
  if(path==='range/game/config.js'){
    patch('audio: { master: 0.42, shotVol: 1, ambient: true }',
      'audio: { master: 0.42, shotVol: 1, bellVol: 1, ambient: true }')
  }
  if(path==='range/game/hud.js'){
    // Head and kill are independent so a lethal headshot keeps its colour.
    patch("    else if (head) this.el.hitmark.classList.add('head');",
      "    if (head) this.el.hitmark.classList.add('head');")
  }
  if(path==='range/game/sound.js'){
    src="import {primeBell,playBell} from 'epex-extra/impact.mjs';\n"+src
    patch('    this.master = null;', '    this.master = null;\n    this.bellVolume=1;')
    patch('      this.master.gain.value = 0.42;', '      this.setVolume(this.volume??1);')
    patch('      this.loadSamples();','      this.loadSamples();\n      primeBell(this);')
    // Head feedback must run before the early returns for armour and shield breaks.
    patch('  hit(head = false, shield = false, broke = false, gainScale = 1) {',
      '  hit(head = false, shield = false, broke = false, gainScale = 1, killed = false) {')
    patch('    if (broke) return;\n    gainScale *= HIT_GAIN;',
      `    if(head && this.bellVolume>0)return playBell(this,broke,killed,gainScale);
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
  patch("'o-shotvol': 0,", "'o-shotvol': 0, 'o-bellvol': 0,")
  patch("'o-shotvol': 1 };", "'o-shotvol': 1, 'o-bellvol': 1 };")
  patch("      'o-shotvol': 'audio.shotVol',","      'o-shotvol': 'audio.shotVol',\n      'o-bellvol': 'audio.bellVol',")
  patch('    this.audio = new SoundKit();',`    this.audio = new SoundKit();
    this.audio.bellVolume=this.settings.audio.bellVol;`)
  patch('    d.audio = { ...DEFAULT_SETTINGS.audio, ...(saved.audio || {}) };',
    `    d.audio = { ...DEFAULT_SETTINGS.audio, ...(saved.audio || {}) };
    d.audio.bellVol=Number.isFinite(d.audio.bellVol)?clamp(d.audio.bellVol,0,1.5):1;`)
  patch("    physSlider('o-shotvol', (v) => {",`    physSlider('o-bellvol', (v) => {
      this.settings.audio.bellVol=this.audio.bellVolume=v;
      $('v-bellvol').textContent=Math.round(v*100)+'%';
    });
    physSlider('o-shotvol', (v) => {`)
  patch("    uiSet('o-shotvol', aud.shotVol);",`    uiSet('o-bellvol', aud.bellVol);
    this.audio.bellVolume=aud.bellVol;
    $('v-bellvol').textContent=Math.round(aud.bellVol*100)+'%';
    uiSet('o-shotvol', aud.shotVol);`)
  return src
}
