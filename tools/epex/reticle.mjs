// Sizes are CSS pixels, independent of the renderer's adaptive resolution.
// The old gun-mounted sight stays the default for existing and new players.
export const shapes={
  crossdot:'十字点',cross:'十字',dot:'圆点',ring:'圆环',ringdot:'环点',tee:'T 形'
}
export const palette=[
  ['#f4fbfb','白'],['#70ff57','绿'],['#24ffff','青'],['#ffe43a','黄'],
  ['#ff8a20','橙'],['#ff3b26','红'],['#ff55c8','粉'],['#b490ff','紫']
]
export function defaults(tint='#ff3b26'){
  const hip={shape:'crossdot',size:22,weight:2,gap:4,point:4,color:'#f4fbfb',
    center:tint,opacity:100,outline:true,dynamic:true}
  return {hip,mode:'native',ads:{...hip,shape:'dot',color:tint,dynamic:false}}
}
export function traits(s){
  const arms=['cross','crossdot','tee'].includes(s.shape)
  const ring=s.shape==='ring'||s.shape==='ringdot'
  const center=s.shape==='crossdot'||s.shape==='ringdot'
  return {arms,ring,center,dot:s.shape==='dot'}
}
export function limits(s){
  return {size:[6,60],weight:[1,Math.min(6,Math.floor(s.size/2)-1)],
    gap:[0,Math.min(20,Math.floor(s.size/2)-1)],point:[1,18],opacity:[15,100]}
}
export const safeColor=(value,fallback)=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value.toLowerCase():fallback
export function sanitize(s,fallback){
  const result={...fallback}
  if(!s||typeof s!=='object')return result
  if(typeof s.shape==='string' && Object.hasOwn(shapes,s.shape))result.shape=s.shape
  for(const key of ['color','center'])result[key]=safeColor(s[key],fallback[key])
  for(const key of ['outline','dynamic'])if(typeof s[key]==='boolean')result[key]=s[key]
  for(const key of ['size','weight','gap','point','opacity']){
    const [min,max]=limits(result)[key]
    result[key]=Math.min(max,Math.max(min,Math.round(Number.isFinite(s[key])?s[key]:fallback[key])))
  }
  return result
}
export function loadSights(data,tint){
  const base=defaults(tint)
  return {hip:sanitize(data?.hip,base.hip),ads:sanitize(data?.ads,base.ads),
    mode:['native','match','own'].includes(data?.mode)?data.mode:base.mode}
}
export function sightFor(prefs,ads){
  if(!ads || prefs.mode==='match')return prefs.hip
  return prefs.mode==='own'?prefs.ads:null
}

// Patch only the local build. In custom ADS mode both the direct gun pass
// and the depth-of-field pass must omit the original sprite/scope reticle.
export function patchSights(path,source,replace){
  const patch=(a,b)=>{source=replace(source,a,b)}
  if(path==='range/game/hud.js'){
    // Only the hit X pulses. Never mutate the player's mark, even mid-burst.
    patch("    this.el.crosshair.classList.add('hit');\n"+
      "    clearTimeout(this._hitTimer);\n"+
      "    this._hitTimer = setTimeout(() => this.el.crosshair.classList.remove('hit'), 110);\n",'')
    return source
  }
  if(path!=='range/game/main.js')return source
  // Preserve legacy preset IDs, but accept arbitrary RGB colors from the
  // same saved setting. A black tint is a valid value (numeric zero).
  source="import {safeColor} from 'epex-extra/reticle.mjs';\n"+source
  patch('    const dot = DOT_COLORS.find((c) => c.id === this.settings.dotColor) || DOT_COLORS[0];',
    '    const custom=safeColor(this.settings.dotColor,null);\n'+
    '    const dot=custom ? {hex:parseInt(custom.slice(1),16)} : DOT_COLORS.find(c=>c.id===this.settings.dotColor)||DOT_COLORS[0];')
  patch("const valid = ['game', 'gfx', 'audio', 'keys', 'pad', 'touch', 'range'];",
    "const valid = ['game', 'reticle', 'gfx', 'audio', 'keys', 'pad', 'touch', 'range'];")
  patch("game: ['dotColor', 'sprintMode']", "game: ['sprintMode','aimMode'], reticle: ['dotColor']")
  patch("['dotColor', 'sprintMode', 'mode', 'armor', 'botArmor']", "['dotColor','sprintMode','aimMode','mode','armor','botArmor']")
  patch('    for (const key of chipKeys) this.settings[key] = defs[key];',
    "    for (const key of chipKeys) this.settings[key] = defs[key];\n    if(!tab || tab==='reticle')this.sights?.reset();")
  patch('    this.gun.update(dt, gunState);','    this.gun.update(dt, gunState);\n    this.scopes?.update(dt);')
  patch('    if (this.camera.fov >= hipFov || scopedFov >= hipFov) return 1;',
    '    if(scopedFov>=hipFov-1e-7 && this.scopes?.alternate(this.settings.weapon))return lerp(1,adsSensitivity,this.gun.ads);\n'+
    '    if (this.camera.fov >= hipFov || scopedFov >= hipFov-1e-7) return 1;')
  patch('(blur || scopeHolder?.userData?.isScope)','(blur || (!fittedScope && scopeHolder?.userData?.isScope))')
  patch('      const blur = this.settings.gfx.adsBlur;',
    '      if(this.scopes?.hideModel(this.gun.current))return;\n'+
    '      const fittedScope = this.scopes?.alternate(this.gun.current);\n'+
    '      const blur = !fittedScope && this.settings.gfx.adsBlur && !(this.softwareRenderer && this._adaptiveResolutionEnabled);\n'+
    '      const customMark = (fittedScope || this.sights?.customAds) && scopeHolder?.userData?.dot;\n'+
    '      const restoreMark = customMark?.visible;\n'+
    '      if(restoreMark)customMark.visible=false;\n      try {')
  patch('        this.gun.render(this.renderer);\n      }',
    '        this.gun.render(this.renderer);\n      }\n      } finally { if(restoreMark)customMark.visible=true; }')
  return source
}
