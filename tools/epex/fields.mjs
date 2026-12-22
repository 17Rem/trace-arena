// Metres, +z south. Each pair rotates 180° to give both teams the same
// opening routes. FFA draws from the entire perimeter including the flanks.
const from = ([x,z,w,d,h,kind='block',tone=0]) => ({x,z,w,d,h,kind,tone})
function layout(id,name,code,desc,x,z,spawns,paired,core=[],ramps=[]) {
  const props = core.map(from)
  for (const tuple of paired) {
    const item = from(tuple)
    props.push(item,{...item,x:-item.x,z:-item.z})
  }
  const ends = spawns.concat(spawns.map(([a,b])=>[-a,-b]))
  const slopes = ramps.map(([x,z,w,d,h,high])=>({x,z,w,d,h,high}))
  return {id,name,code,desc,indoor:false, bounds:{minX:-x,maxX:x,minZ:-z,maxZ:z},
    playerSpawn:ends.at(-1),spawns:ends,props,ramps:slopes}
}
export const fields = {
  // Two staggered platforms flank a sunken track. Each platform has a
  // front and rear entrance, with a continuous outer concourse at grade.
  arena:layout('arena','霓虹环线','LOOP 06','近中距 · 错层站台',32,28,
    [[-27,-24],[-15,-25],[0,-25],[14,-25],[27,-24],[29,-9],[-29,-10],[-29,1]],
    [
      [-20,-20,10,3.6,3.25,'car',1],[7.6,-19.5,12.4,3.6,3.25,'car',0],
      [21,-17,4.6,7.5,4.9,'signal',2],[-6.2,-19,3.1,3.2,1.26,'seat',2],
      [-23.5,-12,5.8,2.5,1.24,'seat',1],[-18,-6,3.5,8,4.65,'signal',0],
      [16.6,-10,3,3,1.17,'seat',1],[24.4,-5.2,5.3,4.4,3.9,'signal',1],
      [-11.25,-3.75,6.25,7.5,2.55,'deck'],[5,-10.2,4.7,3.2,3.4,'signal',2],
      [-3.5,-3.8,2.1,4.9,2.9,'signal',2],[-19.6,1.4,7,2.2,1.26,'seat',0]
    ],[[0,0,2.3,3.6,.97,'seat',1]],
    [[-11.25,-11.875,6.25,8.75,2.55,'south'],[-11.25,4.375,6.25,8.75,2.55,'north'],
     [11.25,11.875,6.25,8.75,2.55,'north'],[11.25,-4.375,6.25,8.75,2.55,'south']]),
  // North and south approach the belvedere up broad stairs. A second,
  // narrower pair of climbs lets a flanker cross from the harbour to town.
  forts:layout('forts','白帆海崖','VELA 03','中远距 · 海崖高街',27,38,
    [[-23,-34],[-12,-34],[0,-35],[11,-34],[23,-34],[-24,-20],[24,-17],[-24,-5]],
    [
      [-14,-29.5,10.4,4.5,4.8,'villa',0],[7.7,-29.2,8.5,4.6,3.45,'villa',1],
      [20.9,-27.9,4.4,6.7,1.18,'quaywall'],[-2,-24.3,5.4,2.1,1.15,'quaywall'],
      [-20.3,-19.7,3.4,8.7,5.65,'villa',2],[14.3,-21.7,4.8,5.1,6.5,'villa',0],
      [-10.8,-17,5.5,5.7,3.7,'villa',1],[6,-17.9,3.3,2.5,1.22,'quaywall'],
      [20,-11.25,5,7.5,2.2,'deck'],[11,-8,3.8,7.8,4.13,'villa',2],
      [-15,-6,6.2,2.1,1.19,'quaywall'],[-9.8,-.6,3.3,4.6,4.85,'villa',0],
      [-15.25,1.9,2.8,3.7,1.2,'quaywall']
    ],[[0,0,12.5,10,2.95,'deck',1]],
    [[0,-10,7.5,10,2.95,'south'],[0,10,7.5,10,2.95,'north'],
     [20,-18.75,5,7.5,2.2,'south'],[20,-3.75,5,7.5,2.2,'north'],
     [-20,18.75,5,7.5,2.2,'north'],[-20,3.75,5,7.5,2.2,'south']]),
  quay:layout('quay','潮汐货港','PIER 07','近战 · 货柜绕后',26,23,
    [[-21,-19],[-10,-20],[0,-20],[14,-19],[23,-10],[-23.5,-5]],
    [
      [-15,-15.5,9,3,3.05,'cargo',1],[5.5,-15.3,8,3.2,3.2,'cargo',2],
      [-3.5,-13,2.6,2.6,1.22,'case'],[17.5,-12.5,3.4,7.8,5.4,'cargo',1],
      [-20,-8,3,6,2.7,'cargo',3],[-10,-7,3.2,7.4,3.0,'cargo',2],
      [3.4,-7.6,9.4,2.7,2.65,'cargo',3],[12.5,-6,2,2,1.24,'case'],
      [-16,-.5,6,2.6,1.4,'case'],[-6.3,-.1,2,2,1.12,'case'],
      [22.3,-2.5,2.7,5,2.65,'cargo',2]
    ], [[0,0,4.5,5.5,4.2,'cargo',1]]),
  court:layout('court','赤砂遗庭','SOL 12','中距 · 环形庭院',33,32,
    [[-28,-26],[-16,-28],[-3,-28],[14,-27],[27,-25],[29,-9],[-29,-8]],
    [
      [-20,-22,11,2.6,4.8,'mural',1],[4,-23,10,2.6,3.3,'mural',2],
      [22,-19,4.2,8,5.4,'pillar'],[-8,-19,3,3,1.25,'altar'],
      [11.5,-14,3.8,4.5,5.7,'pillar',1],[-16,-13,4,5.5,6.2,'pillar',1],
      [-24,-8,3.7,11,3.3,'mural',2],[-6,-9,7.6,2.4,1.3,'altar'],
      [5.5,-7.5,2.9,2.9,3.65,'pillar'],[18,-6,4,2.2,1.32,'altar'],
      [-10.5,0,3,5.8,3.55,'mural',1],[-29,0,2.4,3.2,1.15,'altar']
    ],[[0,0,5,5,1.1,'altar',2]]),
  polar:layout('polar','极昼观测站','AXIS 09','远距 · 交错狙击线',29,44,
    [[-22,-40],[-9,-40],[5,-40],[21,-40],[-26,-22],[25,-18]],
    [
      [-14,-34,10,3,3.8,'lab',1],[13,-35,7,2.6,1.23,'case'],
      [1.5,-30,4,5,3.5,'lab',2],[20,-26,6.2,9,5.4,'lab',1],
      [-19,-21,5,10,4,'lab',2],[-9,-23,3.6,2.7,1.24,'case'],
      [9,-16.5,5.2,2.5,1.3,'case'],[-4,-12.5,7.4,4.8,3.8,'lab',1],
      [17,-8.5,3,5,3.65,'lab',2],[-23.5,-5.5,4.2,2.8,1.2,'case'],
      [6.4,-3.1,3.3,5,4.5,'relay'],[-14,-2.3,4,3.4,1.38,'case']
    ],[[0,0,3,3,1.14,'case']]),
  ridge:layout('ridge','云脊电站','AERO 04','立体 · 双坡制高点',34,30,
    [[-28,-25],[-13,-26],[0,-27],[13,-26],[28,-26],[31,-11]],
    [
      [-22,-20,7.6,3.5,3.7,'hub',1],[-4.4,-21,6.2,2.7,1.31,'case'],
      [9,-19,5.6,4.5,4.4,'hub',2],[24,-19,3.8,4.3,1.3,'case'],
      [-11,-13.3,4.3,5.2,3.25,'hub',2],[1.1,-11.8,3.6,3,1.17,'case'],
      [27,-8,4,7.6,4.95,'hub',1],[-6,-4.4,2.5,6.5,3.75,'relay'],
      [11.2,-4,2.6,2.8,1.31,'case'],[-20,0,6,10,3.2,'deck']
    ],[[0,0,4.3,4.3,1.27,'case']],
    [[-20,10.5,6,11,3.2,'north'],[-20,-10.5,6,11,3.2,'south'],
     [20,10.5,6,11,3.2,'north'],[20,-10.5,6,11,3.2,'south']])
}
export const fieldMeta = Object.fromEntries(Object.values(fields).map(({id,name,code,desc})=>[id,{id,name,code,desc}]))
export const matchMaps = fieldMeta
export const rotation = Object.keys(matchMaps)

export function rampHeight(r,x,z) {
  if (Math.abs(x-r.x)>r.w/2 || Math.abs(z-r.z)>r.d/2) return 0
  return r.h*(0.5+(z-r.z)*(r.high==='north'?-1:1)/r.d)
}
// Sloped walking surface + thin filled slices for side collision, bullets
// and grappling rays. No invisible wall at the lower end of a ramp.
export function rampBlocks(r) {
  const count = Math.ceil(r.h/.19)
  const d = r.d/count
  return Array.from({length:count},(_,i)=>({
    x:r.x,z:r.z+(r.high==='north'?-1:1)*((i+.5)*d-r.d/2),
    w:r.w,d,h:r.h*(i+.35)/count,kind:'slope'
  }))
}
