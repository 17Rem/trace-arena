// Build entirely in memory. The supplied tree is an input, never an output.
import {build} from 'vite'
import {readFileSync, writeFileSync, readdirSync, mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join, resolve} from 'node:path'
import {upgradeModule, upgradePage} from './upgrade.mjs'
import {refineModule} from './refine.mjs'
import {tuneFrames} from './performance.mjs'
import {patchArena,protectionMs} from './arena.mjs'
import {patchMobile} from './mobile.mjs'
import {patchSights} from './reticle.mjs'
import {patchTargets} from './targets.mjs'
import {arsenal,gunIds} from './arsenal.mjs'
import {singles} from './deadeye.mjs'
import {duelFrames} from './deadeye-sound.mjs'
import {rotation} from './fields.mjs'
import {patchWeapons} from './weapon-build.mjs'
import {patchImpact} from './impact-build.mjs'
import {patchLens} from './lens-build.mjs'
import {patchDeadeye} from './deadeye-build.mjs'
import {patchSpectator} from './watch-build.mjs'

const modelIds=[...gunIds,...singles.map(id=>'duel-'+id)]
const here = fileURLToPath(new URL('./', import.meta.url))
const root = resolve(here, '../..')
const source = join(root, 'public/epex')
const bootstrap=process.argv.includes('--bootstrap-previews')
if(!existsSync(join(source,'range/game/main.js'))){
  console.error('缺少本地构建输入 public/epex。请使用你获准使用的原包，或运行 npm --prefix tools/epex test 单独检查扩展逻辑。')
  process.exit(1)
}
for(const file of ['steps.wav','duel.wav']){
  if(!existsSync(join(here,'foley',file)))throw Error('缺少 '+file+'，生成步骤见 tools/epex/foley/README.md')
}
if(!bootstrap){
  const images=[...rotation.map(id=>id+'.jpg'),...modelIds.map(id=>'guns/'+id+'.png')]
  const missing=images.filter(file=>!existsSync(join(here,'previews',file)))
  if(missing.length)throw Error('缺少预览图 '+missing.join('、')+'。先用 --bootstrap-previews 构建，再运行地图和武器预览脚本。')
}
const read = (path, enc='utf8') => readFileSync(join(source, path),enc)
const local = path => readFileSync(join(here,path),'utf8').replaceAll('\r\n','\n')
// A BOM inside an inline <style> is a selector character and breaks :root.
const text = file => read(file).replace(/^\uFEFF/, '').replaceAll('\r\n','\n')
const samples = {}
// Remove unused head MP3s before enumerating the embedded samples.
const sound = replace(text('range/game/sound.js'),
  "      head: ['head_1', 'head_2', 'head_3', 'head_4', 'head_5', 'head_6'],\n", '')
for (const file of readdirSync(join(source,'assets/audio/user')).sort()) {
  if (!/^[a-z0-9_]+\.mp3$/.test(file)) continue
  const key = file.slice(0,-4)
  if (sound.includes("'"+key+"'")) samples[key] = read('assets/audio/user/'+file,'base64')
}
if (Object.keys(samples).length !== 68) throw Error('Expected 68 referenced MP3 files')
function pcm(file,count){
  const wav=readFileSync(join(here,'foley',file))
  if(wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,16)!=='WAVEfmt '||
     wav.readUInt32LE(16)!==16||wav.readUInt16LE(20)!==1||wav.readUInt16LE(22)!==1||
     wav.readUInt32LE(24)!==24000||wav.readUInt16LE(34)!==16||
     wav.toString('ascii',36,40)!=='data'||wav.readUInt32LE(40)!==count*2||wav.length!==44+count*2)
    throw Error('Expected '+count+' frames of mono PCM16 at 24 kHz in '+file)
  return JSON.stringify(wav.subarray(44).toString('base64'))
}

// Fail loudly on upstream changes instead of silently shipping a partially patched game.
function replace(src, from, to) {
  const index = src.indexOf(from)
  if (index<0 || src.indexOf(from,index+from.length)>=0) throw Error('Missing or ambiguous patch: '+from)
  return src.slice(0,index)+to+src.slice(index+from.length)
}
function splice(src, start, stop, insert='') {
  const first = src.indexOf(start)
  const next = src.indexOf(stop,first+start.length)
  if (first<0 || next<0 || src.indexOf(start,first+start.length)>=0) throw Error('Cannot locate section: '+start)
  return src.slice(0,first)+insert+src.slice(next)
}

