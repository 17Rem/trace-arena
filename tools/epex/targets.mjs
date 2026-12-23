// Adapt the supplied client only at bundle time. Keep all movement, controls,
// hit bookkeeping, first-person weapon rendering and map logic in the game.
export function patchTargets(path, source, replace, splice) {
  const patch=(a,b)=>{source=replace(source,a,b)}
  const cut=(a,b,value)=>{source=splice(source,a,b,value)}
  if(path==='range/game/config.js'){
    source="import {paints,heads} from 'epex-extra/target-look.mjs';\n"+source
    cut('export const BOT_COLORS = [','const GFX_HIGH = {',
      'export const BOT_COLORS=paints;\nexport const OUTFITS=heads;\n\n')
    patch("botColor: 'shadow',","botColor: 'coral',")
  }
  if(path==='range/game/hud.js'){
    source="import {plateY} from 'epex-extra/target-shape.mjs';\n"+source
    patch('item.bot.pos.y + 2.05 - item.bot.crouch * 0.3','item.bot.pos.y+plateY(item.bot.crouch)')
    patch('b.pos.y + 2.05 - b.crouch * 0.3','b.pos.y+plateY(b.crouch)')
  }
  if(path==='range/game/bots.js'){
    patch("import * as CANNON from '../../vendor/cannon-es.js';",
      "import {TargetRig,setTargetColor} from 'epex-extra/target-rig.js';")
    // buildLightWeapon is still needed for ground pickups.
    cut('const M = {','const box = (w, h, d, m,',`const M = {
  plate:new THREE.MeshStandardMaterial({color:0xb9c3c7}),
  trim:new THREE.MeshStandardMaterial({color:0x9aa4a8}),
  gun:new THREE.MeshStandardMaterial({color:COLORS.botGun,roughness:.5,metalness:.7}),
};
export {setTargetColor as setBotColor};

`)
    cut('function capsule(r, len, m,','export function buildLightWeapon(')
    patch('export class Bot {','export class Bot extends TargetRig {')
    patch('    this.scene = scene;', '    super();\n    this.scene = scene;')
    cut('    // 实例材质集','  spawn(spawnPoint, opts = {}) {',
      '    this.buildTarget(WEAPONS,BotFlashTex());\n  }\n\n')
    cut('    this.upper.rotation.set(this.upperBaseX ?? -0.16','    this.deadT = 0;',
      '    this.alive=true;\n    this.resetTarget();\n')
    cut('  segmentHit(p0, p1) {','  damage(amount, isHead, hitDir = null) {')
    cut('  _updateSwitchAnim(dt) {','  reactDodge() {')
    cut('  tickFlinch(dt) {','  update(dt, ctx) {')
    cut('    // 枪口朝玩家\n    this.rifle.rotation.x = -0.05;','    // 射击\n')
    patch('_botFlashTex.colorSpace = THREE.SRGBColorSpace;',
      '_botFlashTex.userData.shared=true;\n  _botFlashTex.colorSpace=THREE.SRGBColorSpace;')
  }
  if(path==='range/game/main.js'){
    source="import {targetHit,plateY} from 'epex-extra/target-shape.mjs';\nimport {bindTargetPreview} from 'epex-extra/target-preview.js';\n"+source
    patch("    if (d.botColor === 'bone') d.botColor = 'shadow';",'')
    patch('    return new Bot(this.scene, index, simple, this.settings.gfx.ragdolls !== false);',
      '    const actor=new Bot(this.scene,index,simple,this.settings.gfx.ragdolls!==false);\n    actor.applyOutfit(this.outfitOf());\n    return actor;')
    patch('    for (const b of this.bots) if (!b.mpLocalBot) b.applyOutfit(outfit);',
      '    for(const b of this.bots)b.applyOutfit(outfit);\n    this._kcVictim?.applyOutfit(outfit);')
    patch('      b.randomizeLook(`local-${i}`);', '      b.setTargetTeam(tdm && team===0);')
    patch('      unit.randomizeLook(`local-${bot.index}`);',
      '      unit.setTargetTeam(bot.ally);')
    patch('    if (e.bot) unit.randomizeLook(e.id || name);',
      "    unit.setTargetTeam(this.mpMode==='tdm' && e.team===this.mpSelfTeam());")
    patch('      victim._kcDead = false;', `      victim.setTargetTeam(this.mpMode==='tdm');
      victim.applyOutfit(this.outfitOf());
      victim._kcDead=false;`)
    patch('    u.model.rotation.y = p.yaw;', "    u.model.rotation.y=p.yaw;\n    if(u.ally!==(this.mpMode==='tdm'))u.setTargetTeam(this.mpMode==='tdm');")
    patch('          p.youSpr.visible = true;',`          p.sprite.position.y=plateY(victim.crouch);
          p.youSpr.position.y=p.sprite.position.y+.46;
          p.youSpr.visible=true;`)
    // Keep small labels readable above light backgrounds. Move the team badge
    // to the name, instead of leaving it half-way to the next actor.
    patch('  g.fillText(text, 128, 24);\n  // 阵营盾牌：',`  g.lineJoin='round';g.lineWidth=3;
  g.strokeStyle='rgba(4,16,28,.74)';
  g.strokeText(text,128,24);g.fillText(text,128,24);
  // 阵营盾牌：`)
    patch('    g.fillStyle = badge.color;',`    g.translate(Math.max(0,86-g.measureText(text).width/2),0);
    g.fillStyle=badge.color;`)
    patch('      for (const material of Object.values(unit.M)) material.dispose();','')
    source=source.replaceAll('if (o.material.map && o.material.map !== _arrowTex',
      'if (o.material.map && !o.material.map.userData.shared && o.material.map !== _arrowTex')
    patch('    if (victim.model) victim.model.visible = false;   // 在世模型让位给物理布娃娃','')
    patch('          if (u.model) u.model.visible = false;', '')
    patch('        u.tickDead(dt, { over: true });',
      '        u.tickDead(dt,{over:true});\n        u.group.visible=u.model.visible;')
    cut('      for (const part of hitParts(e.pos.y, e.crouch)) {','    }\n    return { end: end.lerpVectors(start, end, hitT)',
      '      const h=targetHit(start,end,e);\n      if(h && h.t<hitT){hitT=h.t;best={unit:e,head:h.isHead};}\n')
    // The preview shares the tiny palette. No per-actor material copies.
    cut('    // 手持真实第一人称枪模','    this._attachPreviewDrag(canvas, this._opPrev);',
      '    bot.model.rotation.y=Math.PI+.76;\n    this._opPrev={renderer,scene,camera,bot,idleT:0};\n    bindTargetPreview(this._opPrev,canvas,()=>this._syncOperatorPreviewSize());\n')
    cut('  /** 换装后：预览模型补挂','  /** 皮肤预览：真实枪模',`  _refreshPreviewOutfit(){
    this._opPrev?.bot.applyOutfit(this.outfitOf());
  }
  _recolorPreviewBot(){
    this._refreshPreviewOutfit();
    const b=this._opPrev.bot;
    b.setWeaponModel(this.settings.weapon,false,true);
    b.applyLocomotion(0);
    b._updateArmIK();
  }

`)
    cut('        // 持枪待机动画：','        // 自转：拖拽中暂停',
      '        const bot=pv.bot;\n        pv.stepStance(dt);\n')
    patch('if (pv.idleT > 2) bot.model.rotation.y += dt * 0.55;',
      'if(pv.auto && pv.idleT>1.5)bot.model.rotation.y+=dt*.46;')
    patch('    setBotColor(bot.hex);',`    setBotColor(bot.hex);
    document.documentElement.style.setProperty('--target-ink','#'+bot.hex.toString(16).padStart(6,'0'));
    const label=$('target-paint');if(label)label.textContent=bot.name;`)
  }
  return source
}
