// Magnification is relative to the player's own hip projection. Keep old
// sights as a separate choice, so old saves retain their original zoom.
export const optics={
  native: {name:'原配', label:'原配镜',mark:'native'},
  classic:{name:'经典', label:'1× 经典',low:1,mark:'dot'},
  holo:   {name:'全息', label:'1× 全息',low:1,mark:'circle'},
  bruiser:{name:'格斗家', label:'2× 格斗家',low:2,mark:'post'},
  variable:{name:'可变',label:'1–2× 可变',low:1,high:2,mark:'arc'},
  ranger: {name:'游侠',label:'3× 游侠',low:3,mark:'ruler'},
  aog:    {name:'可变',label:'2–4× 可变',low:2,high:4,mark:'chevron'},
  six:    {name:'狙击',label:'6× 狙击',low:6,mark:'glass'},
  long:   {name:'可变',label:'4–8× 可变',low:4,high:8,mark:'long'}
}
const projectors=new Set(['vx9','tr9','kx4','rk9','sg12'])
export const projectorGun=id=>projectors.has(id)
const close=['native','classic','holo','bruiser','variable']
const medium=[...close,'ranger','aog']
const distant=[...medium,'six','long']
export function scopeList(gun){
  if(gun==='sr50'||gun==='cr7')return distant
  if(gun==='rk9'||gun==='kx4')return medium
  return close
}
export function fitScope(gun,value){
  return scopeList(gun).includes(value)?value:'native'
}
export const fitted=(guns,values)=>guns.map((gun,i)=>fitScope(gun,values?.[i]))
// Exact unity is important. Rounding the 1x angle through atan can make
// the angle smaller while the tangent stays identical, giving a 0/0 gain.
export const scopeAngle=(hip,power)=>power===1?hip:360/Math.PI*Math.atan(Math.tan(hip*Math.PI/360)/power)

export function zoomKey(keys={}){
  const used=new Set(Object.values(keys).flat())
  return ['KeyV','KeyT','KeyZ','KeyN','KeyJ','KeyY','BracketRight'].find(code=>!used.has(code))||'F8'
}