function patchMain(src) {
  const patch = (from, to) => { src = replace(src,from,to) }
  const section = (from, end, insert) => { src = splice(src,from,end,insert) }
  patch("import { ToySettings } from './toy-settings.js?v=20261219fpssteps';",
    "import { bindOffline, checkMatch, finishMatch, resetRound } from 'epex-local';")
  section('async function boot() {','boot();',
    'function boot() {\n  const game = new RangeGame();\n  window.__rangeGame = game;\n  bindOffline(game,WEAPONS,ABILITIES);\n}\n')
  patch('this.testMode = /[?&]test=1/.test(location.search);',
    "this.testMode = window.__EPEX_NOLOCK__ || /[?&]test=1/.test(location.search);")
  src="import {bindCombatMouse} from 'epex-extra/combat-mouse.js';\n"+src
  section('    const onMouseUp = (e) => { this.mouseBtn.delete(e.button);',
    '    const blockKeysCommon = () =>',
    '    this.combatMouse=bindCombatMouse(this,onMouseDown);\n\n')
  patch('      this.pointerLocked = document.pointerLockElement === canvas;',
    '      this.pointerLocked = document.pointerLockElement === canvas;\n      this.combatMouse.lockChanged();')
  patch('      if (this.touch || this.pointerLocked) this._enterImmersionOnPlay?.();\n      else this.lockPointer();',
    '      if (this.touch) this._enterImmersionOnPlay?.();\n'+
    '      else if (!this.pointerLocked && !this._tabUnlock && !this.uiOpen()) this.lockPointer();')
  // A chord must never repeat a swap, reload or other action from a held key.
  for(const key of ['swap','reload','weapon1','weapon2','knife','inspect','pickup']){
    patch('this.keyHit(...K.'+key+')','K.'+key+'?.includes(b)')
  }
  for(const fn of ['openInGameMenu','pause']){
    const start='  '+fn+'() {\n'
    patch(start,start+'    this.combatMouse.reset();\n')
  }
  // Guard the entry points themselves, including canvas click and delayed retry.
  // Test input is confined to the page even when a simulated shot ends in a click.
  for (const method of [
    '  lockPointer(retry = 0) {', '    this._lockAllKeys = async () => {',
    '    const enterFullscreen = async () => {',
    "    $('btn-keylock')?.addEventListener('click', async () => {"
  ]) patch(method, method + '\n      if (window.__EPEX_NOLOCK__) return;')
  patch('this.initNews();','')
  // The standalone build has no publishing account, unlock verification or
  // platform links. Items that need verification stay hidden.
  patch("import { ToySkinRewards } from './toy-skin-rewards.js?v=20261219author';",'')
  section("    this.toyRewards = new ToySkinRewards(","    this.settings = this.loadSettings();",
    "    this.toyRewards={enabled:false,owned:false,bind(){},restore(){},showInstructions(){}};\n")
  section('  initNews() {','  openNews() {')
  section('  /** 作者横条：','  buildMenu() {')
  src=src.replaceAll('this.layoutAuthorCard();','')
  patch(" && !t.closest('.author-card')",'')
  section("    const mnick = $('menu-nick');",'    // 阵亡界面「切换武器组合」')
  section("    $('author-home')?.addEventListener", '    /* 更新公告：右下角')
  section('  mpBindScoreActions() {','  mpOpenPlayerAction(id, name, kick) {','  mpBindScoreActions() {}\n\n')
  patch('    this.mpLocalSim = false;\n    this.mpActive = false;',
    '    resetRound(this);\n    this.mpLocalSim = false;\n    this.mpActive = false;')
  patch('  startLocalSimMatch(m) {','  startLocalSimMatch(m) {\n    resetRound(this);')
  patch('  mpExitMatch() {','  mpExitMatch() {\n    resetRound(this);\n    this.clearBots();')
  patch('  quitToMenu() {','  quitToMenu() {\n    resetRound(this);')
  patch('      this.stopQueueTimer();\n      this.setMap(map);',
    '      this.stopQueueTimer();\n      this.mpPrevMap = this.mapId;\n      this.setMap(map);')

  // Finish after all actors have had their damage recorded for this update.
  // The original delay can end a *subsequent* round when a player rapidly retries.
  section('    if (!this.settings.endless && this.kills >= this.goal) {','\n  }\n\n  /** 本地 PVP 局：人机击杀')
  patch("if (this.mpMode === 'tdm' && shooter?.mpLocalBot) shooter.kills",
    "if (this.mpLocalSim && shooter?.mpLocalBot) shooter.kills")
  patch("return rows.map((r, i) => rowHtml(r, i)).join('');",
    "return rows.map(r => rowHtml(r, rows.findIndex(other => other.kills === r.kills))).join('');")
  patch('  updatePlaying(dt, now) {',
    '  updatePlaying(dt, now) {\n    this.simulatePlaying(dt, now);\n    checkMatch(this);\n  }\n\n  simulatePlaying(dt, now) {')
  patch('if (!this.mpInMatch && !this.settings.endless && (this.roundTime',
    'if (!this.mpLocalSim && !this.mpInMatch && !this.settings.endless && (this.roundTime')
  section('    // 单人本地局结束：上报战绩后直接返回',"    this.state = 'over';",
    '    if (this.mpLocalSim) return finishMatch(this);\n    this.combatMouse.leave();\n')
  patch("    this.mpShowNextRound(msg);\n    $('mp-scoreboard')",
    "    if (!this.mpLocalSim) this.mpShowNextRound(msg);\n    $('mp-scoreboard')")
  patch("this.askConfirm('离开房间', '确定要离开当前房间 / 对局吗？'",
    "this.askConfirm('离开对局', '本局战绩不会保存，确定回到主菜单吗？'")
  patch("if (this.state === 'menu' && e.code === 'Enter' && !this.mpActive) { this.dispatchStart(); return; }", '')
  return src.replaceAll('containmentRange.', 'epex.offline.')
}

