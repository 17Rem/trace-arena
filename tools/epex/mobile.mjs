// Only change the in-memory builds. Built-in DOM events, native range controls
// and element hit testing still receive physical browser coordinates.
export function patchMobile(path,source,replace){
  if(!['range/game/main.js','range/game/touch.js','range/game/hud.js'].includes(path))return source
  const patch=(a,b)=>{source=replace(source,a,b)}
  if(path==='range/game/main.js'){
    patch('  const game = new RangeGame();','  bindScreen(isTouchDevice());\n  const game = new RangeGame();')
    patch('const landscape = angle >= 45 && angle <= 135;', 'const landscape = view.turned || (angle >= 45 && angle <= 135);')
    // Preserve a short tap even when both events arrive between frames.
    patch('        this._touchAbilityHeld = !!pressed;',
      '        if(pressed && !this._touchAbilityHeld && this.abilityId()==="stim")this._stimTap=true;\n        this._touchAbilityHeld = !!pressed;')
    patch('      this._touchTogglePending = false;\n      this.firing = false;',
      '      this._touchTogglePending = false;\n      this._stimTap=false;\n      this._touchAbilityHeld=false;\n      this.firing = false;')
    source=source.replaceAll('e.clientX','gameX(e)').replaceAll('p.clientX','gameX(p)').replaceAll('p.clientY','gameY(p)')
  }
  if(path==='range/game/touch.js'){
    patch('stick.getBoundingClientRect()','gameRect(stick.getBoundingClientRect())')
    source=source.replaceAll('t.clientX','gameX(t)').replaceAll('t.clientY','gameY(t)')
  }
  if(path==='range/game/hud.js'){
    source=source.replace(/\b(numElX?)\.getBoundingClientRect\(\)/g,'gameRect($1.getBoundingClientRect())')
  }
  return "import {bindScreen,view,gameX,gameY,gameRect} from 'epex-extra/screen.js';\n"+
    source.replaceAll('window.innerWidth','view.width').replaceAll('window.innerHeight','view.height')
}
