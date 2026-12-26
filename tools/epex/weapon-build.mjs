import {arsenal,revolverSpec as spec,headScale} from './arsenal.mjs'
import {handling} from './balance.mjs'

function revolver(entry,shared,replace){
  if(shared){
    entry=replace(entry,'mag: 17, reserve: 85, rpm: 560, dmg: 22, headMul: 42 / 22,',
      `mag: ${spec.mag}, reserve: ${spec.mag*5}, rpm: ${spec.rpm}, dmg: ${spec.body}, headMul: ${spec.head} / ${spec.body},`)
    return replace(entry,'reload: 1.30, spread: 0.008, range: 60,',`reload: ${spec.reload}, spread: 0, range: 100,`)
  }
  const data=entry.match(/    mag: 17,[\s\S]*?(?=    pose: \{)/)
  if(!data)throw Error('Pistol data changed')
  entry=replace(entry,data[0],`    mag: ${spec.mag}, rpm: ${spec.rpm}, reloadTime: ${spec.reload},
    dmgBody: ${spec.body}, dmgHead: ${spec.head},
    bulletSpeed: 240, bulletDrop: 10,
    spreadHip: 0, spreadAds: 0, growthHip: 0, growthAds: 0, spreadMax: 0,
    unityOptic: true, adsFovScale: 1, vmZoom: 46,
    kickHip: 1.04, kickAds: 0.46, shakePerShot: 0.022, shakeMax: 0.10,
    vmMuzzleRise: 0.38, vmMuzzleStiff: 980, vmMuzzleDamp: 52,
    vmMuzzleAds: 0.43, vmAdsStab: 0.96, adsPitchMul: 0.55,
    camShakeHip: 0.27, camShakeAds: 0.11,
    shakeAdsMul: 0.46, shakeAdsRot: 0.49, shakeAdsZBoost: 0.52,
    pattern: makeRecoilPattern({ len: ${spec.mag}, seed: 0x3a7c, climb: 0.83, wobble: 0.055 }),
    caliber: '重型',
`)
  return entry.replaceAll('0.014, -0.145','0.015, -0.218').replace('-0.038, -0.330','-0.066, -0.332')
}

// Reduce both the local game and shared simulation lists before Vite bundles
// them. Existing wire and save IDs stay valid. Do not edit the author's tree.
function table(src,shared,replace){
  const block=src.match(/export const WEAPONS = \{\n([\s\S]+?)^\};/m)
  if(!block)throw Error('Missing weapon definitions')
  const entries=new Map([...block[1].matchAll(/^  (\w+): \{\n[\s\S]*?^  \},/gm)].map(m=>[m[1],m[0]]))
  const ids=[]
  const retained=Object.entries(arsenal).map(([id,meta])=>{
    const key=shared?({vx9:'ar',kx4:'smg'}[id]||id):id
    ids.push(key)
    const raw=entries.get(key)
    if(!raw)throw Error('No weapon data for '+key)
    const definition=shared
      ? raw.replace(/name: '[^']+', short: '[^']+'/, "name: '"+meta.name+"', short: '"+meta.name+"'")
      : raw.replace(/code: '[^']+', name: '[^']+'/, "code: '"+meta.name+"', name: '"+meta.name+"', role: '"+meta.role+"', mode: '"+meta.mode+"'")
    if(definition===raw)throw Error('Missing weapon label for '+key)
    let row=id==='p9'?revolver(definition,shared,replace):definition
    if(id==='kx4'&&!shared)row=row.replaceAll('0.006, -0.850','0.006, -0.624')
    const profile=handling[id]
    if(profile){
      row=replace(row,'    mag: ','    adsMoveScale: '+profile.ads+',\n    mag: ')
      if(profile.rpm)row=replace(row,'rpm: 950,','rpm: '+profile.rpm+',')
    }
    // Keep the save slot while replacing the old drum gun in both simulations.
    if(id==='tr9'){
      if(shared){
        row=replace(row,'mag: 50, reserve: 350, rpm: 720, dmg: 13,','mag: 27, reserve: 243, rpm: 720, dmg: 16,')
        row=replace(row,'reload: 2.40, spread: 0.015,','reload: 1.44, spread: 0.009,')
      }else{
        row=replace(row,'mag: 50, rpm: 720, reloadTime: 2.40,','mag: 27, rpm: 720, reloadTime: 1.44,')
        row=replace(row,'dmgBody: 13,','dmgBody: 16,')
        row=replace(row,"caliber: '5.7mm'","caliber: '能量'")
        row=replace(row,'spreadHip: 0.62, spreadAds: 0.04,','spreadHip: 0.52, spreadAds: 0.035,')
        row=replace(row,'growthHip: 0.120, growthAds: 0.012, spreadMax: 3.2,','growthHip: 0.075, growthAds: 0.003, spreadMax: 2.5,')
        row=replace(row,'len: 25, seed: 0x3d90, climb: 1.05, wobble: 0.19','len: 27, seed: 0x3d90, climb: 0.78, wobble: 0.10')
        row=replace(row,'holdL: [-0.014, -0.135, -0.120]','holdL: [-0.018, -0.067, -0.188]')
      }
    }
    if(id==='kx4'&&!shared)row=replace(row,'growthAds: 0.012,','growthAds: 0.002,')
    if(id==='rk9'){
      if(shared)row=replace(row,'dmg: 16,','dmg: '+profile.body+',')
      else{
        row=replace(row,'dmgBody: 16,','dmgBody: '+profile.body+',')
        row=replace(row,'spreadAds: 0.055,','spreadAds: 0.040,')
        row=replace(row,'growthAds: 0.016,','growthAds: 0.006,')
        row=replace(row,'climb: 1.55, wobble: 0.20','climb: 1.30, wobble: 0.20')
      }
    }
    if(id==='sr50'){
      const key=shared?'dmg: ':'dmgBody: '
      row=replace(row,key+'110,',key+profile.body+',')
    }
    if(id==='sg12'&&!shared){
      row=replace(row,'vmMuzzleAds: 1.0, vmAdsStab: 1.0,','vmMuzzleAds: 0.075, vmAdsStab: 1.0,')
      row=replace(row,'pellets: 8, pelletSpread: 3.0,','pellets: 8,')
      row=replace(row,'spreadHip: 3.4, spreadAds: 2.4,','spreadHip: 2.4, spreadAds: 1.7,')
    }
    const multiplier=headScale(id)
    if(shared){
      const old=row.match(/headMul: [^,]+,/)
      if(!old)throw Error('Missing head multiplier '+id)
      row=replace(row,old[0],'headMul: '+multiplier+',')
    }else{
      const old=row.match(/dmgBody: ([\d.]+), dmgHead: [\d.]+,/)
      if(!old)throw Error('Missing weapon damage '+id)
      row=replace(row,old[0],'dmgBody: '+old[1]+', dmgHead: '+(+old[1]*multiplier)+',')
    }
    if(id==='cr7')row=replace(row,'finHeadMul: 1.85,','finHeadMul: '+multiplier+',')
    return row.replace(/((?:dmgHead|headMul|finHeadMul): [\d.]+,)[ \t]+\/\/.*/g,'$1')
  })
  src=replace(src,block[0],'export const WEAPONS = {\n'+retained.join('\n')+'\n};')
  const update=(name,value)=>{
    const match=src.match(new RegExp('export const '+name+' = .*?;'))
    if(!match)throw Error('Missing '+name)
    src=replace(src,match[0],'export const '+name+' = '+value+';')
  }
  update('WEAPON_ORDER',JSON.stringify(ids))
  return src
}

export function patchWeapons(path,src,replace,splice){
  const patch=(from,to)=>{src=replace(src,from,to)}
  const cut=(a,b,value)=>{src=splice(src,a,b,value)}
  if(path==='shared/pvp.js')return table(src,true,replace)
  if(path==='range/game/config.js'){
    cut('export const SKIN = {','export const DOT_COLORS =','')
    cut("  skin: 'standard',","  map: 'arena',",'')
    return table(src,false,replace)
  }
  if(path==='range/game/hud.js'){
    patch('const v = Math.round(amount);','const v=Math.round(amount*10)/10;')
    patch('String(Math.round(item.sum))','String(Math.round(item.sum*10)/10)')
  }
  if(path==='range/game/player.js'||path==='range/game/bots.js'){
    src="import {damageRemainder,clearStreak} from 'epex-extra/balance.mjs';\n"+src
    patch('    this.alive = false;', '    this.alive = false;\n      clearStreak(this);')
    patch('this.shield -= absorbed;', 'this.shield = damageRemainder(this.shield,absorbed);')
    patch('this.hp -= rest;', 'this.hp = damageRemainder(this.hp,rest);')
    if(path==='range/game/bots.js')patch('if (this.shield <= 0 && rest > 0) broke = true;',
      'if (this.shield <= 0) broke = true;')
  }
  if(path==='range/game/feel.js'){
    src="import {handling,precisionCone,startCycle} from 'epex-extra/balance.mjs';\n"+src
    src="import {automaticKick,advanceKick,clearKick} from 'epex-extra/recoil.mjs';\n"+src
    for(const method of ['reset','clear','setWeapon']){
      const start='  '+method+'() {'
      patch(start,start+'\n    clearKick(this);')
    }
    patch('    if (!(holdRecoil && trigger)) {',
      '    advanceKick(this,dt,holdRecoil && trigger);\n    if (!(holdRecoil && trigger)) {')
    patch('    this.shots = 0;', '    this.shots = 0;\n    this.cycles = Object.create(null);')
    patch('    const interval = 60000 / w.rpm;',
      '    if (now < this.cycles[w.id]?.until) return false;\n    const interval = 60000 / w.rpm;')
    patch('    if (!auto) this.semiLatch = true;',
      '    startCycle(this,w,now);\n    if (!auto) this.semiLatch = true;')
    patch('  spreadDeg(w, ads, { speed = 0, onGround = true, crouch = 0, crouchHeld = false } = {}) {',
      `  spreadDeg(w, ads, state = {}) {
    if(handling[w.id]?.cycle)return precisionCone(w,this.spread,ads,state.scope??0,state);
    const {speed=0,onGround=true,crouch=0,crouchHeld=false}=state;`)
    cut('    const table = w.pattern;','    const spread = this.spreadDeg(',`    this.returnRate=w.id==='p9'?14:5;
    this.idx++;
    this.shots++;
    let pitch,yaw;
    if(ctx.deterministic){
      ({pitch,yaw}=automaticKick(this,w,ads,recScale,rndR));
    }else{
      const p=w.pattern[(this.idx-1)%w.pattern.length];
      const gain=recScale*(ads?(w.adsPitchMul??.32):1);
      pitch=(p[1]+rndR(-.09,.09))*gain*(w.kind==='狙击枪'?2.5:5);
      yaw=(p[0]+rndR(-.07,.07))*gain*1.5;
      this.pitch+=pitch*DEG;
      this.yaw+=yaw*DEG;
    }
`)
    patch('const k = 1 - Math.exp(-5.0 * dt);','const k = 1 - Math.exp(-(this.returnRate||5)*dt);')
  }
  if(path==='range/game/gun-mesh-batch.js'){
    patch('function mergeParts(parts) {','export function mergeParts(parts) {')
  }
  if(path==='range/game/gun.js'){
    src="import {buildArms,indexDrum,cycleParts} from 'epex-extra/weapon-models.js';\n"+src
    patch('import { batchGunMeshes }', 'import { batchGunMeshes, mergeParts }')
    patch('WEAPON_ORDER, SKIN, adsTimeFor','WEAPON_ORDER, adsTimeFor')
    cut('export function skinPaletteOf(', 'export function buildGun(', '')
    cut('  setSkin(skinId, weaponId) {', '  setReticle({', '')
    patch("    this.skin = 'standard';\n",'')
    src=src.replace(/^ *\w+\.userData\.skinRef = [^\n]+\n/gm,'')
    cut('  const FRAMES = { uzi:', '  if (!b.knife) batchGunMeshes(id, g);',`  if(b.knife) buildKnifeBody(g,M);
  else buildArms(id,g,M,spec,{cachedGeo,box,rbox,cyl,addReflexSight,
    addTubeSight,addScope,batchGunMeshes,mergeParts,DOT_TEX,BOLT_KNOB_X});
`)
    patch('    if (w.boltTravel) this.boltKick = 1;',`    if (w.boltTravel) this.boltKick = 1;
    if(this.current==='p9')indexDrum(this.guns.p9);`)
    patch('      this.pumpWait = 0;\n      this.boltT = 0;\n      this.clearMuzzleSmoke();',
      `      this.pumpWait = 0;
      this.boltT = 0;
      if(id==='p9'){
        const drum=this.guns[id].userData.revolver;
        drum.index=0;
        drum.elapsed=1;
      }
      this.clearMuzzleSmoke();`)
    patch('    if (w.boltTravel && (this.pumpT',`    cycleParts(model,this,dt,state.rounds);
    if (w.boltTravel && (this.pumpT`)
    patch('new THREE.TorusGeometry(eyeR, 0.0035, 10, 32)', 'new THREE.TorusGeometry(eyeR, 0.0022, 8, 64)')
  }
  if(path==='range/game/sound.js'){
    patch('    gainScale *= SELF_SHOT_GAIN;\n    if (this.ctx.state',`    gainScale *= SELF_SHOT_GAIN;
    if(weapon==='tr9'&&gainScale>0){
      this._tone({type:'sine',f0:1240,f1:210,dur:.087,gain:.16*gainScale});
      this._tone({type:'triangle',f0:245,f1:69,dur:.10,gain:.17*gainScale});
    }
    if(weapon==='p9'&&gainScale>0){
      this._tone({type:'triangle',f0:177,f1:42,dur:.176,gain:.34*gainScale});
      this._tone({type:'sine',f0:95,f1:48,dur:.21,gain:.27*gainScale});
      this._noise({dur:.03,type:'highpass',freq:2800,q:.6,gain:.076*gainScale,when:.093});
    }
    if (this.ctx.state`)
    patch('    const j = 1 + (Math.random() - 0.5) * 0.1;    // ±5% 微变调',
      "    const j = (weapon==='p9'?.82:weapon==='rk9'?.86:weapon==='tr9'?.93:1)*(1+(Math.random()-.5)*.07);    // ±5% 微变调")
  }
  if(path==='range/game/main.js'){
    src="import {pelletRay,pumpSwapSeconds,clearStreak} from 'epex-extra/balance.mjs';\n"+src
    src="import {recoilScale} from 'epex-extra/recoil.mjs';\n"+src
    patch('    this.feel.setWeapon();','    clearStreak(this.player);\n    this.feel.setWeapon();')
    patch('    this.reloadWeapon = id;','    clearStreak(this.player);\n    this.reloadWeapon = id;')
    patch('    this.updateHUD(false);','    updateStreakHud(this);\n    this.updateHUD(false);')
    patch('    selectMagazine(this,i,prevSlot);\n    this.setWeapon(id, true);',
      `    selectMagazine(this,i,prevSlot);
    const swapTime=pumpSwapSeconds(this.feel,this.settings.weapon,id,performance.now());
    this.setWeapon(id,true,false,swapTime);`)
    patch('  setWeapon(id, force = false, keepViewModel = false) {',
      '  setWeapon(id, force = false, keepViewModel = false, swapTime = 0) {')
    patch('    if (!keepViewModel) this.gun.setWeapon(id, force);',
      '    if (!keepViewModel) this.gun.setWeapon(id,force,false,swapTime ? swapTime/2 : undefined);')
    patch('this.switchCd = swapping ? SWAP_LOCK : (force ? 0 : SWAP_LOCK);',
      'this.switchCd = swapping ? (swapTime || SWAP_LOCK) : (force ? 0 : SWAP_LOCK);')
    patch('      { speed: p.speed, onGround: p.onGround, crouch: p.crouch, crouchHeld: p.crouchHeld, deterministic: deterministicRecoil });',
      '      { scope:this.gun.ads, speed:p.speed, onGround:p.onGround, crouch:p.crouch, crouchHeld:p.crouchHeld, deterministic:deterministicRecoil });')
    patch('const spread = this.feel.spreadDeg(w, this.aiming, { speed: p.speed,',
      'const spread = this.feel.spreadDeg(w, this.aiming, { scope:this.gun.ads, speed:p.speed,')
    patch('    const dir = spreadDir(camDir, recoil.spread, new THREE.Vector3(), right, up);',
      '    const dir = w.pellets ? camDir : spreadDir(camDir, recoil.spread, new THREE.Vector3(), right, up);')
    patch('        ? spreadDir(camDir, recoil.spread + rndR(0, w.pelletSpread || 2.4), new THREE.Vector3(), right, up)',
      '        ? pelletRay(camDir,right,up,recoil.spread,i)')
    src="import {thumbnail} from 'epex-extra/armory.js';\n"+src
    patch('    const gunState = {\n      reloading: this.reloading,',`    const gunState = {
      rounds: this.mpKillcamPlay ? null : this.ammo[this.gun.current]?.mag,
      reloading: this.reloading,`)
    patch("if (!this.settings.gfx.shells || mapWeaponFromServer(msg.weapon) === 'cr7') return;",
      "if (!this.settings.gfx.shells || ['p9','cr7','tr9'].includes(mapWeaponFromServer(msg.weapon))) return;")
    patch('    if (this.settings.gfx.shells) {\n      const carry = new THREE.Vector3(this.player.vel.x,',
      "    if (id!=='p9' && id!=='cr7' && id!=='tr9' && this.settings.gfx.shells && !this.scopes?.hideModel(id)) {\n      const carry = new THREE.Vector3(this.player.vel.x,")
    src="import {renderRecoil} from 'epex-extra/recoil-view.js';\n"+src
    src="import {gunId,savedPair,renderWeaponData,updateStreakHud} from 'epex-extra/arsenal.mjs';\n"+src
    patch('SKIN_ORDER, SKIN, SKIN_WEAPON_IDS, ','')
    patch('cachedGeo, applySkinPalette','cachedGeo')
    cut('    d.skinMap = {};','    d.recScale = 0.4;',`    [d.slot1,d.slot2]=savedPair([d.slot1,d.slot2]);
    d.weapon=d.weapon==='kn'?'kn':gunId(d.weapon,d.slot1);
    delete d.skin;delete d.skinMap;
`)
    patch('    d.recScale = 0.4;', '    d.recScale = recoilScale;')
    cut("    const skinWrap = $('skin-row');",'    this._skinCat = this._skinCat','')
    cut("    bindRow(skinWrap, 'skin',","    bindRow(dotWrap, 'dot',",'')
    cut("    document.querySelectorAll('[data-skin]')","    document.querySelectorAll('[data-skinweapon]')",'')
    cut('  skinOf(id) {','  outfitOf() {','')
    cut('  applySkin() {','  applyReticle() {','')
    patch('        const skin = this.skinOf(id);\n        applySkinPalette(gun, skin);\n','')
    patch('id, grp, gun, skin, meshes, bounds','id, grp, gun, meshes, bounds')
    patch('      applySkinPalette(p.proxy, p.skin);\n','')
    patch('      for (const id of Object.keys(this.gun.guns)) this.gun.setSkin(this.skinOf(id), id);\n','')
    src=src.replace(/^ +this\.applySkin\(\);[^\n]*\n/gm,'')
      .replace(/^ +applySkinPalette\(p\.gun,[^\n]*\n/gm,'')
      .replaceAll('SKIN_WEAPON_IDS','WEAPON_ORDER')
      .replaceAll('地图、武器涂装','地图').replaceAll('地图与武器涂装','地图')
    patch("w.name.replace(w.code + ' ', '')}</span>",'w.role}</span>')
    patch("w.name.replace(w.code + ' ', '')} · ${w.kind}",'w.kind} · ${w.mode}')
    patch('              ${statLine(w)}','              ${thumbnail(id)}')
    patch('`${kw.code} ${kw.name}`','kw.name')
    patch('`${w.code} ${w.name}`','w.name')
    // Centre and fit the rotating model to the live panel, including phone
    // rotations. Wheel zoom still operates independently on the camera.
    patch('    p.camera.updateProjectionMatrix();\n  }\n\n  renderSkinPreview() {',`    p.camera.updateProjectionMatrix();
    this._frameWeapon(p);
  }

  _frameWeapon(p) {
    if(!p.gunSize)return;
    const {x,y,z}=p.gunSize, span=Math.hypot(x,z);
    const height=4.6*Math.tan(p.camera.fov*Math.PI/360);
    const margin=p.gunId==='kn'?.66:Math.min(.85,.52+Math.max(0,p.camera.aspect-1.45)*.38);
    const fit=Math.min(.825*p.camera.aspect*height/span,margin*height/(y+.16*span));
    p.holder.scale.setScalar(fit);
  }

  renderSkinPreview() {`)
    patch("    const canvas = $('skin-preview');\n    if (!p || !canvas) return;\n    const box = canvas.parentElement;",
      "    const canvas = $('skin-preview');\n    if (!p || !canvas) return;\n    const box = canvas;")
    cut('      const s = 0.66 / (Math.max(size.x, size.y, size.z) || 1);','      p.gun = gun;',`      gun.position.copy(center).multiplyScalar(-1);
      p.holder.add(gun);
      p.gunSize=size;
      p.holder.rotation.set(.125,Math.PI/2+.28,0);
      p.idleT=0;
`)
    patch('      p.gunId = id;','      p.gunId = id;\n      this._frameWeapon(p);')
    patch('    this._attachPreviewDrag(canvas, this._skinPrev);',`    this._attachPreviewDrag(canvas, this._skinPrev);
    if(typeof ResizeObserver!=='undefined') {
      const sync=new ResizeObserver(()=>{
        if(canvas.clientWidth && canvas.clientHeight)this._syncSkinPreviewSize();
      });
      sync.observe(canvas);
      this._skinPrev.resizeObserver=sync;
    }`)
    patch('        sp.renderer.render(sp.scene, sp.camera);',
      "        if(!sp.renderer.domElement.classList.contains('comparing'))sp.renderer.render(sp.scene,sp.camera);")
    patch('if (sp.idleT > 2) sp.holder.rotation.y += dt * 0.8;', 'if(sp.idleT>3)sp.holder.rotation.y+=dt*.38;')
    patch('renderer.toneMappingExposure = 1.15;\n    const scene = new THREE.Scene();\n    scene.add(new THREE.HemisphereLight(0xbcd2dc, 0x23282a, 2.4));',
      'renderer.toneMappingExposure = 1.28;\n    const scene = new THREE.Scene();\n    scene.add(new THREE.HemisphereLight(0xe3f4ff,0x788da2,2.75));')
    cut('      // 后坐力显示值 =','      const renderCats =','')
    cut('    const ids = WEAPON_ORDER;', '  _syncSkinPreviewSize() {',
      "    renderWeaponData(w,$('weapon-summary'),el);\n    renderRecoil(w,WEAPONS,$('catalog-preview'));\n  }\n\n")
    src=src.replaceAll('menu-skins','menu-weapon-data').replaceAll('skin-','catalog-')
      .replaceAll('skinweapon','catalogweapon').replaceAll('skincat','catalogcat')
      .replaceAll('SkinPreview','CatalogPreview').replaceAll('SkinStats','CatalogStats')
      .replaceAll('_skin','_catalog').replaceAll('skinCats','catalogCats').replaceAll('skinList','catalogList')
  }
  return src
}