const main = patchMain(text('range/game/main.js'))
const embeddedAudio = splice(sound,'      const res = await fetch(', '      const buf = await this.ctx.decodeAudioData(arr);',
  '      const arr = Uint8Array.from(atob(__EPEX_AUDIO__[name]), c => c.charCodeAt(0)).buffer;\n')
const mp = replace(text('range/game/mp.js'),'this.selfId = null;', "this.selfId = 'local-player';")
const weaponsDir=join(here,'previews/guns')
const gunPictures=Object.fromEntries(modelIds.map(id=>[
  id,bootstrap?'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E':
    'data:image/png;base64,'+readFileSync(join(weaponsDir,id+'.png'),'base64')
]))
const result = await build({
  root, configFile:false, publicDir:false,
  resolve:{alias:{three:join(source,'vendor/three.module.js'),'epex-local':join(here,'offline.js'),'epex-extra':here}},
  define:{__EPEX_AUDIO__:JSON.stringify(samples),__GUN_PICTURES__:JSON.stringify(gunPictures),
    __TRACE_STEP_PCM__:pcm('steps.wav',11520),__TRACE_DUEL_PCM__:pcm('duel.wav',duelFrames)},
  plugins:[{
    name:'epex-local', enforce:'pre',
    transform(code,id) {
      const path = id.replaceAll('\\','/').split('?')[0]
      if (!path.includes('/public/epex/') || !path.endsWith('.js')) return
      if (path.endsWith('/range/game/main.js')) code = main
      if (path.endsWith('/range/game/mp.js')) code = mp
      if (path.endsWith('/range/game/sound.js')) code = embeddedAudio
      code = upgradeModule(path.split('/public/epex/').pop(),code.replaceAll('\r\n','\n'),replace,splice)
      code = refineModule(path.split('/public/epex/').pop(),code,replace,splice)
      code = tuneFrames(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchArena(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchMobile(path.split('/public/epex/').pop(),code,replace)
      code = patchSights(path.split('/public/epex/').pop(),code,replace)
      code = patchTargets(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchWeapons(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchImpact(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchLens(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchSpectator(path.split('/public/epex/').pop(),code,replace,splice)
      code = patchDeadeye(path.split('/public/epex/').pop(),code,replace)
      if(process.argv.includes('--inspect-game') && path.includes('/range/game/')){
        const dump=join(root,'output/epex-v11/sources')
        mkdirSync(dump,{recursive:true})
        writeFileSync(join(dump,path.split('/').pop()),code)
      }
      // Version strings identify cache entries on the web. In this build each
      // physical module (notably gun.js and config.js) must be instantiated once.
      return code.replace(/(\.js)\?v=[a-zA-Z0-9_-]+(?=['"])/g,'$1')
    }
  }],
  build:{
    write:false, target:'es2022', minify:true, reportCompressedSize:false,
    lib:{entry:join(source,'range/game/main.js'), formats:['iife'], name:'OfflineEpex'}
  }
})
const output = [result].flat().flatMap(o => o.output)
if (output.length!==1 || output[0].type!=='chunk') throw Error('Expected one script')
const js = output[0].code.replace(/<\/script/gi,'<\\/script')

const gameCss = text('range/range.css')
  .replaceAll('skin-','catalog-')
  .replace(/\.dmg-(?:num|float)\.head::after\s*\{[^}]+\}/g,'')
  .replace(/\/\*[^*]*作者[^*]*\*\//g,'')
  .replace(/^[ \t]*(?:html[^\n{}]* )?\.author-[^{]+\{[^{}]*\}/gm,'')
const css = [gameCss,local('offline.css'),local('trace.css'),local('tune.css'),local('arena.css'),local('phone.css'),local('sights.css'),local('target.css'),local('watch.css'),local('scope.css'),local('deadeye.css')].join('\n')
const license = readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8')
let html = text('range/index.html')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/<!--[\s\S]*?-->/g,'')
  .replace(/<dialog id="toy-online-unlock"[\s\S]*?<\/dialog>/,'')
  .replaceAll('<div class="toy-reward hidden" data-toy-reward></div>','')
  .replace(/<link rel="stylesheet"[^>]+>/,'')
  .replace(/<meta charset="utf-8" \/>/, '<meta charset="utf-8" />\n  <meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; img-src data: blob:; media-src data: blob:; object-src \'none\'; base-uri \'none\'">')
  .replace(/<title>.*?<\/title>/, '<title>循迹 TRACE · 单人竞技</title>')
  .replace('VX-9 蜂雀',arsenal.vx9.name)
  .replace('单人游戏 <small>SOLO MATCH','单人竞技 <small>SOLO MATCH')
  .replace('id="sg-bots" class="cr-range" type="range" min="0" max="7"', 'id="sg-bots" class="cr-range" type="range" min="0" max="10"')
  .replace('id="sg-start" type="button">开始游戏<small>PLAY</small>', 'id="sg-start" type="button">选择配装<small>LOADOUT</small>')
  .replace('<button class="chip" data-ability="dome">','<button class="chip" data-ability="stim">加速针</button><button class="chip" data-ability="dome">')
  .replace('战术技能（按住）','战术技能')
  .replace('本局枪械和技能随机配组，点击选择（死亡后按 B 可重新选择）','选择本局配装，阵亡后按 B 可重新选择')
  .replace('感谢游玩 · EPEX — FPS ARENA','感谢游玩 · 循迹 TRACE')
  .replace('更新公告<small>NEWS</small>','本机战绩<small>STATS</small>')
  .replace(/<p class="cr-hint">单人本地对战.*?<\/p>/, '<p class="cr-hint">不限时，先达目标击杀数获胜。</p>')
  .replace('昵称（战斗中显示）','本机昵称')
  .replaceAll('离开房间','离开对局')
  .replace('继续训练</button>','继续游戏</button>')
  .replace('<h2>训练暂停</h2>', '<h2>对局菜单</h2>')
  .replace('>PAUSED</span>', '>GAME MENU</span>')
  .replace('鼠标已释放，随时可以继续。','查看跟枪复盘时，对局暂停。')
  .replace('<button class="ghost hidden" id="btn-pause-range">', '<button class="ghost hidden" type="button" id="pause-review">跟枪复盘</button><button class="ghost hidden" id="btn-pause-range">')
  .replace(' id="mp-end-map-img" src=""',' id="mp-end-map-img"')
  .replace('id="mp-end" class="overlay hidden"','id="mp-end" class="overlay hidden" role="dialog" aria-labelledby="mp-end-title"')
  .replace('id="mp-end-return">下一局即将开始</p>', 'id="mp-end-return"></p><div class="local-actions"><button id="local-home" type="button" class="ghost">返回主菜单</button><button id="local-review" type="button" class="ghost">跟枪复盘</button><button id="local-replay" type="button" class="primary">再来一局</button></div>')
  .replace('</head>', () => '<style id="trace-style">'+css+'</style>\n</head>')
html = splice(html,'<div class="death-card">','</div>',[
  '<div class="death-card">',
  '<span class="ov-kicker"></span>',
  '<span class="respawn-time"><b id="death-timer">3.0</b> 秒后复活</span>',
  '<span class="death-b-hint skip-hint"><kbd>空格</kbd> 立即复活</span>',
  '<span class="death-b-hint"><kbd>B</kbd> 配装</span>',
  '<button class="death-loadout" id="death-skip" type="button">立即复活</button>',
  '<button class="death-loadout" id="death-loadout" type="button">换配装</button>'
].join(''))
html = splice(html,'<div class="menu-shell">','<div class="menu-pop hidden" id="news-pop">',local('lobby.html'))
const matchModes='<button class="chip on" data-v="ffa" type="button">个人竞技</button>\n            <button class="chip" data-v="tdm" type="button">团队竞技</button>'
html = replace(html,matchModes,matchModes+'\n            <button class="chip" data-v="duel" type="button">枪法死斗</button>')
html = replace(html,'<div id="settings" class="drawer hidden"',local('armory.html')+local('session.html')+'\n  <div id="settings" class="drawer hidden"')
html = splice(html, '<h3>更新公告', '<div class="menu-pop hidden" id="rooms-pop">',
  local('profile.html')+'\n')
html = replace(html,'        <label class="tgl"><input type="checkbox" id="o-ambient"',
  local('impact.html')+'\n        <label class="tgl"><input type="checkbox" id="o-ambient"')
html = upgradePage(html,replace,splice,bootstrap)
html = replace(html,'ARENA-X 决斗广场','LOOP 06 霓虹环线')
html = replace(html,'<span id="spawn-shield-t">1.2</span>', `<span id="spawn-shield-t">${(protectionMs/1000).toFixed(1)}</span><button type="button" id="spawn-edit"><kbd>B</kbd> 换配装</button>`)
html = splice(html,'<div class="menu-pop hidden" id="operator-pop">','<div class="menu-pop hidden" id="skin-pop">',local('target.html'))
html = replace(html,'<h3>武器皮肤 <small>WEAPON SKIN</small></h3>','<h3>武器数据 <small>WEAPON DATA</small></h3>')
html = splice(html,'<div class="mp-row skin-skrow">','<div class="skin-stats"',
  '<div id="weapon-summary" aria-live="polite"></div>\n            ')
html = splice(html,'<p class="menu-note">每把武器独立涂装','</p>',
  '<p class="menu-note">DPS 按连续命中计算，不含换弹。调整目标距离可查看伤害变化，拖动枪模可旋转查看。')
html = html.replaceAll('skin-','catalog-')
html = replace(html,'死亡布娃娃','靶标退场动画')
html = replace(html,'简化其他角色与远处动作','简化靶标细节与阴影')
html = splice(html,'<i class="c-dot"></i>','<svg class="c-reload"')
html = replace(html,'<button class="ghost tab" data-tabbtn="gfx">',
  '<button type="button" class="ghost tab" data-tabbtn="reticle">准星</button><button class="ghost tab" data-tabbtn="gfx">')
const guard = [
  'window.EPEX_TOY_HOST=false;',
  'window.__EPEX_NOLOCK__=navigator.webdriver===true || /[?&](?:test|nolock)=1(?:&|$)/.test(location.search);',
  'window.__EPEX_ERRS__=[];',
  'window.addEventListener("error",e=>window.__EPEX_ERRS__.push(e.message));',
  'window.addEventListener("unhandledrejection",e=>window.__EPEX_ERRS__.push(String(e.reason)));'
].join('\n')
const external = html.match(/<(?:link|img|script)\b[^>]*\b(?:src|href)="(?!data:)[^"]*/i)
if (external) throw Error('Unexpected external resource: '+external[0].slice(0,180))
html = html.replace('</body>', () => '<script>\n'+guard+'\n'+js+'\n</script>\n<!--\nTRACE · Local edition from user-provided files.\n'+license+'\n-->\n</body>')
if (/交流群|author-(avatar|home|group|card)|bilibili\.com|B\s*站\s*(?:UID|主页)|FPS ARENA/.test(html)) throw Error('Public profile embedded')
if (html.includes('</script>') && html.match(/<\/script>/gi).length!==1) throw Error('Unexpected script count')
const dest = join(root,'EPEX单机版.html')
writeFileSync(dest,html)
console.log(dest, (Buffer.byteLength(html)/1024/1024).toFixed(2)+' MiB', Object.keys(samples).length+' MP3 + 2 PCM banks')
