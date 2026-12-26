import * as THREE from 'three'
import {groupSurfaces} from './weapon-surfaces.js'
import {revolverSpec} from './arsenal.mjs'

// X is lateral. The muzzle faces -Z, and the camera sees the near end (+Z)
// and the port side. These local drawing units are scaled once into gun space.
const u=.001, halfPi=Math.PI/2
import {palettes,duelPalettes} from './weapon-profiles.js'

function paint(id,M,duel) {
  const [shell,guard,trim,pilot]=(duel?duelPalettes:palettes)[id]
  function set(m,color,roughness,metalness) {
    m.color.setHex(color)
    m.roughness=roughness
    m.metalness=metalness
    m.bumpScale*=.38
    return m
  }
  const plate=M.body.clone(),trimMat=M.metal.clone()
  set(M.body,shell,.49,.32)
  set(M.dark,0x242d39,.61,.2)
  set(M.metal,0x84929e,.43,.5)
  set(M.gripMat,0x161c25,.87,.04)
  set(plate,guard,.42,.21)
  set(trimMat,trim,.37,.4)
  set(M.accMat,pilot,.38,.21)
  M.accMat.emissive.setHex(pilot)
  M.accMat.emissiveIntensity=.67
  M.opticMat.color.setHex(0x202735)
  M.opticBandMat.color.setHex(shell)
  return {body:M.body,black:M.gripMat,steel:M.metal,dark:M.dark,
      shell:plate,trim:trimMat,light:M.accMat}
}

function studio(id,g,M,api,duel) {
  const colors=paint(id,M,duel)
  function parts(parent) {
    function place(mesh,x,y,z) {
      mesh.position.set(x*u,y*u,z*u)
      parent.add(mesh)
      return mesh
    }
    function block(w,h,d,m,x,y,z,edge=0) {
      return place(edge?api.rbox(w*u,h*u,d*u,m,0,0,0,edge*u/.3,3):
        api.box(w*u,h*u,d*u,m),x,y,z)
    }
    // Extruded, bevelled side profiles replace stacks of rectangular slabs.
    // A shared mesh cache is also used for world drops and the data viewer.
    function form(m,w,zy,x=0,y=0,z=0,edge=1.4) {
      const key='tr:'+w+':'+edge+':'+zy.join(',')
      const geo=api.cachedGeo(key,()=>{
        const path=new THREE.Shape()
        path.moveTo(zy[0],zy[1])
        for(let i=2;i<zy.length;i+=2)path.lineTo(zy[i],zy[i+1])
        path.closePath()
        const depth=w-2*edge
        return new THREE.ExtrudeGeometry(path,{depth,bevelEnabled:edge>0,
          bevelSize:edge,bevelThickness:edge,bevelSegments:1,steps:1})
          .translate(0,0,-depth/2).rotateY(-halfPi).scale(u,u,u)
      })
      return place(new THREE.Mesh(geo,m),x,y,z)
    }
    function tube(r,d,m,x,y,z,axis='z',segments=16,top=r) {
      const mesh=place(api.cyl(top*u,r*u,d*u,m,0,0,0,segments),x,y,z)
      mesh.rotation.x=axis==='z'?halfPi:0
      if(axis==='x')mesh.rotation.z=halfPi
      return mesh
    }
    function ring(r,t,m,x,y,z,n=36) {
      const geo=api.cachedGeo('tr-ring:'+r+':'+t+':'+n,
        ()=>new THREE.TorusGeometry(r*u,t*u,6,n))
      return place(new THREE.Mesh(geo,m),x,y,z)
    }
    function group(x,y,z) {return place(new THREE.Group(),x,y,z)}
    return {block,form,tube,ring,group}
  }
  const root=parts(g)
  function moving(x,y,z) {
    const obj=root.group(x,y,z)
    return {obj,...parts(obj)}
  }
  function setHandle(part) {
    g.userData.handle=part.obj
    g.userData.handleBase=part.obj.position.clone()
  }
  function setMag(part,main) {
    g.userData.mag=part.obj
    g.userData.magBase=part.obj.position.clone()
    part.obj.userData.magGeo=main
    part.obj.userData.baseRotX=part.obj.rotation.x
  }
  return {id,g,M,api,duel,...colors,...root,parts,moving,setMag,setHandle}
}

// Common visual language. Socket heads, a tiny two-stripe registration mark,
// an interrupted top rail and recessed side plates share a consistent scale.
function sockets(k,x,...points) {
  for(const [z,y] of points) {
    k.tube(3.35,x*2+1.2,k.steel,0,y,z,'x',10)
    k.tube(1.92,x*2+1.8,k.black,0,y,z,'x',6)
  }
}
function vents(k,x,y,z,count,gap,angle,h,w=5) {
  for(let i=0;i<count;i++)
    k.block(x*2,h,w,k.black,0,y,z+gap*i).rotation.x=angle
}
function rail(k,y,z,length,w=23) {
  k.block(w-4,6,length,k.dark,0,y-3,z,1)
  const steps=Math.max(3,Math.floor(length/12))
  for(let i=0;i<steps;i++)k.block(w,3.5,7,k.steel,0,y,z+(i-(steps-1)*.5)*12)
}
function grip(k,z,top=-31,len=102,rake=-.24) {
  const y=top-len*.5+4
  const h=k.moving(0,y,z)
  h.obj.rotation.x=rake
  h.block(38,len,48,k.black,0,0,0,6)
  h.form(k.body,39,[-15,38,13,38,20,-32,14,-40,-13,-40,-17,-28],0,0,0,1)
  for(let i=0;i<6;i++)h.block(41,3,31,k.dark,0,i*9-30,0).rotation.x=-.18
  h.block(42,10,54,k.dark,0,4-len/2,0,2)
  h.block(41,2,51,k.trim,0,10-len/2,0)
  // Bake the grip directly into the receiver so it adds no extra draw calls.
  h.obj.updateMatrix()
  for(const object of [...h.obj.children]){
    object.applyMatrix4(h.obj.matrix)
    k.g.add(object)
  }
  k.g.remove(h.obj)
  k.form(k.dark,13,[-68,3,-63,3,-57,-15,-50,-21,-31,-21,-13,-7,-7,-7,
    -18,-22,-29,-27,-51,-27,-63,-20],0,top,z,.9)
  k.form(k.steel,9,[-45,4,-39,4,-41,-9,-47,-16,-49,-15,-45,-7],0,top,z,.7)
}
function stock(k,front,end,height,style='frame') {
  const {block,form,body,shell,dark,black,trim}=k
  const l=end-front,z=(end+front)/2
  if(style==='wire'){
    for(const x of [-16,16]) {
      k.tube(4.6,l,k.steel,x,9,z)
      k.tube(6,31,dark,x,9,front+12)
    }
    form(dark,36,[-9,19,8,19,12,-49,0,-71,-10,-58,-9,-5,-20,-1],0,0,end)
  } else {
    form(body,42,[front,21,end-30,21,end,9,end,-13,front+19,-11,front,-2])
    block(44,10,l*.64,shell,0,20,z-7,3)
    if(style!=='solid') {
      form(dark,26,[front+8,-9,front+45,-9,end-8,-53,end-8,-74,front+9,-24])
      form(shell,38,[end-42,4,end-6,1,end-5,-72,end-31,-64,end-46,-33])
    } else {
      form(dark,41,[front,-3,end,-2,end,-72,end-63,-54,front+11,-26])
      form(shell,43,[front+26,6,end-20,6,end-22,-34,end-53,-30,front+35,-10])
    }
    sockets(k,22,[front+20,6],[end-26,-12])
    block(44,4,21,trim,0,21,front+20)
  }
  block(47,height,16,black,0,20-height/2,end+4,4).rotation.x=-.045
  for(let j=0;j<5;j++)block(42,4,4,dark,0,-j*10,end+12)
}
function port(k,x,y,z,travel=46) {
  const {dark,steel,trim,black}=k
  k.block(x*2,17,travel+30,black,0,y,z,2)
  const a=k.moving(-x,y,z-6)
  a.block(4,11,travel,steel,0,0,0,1)
  a.block(20,7,10,dark,-8,0,travel*.30,1)
  a.block(6,10,20,trim,-17,0,travel*.30,1.4)
  a.block(2,5,13,black,-20,0,travel*.30)
  k.setHandle(a)
  k.g.userData.ejectLocal=new THREE.Vector3(x*u,y*u,z*u)
}
function brake(k,z,y,r=17,length=42) {
  const {tube,ring,steel,black,dark,trim}=k
  tube(r,length,dark,0,y,z+length/2,'z',12)
  tube(r+1.5,5,steel,0,y,z+length-1,'z',12)
  tube(r+1,3,trim,0,y,z+length-6)
  for(let i=0;i<3;i++)tube(r+.15,3,black,0,y,z+6+i*6,'z',12)
  tube(r*.72,1.1,black,0,y,z)
  ring(r*.58,.85,steel,0,y,z-.45,24)
}
function magazine(k,z,y,h,w,d,angle=-.12) {
  const a=k.moving(0,y,z)
  a.obj.rotation.x=angle
  const body=a.block(w,h,d,k.dark,0,0,0,4)
  a.block(w+5,12,d+6,k.black,0,-h/2+2,0,2.7)
  a.block(w+2,4,d+3,k.trim,0,-h/2+10,0)
  for(let i=-1;i<=1;i++){
    a.block(w+1.2,h*.57,5,k.body,0,0,i*d*.24,1)
  }
  a.block(w+2,21,6,k.trim,0,-h*.16,-d*.24)
  k.setMag(a,body)
}

// 骤雨 · a compact, blunt white shroud, open stock, and a cyan rising slash.
function rain(k) {
  const {block,form,tube,shell,body,dark,black,steel,trim,light}=k
  form(dark,48,[-287,22,-246,42,82,42,129,20,129,-12,105,-32,-95,-32,-127,-21,-267,-21,-287,-9])
  form(shell,53,[-281,27,-256,38,-107,38,-91,16,-110,-9,-252,-9,-281,6])
  form(body,54,[-105,39,77,39,118,21,118,-2,91,-21,-59,-21,-94,-6,-77,18])
  form(trim,55,[-118,38,-103,38,-87,15,-103,-8,-116,-8,-100,15],0,0,0,.65)
  block(50,18,114,black,0,-24,-201,4)
  vents(k,27.4,17,-258,7,17,-.43,21,9)
  vents(k,26,-20,-248,9,12,.14,15,4)
  form(steel,55,[-52,-5,74,-5,61,-13,-40,-13],0,0,0,.55)
  block(56,4,43,light,0,-9,-24)
  block(58,4,11,light,0,-9,6)
  sockets(k,27,[-264,2],[-138,1],[89,9],[-62,26],[75,28])
  block(51,36,43,body,0,-27,-34,3)
  magazine(k,-39,-100,145,35,48,.095)
  grip(k,98,-28)
  port(k,27.9,14,6,61)
  stock(k,116,277,95,'wire')
  tube(14,45,steel,0,6,-302)
  brake(k,-360,6,18,47)
  rail(k,44,-90,249)
  projector(k,46,-24,186)
  // Rear catch and recessed latch remain visible in hip fire.
  block(44,10,35,shell,0,35,91,2.2)
}

// A split projector is bolted into the rail. The upper mark is a virtual
// image, leaving the space between the target and the receiver transparent.
function projector(k,y,z,aimY){
  const {block,tube,body,dark,trim,light}=k
  block(39,5,40,dark,0,y+1,z,1)
  for(const s of [-1,1]){
    block(8,13,32,body,s*17,y+6,z,1).rotation.z=-s*.29
    block(4,2,21,light,s*18,y+12,z)
    block(7,3,3,trim,s*18,y+9,z+16)
    tube(2.6,5,dark,s*21,y+5,z-6,'x',8)
  }
  pointOfAim(k,aimY,z)
}

// 青弧 · compact split heat sinks, two charge rails and a removable cell.
function ion(k) {
  const {block,form,tube,shell,body,dark,black,steel,trim,light}=k
  form(body,49,[-244,21,-223,33,92,36,134,20,139,-17,104,-29,14,-28,-64,-40,-112,-40,-149,-26,-222,-23,-244,-6])
  form(shell,53,[-232,32,-215,40,61,40,73,30,58,22,-134,22,-161,10,-224,10])
  form(dark,52,[-233,0,-153,0,-124,-14,-137,-34,-221,-29])
  form(steel,56,[-121,14,-67,14,-34,-17,-42,-39,-129,-39,-136,-25])
  for(const s of [-1,1]){
    block(10,32,107,black,26*s,8,-191,3)
    block(5,8,104,light,31*s,11,-191,1)
    for(let i=0;i<6;i++)block(6,37,7,shell,33*s,8,-230+i*16,1).rotation.x=-.28
    block(4,9,67,trim,s*27,25,-65,1)
    block(5,4,57,light,s*26,4,15)
    for(let i=0;i<3;i++)block(4,13,4,black,27*s,30,-19+i*12).rotation.x=.42
  }
  sockets(k,27,[105,13],[78,-10],[-113,25],[-59,-20])
  port(k,28,13,38,52)
  grip(k,90,-25,97)
  stock(k,118,265,103,'wire')
  const cell=k.moving(0,-86,-89)
  const pack=cell.block(39,108,56,black,0,0,0,6)
  cell.block(44,70,60,dark,0,-3,0,4)
  for(const s of [-1,1]){
    cell.block(4,58,27,shell,s*22,-5,0,1)
    cell.block(3,48,17,light,s*24,-5,0,1)
    for(let i=0;i<4;i++)cell.block(4,3,18,body,s*24,-23+12*i,0)
  }
  cell.block(43,5,59,trim,0,-40,0,1)
  cell.block(47,15,64,body,0,-51,0,3)
  k.setMag(cell,pack)
  tube(16,42,steel,0,20,-249)
  tube(18,6,light,0,20,-263)
  brake(k,-300,20,21,41)
  rail(k,44,-22,119)
  projector(k,46,-30,192)
  block(36,10,41,dark,0,40,74,2)
  for(let i=0;i<3;i++)block(24,3,4,i===0?light:trim,0,46,61+10*i)
  k.g.userData.energy={lamp:light,pulse:0}
}

// 止水 · long, light forward cage and a separate blue suspension spine.
function still(k) {
  const {form,block,tube,shell,body,steel,dark,black,light,trim}=k
  form(body,49,[-181,26,-150,40,112,40,136,17,117,-16,91,-32,11,-32,-14,-51,-86,-51,-107,-28,-179,-23])
  form(shell,53,[-165,30,-120,39,86,39,101,26,-79,26,-107,-3,-170,-3])
  form(steel,52,[-96,-21,-39,-19,-8,-41,-80,-44])
  form(trim,54,[-114,38,-97,38,-63,0,-79,0])
  block(54,4,83,light,0,27,22)
  tube(13,332,steel,0,6,-372)
  tube(17,63,dark,0,6,-552)
  for(let i=0;i<3;i++)tube(18,7,body,0,6,-542-i*14)
  form(dark,39,[-542,17,-520,31,-158,31,-121,16,-145,-18,-495,-18,-542,0])
  form(shell,44,[-519,24,-498,32,-210,32,-249,-7,-474,-7,-519,6])
  form(black,45,[-418,23,-211,23,-238,-10,-397,-10])
  vents(k,23,12,-491,5,15,-.23,14,7)
  for(let i=0;i<7;i++)block(46,17,17,body,0,9,-393+24*i).rotation.x=.39
  form(trim,44,[-229,33,-211,33,-174,-10,-197,-10])
  block(41,20,148,dark,0,-22,-225,4)
  vents(k,21,-21,-274,10,12,0,12,4)
  sockets(k,26,[-48,-25],[83,-12],[101,9],[-120,17])
  sockets(k,22,[-503,11],[-261,26])
  magazine(k,-65,-95,138,36,68,.21)
  grip(k,102)
  port(k,26.5,9,18,69)
  stock(k,112,312,106)
  brake(k,-624,6,23,50)
  rail(k,42,-81,324)
  if(k.duel){
    for(const s of [-1,1]){
      block(5,18,113,body,27*s,9,-193,1)
      block(3,4,83,light,30*s,13,-202)
      for(let i=0;i<3;i++)block(3,12,5,trim,30*s,7,-170+i*10).rotation.x=.45
    }
    block(35,13,39,dark,0,45,-19,2)
    pointOfAim(k,219,-19)
  }else projector(k,44,-19,219)
  block(34,6,25,trim,0,40,89,1.7)
  block(18,3,12,black,0,44,87)
}

// 破军 · a sweep magazine, split copper cowl and exposed recoil tubes.
function legion(k) {
  const {block,form,tube,shell,body,dark,black,steel,trim,light}=k
  form(dark,53,[-242,21,-214,35,112,37,156,4,132,-35,39,-36,-19,-50,-75,-40,-113,-17,-216,-15])
  form(body,56,[-97,16,-76,36,60,36,139,5,119,-23,-8,-23,-30,-32,-59,-32,-85,-7])
  form(shell,56,[-223,26,-100,27,-84,13,-107,-15,-207,-15,-230,0])
  form(trim,57,[-102,33,-91,33,-73,12,-94,-17,-107,-17,-86,12],0,0,0,.7)
  form(steel,57,[36,-5,115,-5,110,-19,53,-19],0,0,0,.65)
  tube(13,156,steel,0,8,-201)
  tube(9,108,dark,0,31,-173)
  block(48,19,124,black,0,-23,-163,4)
  vents(k,28.6,10,-209,6,17,-.34,19,8)
  for(let i=0;i<7;i++)block(51,17,4,body,0,-24,-207+i*15)
  for(let i=0;i<3;i++)block(59,10,5,i===0?light:trim,0,-12,85+i*9).rotation.x=.37
  sockets(k,28,[118,0],[51,-12],[-46,-13],[-201,-5])
  const a=k.moving(0,-91,-38)
  const main=a.form(dark,41,[-36,69,32,69,25,2,8,-58,-28,-109,-94,-81,-59,-31,-38,17])
  a.form(body,43,[-31,56,21,56,16,5,-3,-52,-30,-90,-79,-70,-52,-32,-31,13])
  for(let i=0;i<3;i++){
    a.form(black,45,[-3,40,3,40,2,4,-16,-50,-38,-80,-44,-77,-22,-45,-3,6],0,0,i*13-18,.5)
  }
  a.block(46,16,80,black,0,-96,-60,3).rotation.x=.4
  a.block(45,4,78,trim,0,-86,-55).rotation.x=.4
  k.setMag(a,main)
  grip(k,118,-29)
  port(k,29,12,17,71)
  stock(k,132,296,107,'solid')
  brake(k,-325,8,21,59)
  rail(k,40,-13,138)
  projector(k,43,-7,180)
  block(49,11,46,shell,0,32,78,2)
  for(let i=0;i<3;i++)block(37,4,4,black,0,38,64+i*8)
}

// 白桦 · a low tubular magazine, inlaid stock and moving finger loop.
// The tube jacket and brass bands follow the bore. The lever is a separate
// group so the mechanism can cycle without rotating the camera or the sight.
function birch(k){
  const {block,form,tube,ring,dark,black,steel,light,body,shell,trim}=k
  tube(12.5,397,body,0,8,-256,'z',16)
  tube(9.5,326,steel,0,-15,-236,'z',16)
  for(const z of [-401,-312,-126]){
    form(body,34,[-8,17,8,17,8,-27,-8,-27],0,0,z)
    tube(14.5,15,trim,0,8,z)
    tube(11,16,trim,0,-15,z)
  }
  brake(k,-470,8,15,32)
  tube(10.5,6,black,0,-15,-407)
  block(5,9,11,dark,0,24,-425,1.1)
  block(2,5,3,light,0,27,-420)
  form(dark,44,[-314,3,-285,9,-78,10,-77,-28,-121,-34,-277,-32,-314,-18])
  form(shell,47,[-302,4,-91,5,-91,-18,-122,-29,-277,-28,-302,-13])
  form(body,49,[-289,-6,-107,-6,-122,-12,-266,-14],0,0,0,.6)
  for(let i=0;i<6;i++)block(45,5,4,trim,0,-30,-259+i*20).rotation.x=-.24
  form(body,51,[-107,18,-96,31,118,32,149,7,124,-22,68,-35,-88,-31,-107,-18])
  form(trim,52,[-99,13,-81,22,85,21,119,4,93,-17,-76,-22,-99,-14])
  form(dark,54,[-55,12,50,12,67,-2,55,-13,-48,-13,-59,-5],0,0,0,.75)
  form(steel,55,[-52,8,48,8,57,-1,51,-8,-45,-8,-54,-3],0,0,0,.5)
  block(57,4,68,body,0,-4,-6)
  for(let i=0;i<3;i++)block(55,9,4,i?body:light,0,1,-85+i*7).rotation.x=-.3
  sockets(k,27,[110,0],[85,7],[76,-8],[-73,-13])
  form(body,43,[98,10,184,-4,208,14,295,5,310,-84,288,-89,185,-43,95,-24])
  form(shell,46,[130,0,193,-12,211,6,290,1,300,-74,285,-79,183,-36,134,-24])
  form(trim,48,[193,-23,292,-60,291,-66,193,-28],0,0,0,.5)
  block(50,101,15,black,0,-39,305,3).rotation.x=-.1
  block(50,98,4,trim,0,-39,298).rotation.x=-.1
  sockets(k,24,[274,-23],[266,-58],[212,-18])
  const loop=k.moving(0,-29,6)
  const geo=k.api.cachedGeo('birch-loop',()=>{
    const shape=[[0,1],[37,-1],[93,-21],[135,-34],[163,-45],[172,-68],[153,-82],
      [80,-78],[34,-65],[22,-42],[-5,-37],[-9,-14]]
    const curve=new THREE.CatmullRomCurve3(shape.map(([z,y])=>new THREE.Vector3(0,y*u,z*u)),true)
    return new THREE.TubeGeometry(curve,72,.0052,9,true)
  })
  loop.obj.add(new THREE.Mesh(geo,trim))
  loop.block(13,10,63,black,0,-79,123,2).rotation.x=.05
  loop.block(11,44,7,body,0,-27,35,1.5).rotation.x=-.27
  tube(7,54,steel,0,-25,10,'x',14)
  tube(4,56,black,0,-25,10,'x',8)
  const breech=k.moving(0,24,63)
  breech.block(41,15,95,dark,0,0,0,2)
  breech.block(43,9,22,trim,0,4,26,1)
  for(let i=0;i<3;i++)breech.block(45,5,3,black,0,6,19+7*i)
  k.g.userData.lever={pivot:loop.obj,breech:breech.obj,elapsed:1}
  k.g.userData.ejectLocal=new THREE.Vector3(.026,.012,.048)
  rail(k,34,-16,99)
  projector(k,38,-3,180)
  ring(10,1.1,steel,0,8,-470)
}

// 点墨 · split silver barrel jacket, indexed brass cylinder and open reflex sight.
const chambers=revolverSpec.mag
function ink(k,spec) {
  const chambers=spec.mag,drumStep=2*Math.PI/chambers
  const {block,form,tube,shell,body,black,steel,trim,dark,light}=k
  // Offset hulls leave space for the swinging drum.
  form(body,39,[-202,32,-195,40,45,40,53,32,47,26,3,24,-1,32,-63,32,-70,7,-207,7])
  form(dark,40,[-218,24,-196,32,-79,30,-62,15,-62,-27,-39,-36,12,-36,22,-17,48,-21,55,-40,22,-50,7,-42,-72,-42,-86,-30,-159,-30,-197,-10,-218,-7])
  form(shell,46,[-207,30,-190,37,-100,37,-72,20,-74,-14,-172,-15,-205,-2])
  form(body,48,[-196,15,-180,26,-96,26,-112,9,-182,9],0,0,0,.8)
  block(49,3,75,trim,0,16,-146)
  form(steel,44,[-186,-7,-84,-7,-72,-26,-142,-28])
  vents(k,24.8,-3,-177,6,15,-.42,13,6)
  tube(18,16,dark,0,15,-210,'z',12)
  tube(19,4,trim,0,15,-212,'z',12)
  tube(12,1,black,0,15,-218)
  k.ring(11,1.2,steel,0,15,-218)
  // Receiver butt, latch, indexing lever and a knurled hammer.
  form(body,43,[5,31,46,35,59,20,55,-13,37,-35,3,-29,-1,-21,-1,19])
  form(shell,46,[7,25,32,25,52,9,43,-14,9,-17,4,-6])
  block(48,10,27,black,0,10,24,2)
  block(50,5,14,trim,0,10,19,1)
  sockets(k,24,[28,-7],[-85,-8],[-197,8])
  grip(k,48,-33,109,-.26)
  const hammer=k.moving(0,12,47)
  hammer.form(dark,15,[-11,-9,5,-8,14,8,24,13,22,20,12,19,-6,8])
  hammer.block(18,5,13,trim,0,18,19,1).rotation.x=.12
  for(let i=0;i<3;i++)hammer.block(18,1,2,black,0,21,14+i*4)
  const pivot=k.group(0,-34,-30),c=k.parts(pivot)
  c.block(12,16,12,body,0,3,-23,3)
  const axis=c.group(0,34,0),spin=k.parts(axis)
  spin.tube(29.5,55,steel,0,0,0,'z',36)
  spin.tube(31,8,trim,0,0,19,'z',36)
  spin.tube(31,5,dark,0,0,-21,'z',36)
  spin.tube(21,5,black,0,0,26,'z',24)
  const rounds=spin.group(0,0,0),load=k.group(0,0,0)
  const ammo=k.parts(rounds),loader=k.parts(load)
  for(let i=0;i<chambers;i++){
    const a=drumStep*i,x=Math.sin(a),y=Math.cos(a)
    spin.block(16,5,39,body,x*28,y*28,0,2.1).rotation.z=-a
    spin.block(11,2,25,black,x*30.4,y*30.4,-3,1).rotation.z=-a
    spin.block(10,2,5,i===0?light:trim,x*30.5,y*30.5,11,1).rotation.z=-a
    spin.tube(7,3,black,x*20,y*20,27)
    ammo.tube(5.8,3,trim,x*20,y*20,29)
    ammo.tube(2.6,2,steel,x*20,y*20,31)
    loader.tube(5.8,32,trim,x*20,y*20,-17)
  }
  loader.tube(27,10,dark,0,0,4,'z',18)
  loader.tube(16,25,steel,0,0,19,'z',12)
  loader.tube(17,4,trim,0,0,28,'z',12)
  load.visible=false
  k.g.userData.revolver={pivot,axis,rounds,load,hammer:hammer.obj,elapsed:1,index:0,prev:0,chambers}
  if(k.duel){
    // A short notch instead of the standard pistol's optic for hip fire.
    for(const side of [-1,1]){
      block(7,8,16,steel,side*10,43,31,1)
      block(3,2,4,light,side*10,45,39)
    }
    block(4,8,15,dark,0,43,-179,1)
    block(3,4,3,light,0,44,-171)
    pointOfAim(k,65,30)
  }else openReflex(k)
}

function openReflex(k) {
  const {block,tube,dark,black,trim,steel,body}=k
  // Clear glass: only the rim and the actual point of aim are drawn. The
  // emitter is recessed into the base so no blade can lift across the dot.
  const z=-21,y=77
  block(21,4,137,dark,0,41,-113,1)
  block(42,6,64,black,0,43,z,1.4)
  block(51,7,49,body,0,48,z,1.6)
  block(53,5,27,dark,0,52,z,1.3)
  block(23,3,12,black,0,52,z+17,1)
  block(15,1.4,6,trim,0,53,z+19)
  const rim=k.api.cachedGeo('ink:1x:open',()=>{
    // Keep the top open so the head and health bar stay visible above the dot.
    const half=[[0,-25],[24,-25],[32,-16],[32,11],[27,16],
      [25.2,16],[25.2,14.5],[29.8,9.9],[29.8,-14.9],[22.9,-22.6],[0,-22.6]]
    const outline=half.concat(half.slice(1,-1).reverse().map(([x,y])=>[-x,y]))
    const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)))
    return new THREE.ExtrudeGeometry(shape,{depth:6,bevelSegments:1,steps:1,
      bevelThickness:.5,bevelSize:.22}).translate(0,0,-3).scale(u,u,u)
  })
  const frame=new THREE.Mesh(rim,dark)
  frame.position.set(0,y*u,z*u)
  k.g.add(frame)
  for(const s of [-1,1]){
    block(6,13,12,body,s*27,57,z,1.1).rotation.z=-s*.62
    block(2,7,2,trim,s*28.5,59,z+6).rotation.z=-s*.62
    tube(3.6,3,black,s*26,49,z,'x',12)
    tube(2.3,4,steel,s*26,49,z,'x',8)
    for(let i=0;i<3;i++)block(2.5,2.5,1,steel,s*(15+i*3.5),48,z+24)
    for(let i=0;i<4;i++)block(4,4,3,steel,s*20,37,-21+i*9)
  }
  pointOfAim(k,y,z)
}

function pointOfAim(k,y,z) {
  const anchor=new THREE.Sprite(new THREE.SpriteMaterial({
    map:k.api.DOT_TEX,transparent:true,opacity:0,depthTest:false,depthWrite:false}))
  anchor.position.set(0,y*u,z*u)
  anchor.userData.diameter=.0026
  anchor.scale.setScalar(anchor.userData.diameter)
  anchor.renderOrder=8
  anchor.visible=false
  anchor.userData.adsOnly=true
  k.g.add(anchor)
  k.g.userData.dot=anchor
}

export function indexDrum(gun){
  const d=gun.userData.revolver
  d.index=(d.index+1)%d.chambers
  d.elapsed=0
}

const smooth=x=>(x<=0?0:x>=1?1:x*x*(3-2*x))
function cycleDrum(data,view,dt) {
  const d=data.revolver
  const t=view.reloadT||0
  d.elapsed+=dt
  d.axis.rotation.z=(d.index-1+smooth(d.elapsed/.108))*2*Math.PI/d.chambers
  d.hammer.rotation.x=.57*Math.sin(Math.min(1,d.elapsed/.138)*Math.PI)
  if(!t&&!d.prev)return
  if(d.prev<.17&&t>=.17)view.onMechanical?.('magOut')
  if(d.prev<.65&&t>=.65)view.onMechanical?.('magIn')
  d.prev=t
  const hold=smooth(t/.15)*(1-smooth((t-.81)/.19))
  const out=smooth((t-.10)/.12)*(1-smooth((t-.73)/.11))
  const away=1-smooth((t-.39)/.23)+smooth((t-.65)/.11)
  d.pivot.rotation.z=out*1.46
  d.pivot.position.x=-.024*out
  d.rounds.position.z=.027*smooth((t-.23)/.10)*(1-smooth((t-.33)/.09))
  d.rounds.visible=t<.33||t>=.65
  d.load.visible=t>.38&&t<.76
  d.load.position.set(-.058-away*.041,-.03-away*.13,.033+away*.079)
  if(t){
    view._baseEuler.z+=.38*hold
    view._baseEuler.y-=.36*hold
    view._baseEuler.x+=.18*hold
    view._pos.x-=.047*hold
    view._pos.y+=.018*hold
    const hand=data.handL
    if(hand){
      const reach=smooth((t-.04)/.14)*(1-smooth((t-.77)/.17))
      hand.position.copy(data.handLBase)
      hand.position.x+=(-.062-.046*away)*reach
      hand.position.y+=(.033-.128*away)*reach
      hand.position.z+=(.064+.086*away)*reach
      view._reloadGripK=reach
    }
  }
}

// 惊雷 · twin tubes and a deep fore-end with a ribbed orange hand stop.
function thunder(k) {
  const {block,form,tube,shell,body,black,steel,trim,dark,light}=k
  form(dark,54,[-131,29,-99,43,84,43,135,16,117,-18,84,-30,-109,-30,-133,-16])
  form(body,57,[-116,34,81,34,119,11,94,-17,66,-25,-101,-25])
  form(shell,60,[-120,30,-86,40,77,40,90,32,-69,21,-90,-15,-116,-15])
  block(57,20,82,black,0,5,44,2)
  block(58,11,56,steel,0,6,48,1.6)
  // A side saddle of four enamelled shells.
  block(13,35,93,dark,-30,1,-41,3)
  for(let i=0;i<4;i++){
    const z=-74+i*22
    tube(9,48,shell,-41,1,z,'y')
    tube(9.6,10,trim,-41,23,z,'y')
    tube(10,2,steel,-41,28,z,'y')
    tube(3.2,1,black,-41,29,z,'y')
    tube(10,13,dark,-41,4,z,'y')
  }
  tube(17,314,steel,0,20,-276,'z',24)
  tube(14,298,dark,0,-17,-271,'z',20)
  tube(16,24,trim,0,-17,-404)
  form(dark,38,[-419,33,-392,33,-390,-24,-404,-32,-416,-25])
  sockets(k,20,[-405,4])
  brake(k,-470,20,21,45)
  const a=k.moving(0,-18,-245)
  a.tube(24,117,black,0,-3,0,'z',16)
  a.block(48,27,125,black,0,-19,0,5)
  a.form(shell,53,[-69,9,63,9,65,-6,49,-29,-50,-29,-69,-18])
  for(let i=0;i<9;i++)a.block(55,29,6,dark,0,-13,-46+i*11,1.7).rotation.x=.20
  for(const z of [-61,61])a.tube(26,8,dark,0,-6,z,'z',16)
  k.setHandle(a)
  grip(k,81,-27,112)
  sockets(k,30,[97,5],[78,-16],[-110,21])
  k.g.userData.ejectLocal=new THREE.Vector3(.029,.006,.046)
  rail(k,46,1,178)
  projector(k,48,-47,226)
  block(49,18,24,shell,0,22,107,2).rotation.x=.53
}

// A faint coated reflection is visible from either end in the equipment
// preview. The cutout pass takes over completely while aiming.
function lens(k,r,y,z,front,beam){
  const geo=k.api.cachedGeo('tr-lens:'+r,()=>new THREE.CircleGeometry(r*u,48))
  const material=new THREE.ShaderMaterial({
    uniforms:{coating:{value:new THREE.Color(beam?0xb992ff:0x54a7c6)}},
    vertexShader:`
      varying vec2 local;
      varying vec2 tilt;
      void main(){
        local=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(position,1.);
        tilt=(normalMatrix*normal).xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 coating;
      varying vec2 local;
      varying vec2 tilt;
      void main(){
        float r=length(local);
        float reflection=local.y-.38*local.x-tilt.x*.4-tilt.y*.3;
        float sky=smoothstep(-.25,.64,reflection);
        float strip=1.-smoothstep(.018,.095,abs(reflection-.24));
        float glint=pow(max(0.,dot(local,vec2(-.707,.707))),5.);
        vec3 base=vec3(.004,.008,.017);
        vec3 tint=coating*(sky*.165+strip*.059+glint*.24+.09*pow(r,8.));
        tint+=vec3(.07,.016,.025)*smoothstep(.3,.92,-reflection);
        gl_FragColor=vec4(base+tint,1.);
        #include <colorspace_fragment>
      }`
  })
  const pane=new THREE.Mesh(geo,material)
  pane.position.set(0,y*u,z*u)
  if(front)pane.rotation.y=Math.PI
  k.g.add(pane)
}
function glass(k,beam) {
  const {block,tube,ring,steel,black,dark,trim,shell,light}=k
  const r=beam?22.5:26
  const y=89
  k.api.addScope(k.g,k.M,y*u,{r:r*u,len:.17,z:-.05,baseY:.043})
  // Keep the sight picture almost as wide as the actual eyepiece. Slightly
  // smaller physical ring on the forward-mounted energy optic compensates
  // for the closer eye relief and stronger weapon camera zoom.
  k.g.userData.scopeHoleR=r*u*(beam?.827:.891)
  ring(r-1.25,.46,steel,0,y,56.7,72)
  ring(r+1.65,.51,trim,0,y,56.3,72)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    const x=Math.cos(a),b=Math.sin(a)
    block(1,1.36,1.6,i%8?dark:trim,(r+.28)*x,y+(r+.28)*b,56.72).rotation.z=a
  }
  for(const z of [-112,-12]){
    ring(r+1,2.35,shell,0,y,z)
    ring(r+1,1.55,trim,0,y,z+5)
  }
  tube(12,15,dark,0,y+r+8,-62,'y',24)
  tube(12.4,3,trim,0,y+r+12,-62,'y',24)
  tube(10,3,steel,0,y+r+16,-62,'y',20)
  tube(3,3,black,0,y+r+17,-62,'y',6)
  tube(13.5,12,dark,-r-3,y,-57,'x',24)
  tube(13.8,2,trim,-r-8,y,-57,'x',24)
  tube(10,3,black,-r-10,y,-57,'x',16)
  block(2,10,2,light,-r-12,y,-57)
  // Tinted objective, only seen from outside when inspecting the model.
  lens(k,r*1.28,y,-163,true,beam)
  lens(k,r*.94,y,44,false,beam)
  ring(r*1.32,1,steel,0,y,-165)
}

// 望月 · ivory skeleton chassis, long fluted barrel and a gold-edged optic.
function moon(k) {
  const {form,block,tube,body,dark,black,steel,shell,light,trim}=k
  form(dark,54,[-361,21,-319,34,110,34,144,11,132,-19,87,-36,-187,-36,-245,-19,-338,-19])
  form(shell,57,[-331,25,-249,29,-219,7,-142,-15,48,-15,96,-6,133,-12,110,-30,68,-42,-171,-42,-243,-15,-338,-13])
  form(body,55,[-311,20,-233,25,-131,31,91,31,115,14,62,4,-163,-10,-223,5])
  form(trim,58,[-199,1,-111,-17,-132,-24,-214,-6],0,0,0,.6)
  block(60,4,76,body,0,-26,-47)
  block(61,3,22,light,0,-26,-67)
  tube(18,196,steel,0,13,-21,'z',20)
  tube(19,18,trim,0,13,47)
  tube(19,16,black,0,13,64)
  vents(k,29,8,-313,5,15,-.32,16,7)
  sockets(k,29,[-321,-6],[-168,-31],[25,-26],[105,-20])
  tube(17,254,body,0,8,-468,'z',24)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    block(4,2,152,steel,16.5*Math.sin(a),8+16.5*Math.cos(a),-453).rotation.z=-a
  }
  for(const z of [-549,-365]) {
    tube(21,15,dark,0,8,z,'z',12)
    tube(21.4,4,trim,0,8,z+4,'z',12)
  }
  tube(21,64,steel,0,8,-565,'z',12)
  form(dark,59,[-658,24,-608,32,-588,23,-588,-7,-651,-13,-660,-6])
  vents(k,30,8,-648,4,13,-.16,21,8)
  tube(17,3,black,0,8,-659)
  k.ring(14,1.7,trim,0,8,-660)
  stock(k,127,334,119)
  grip(k,104,-34,110)
  magazine(k,-46,-70,93,44,90,.03)
  if(k.duel){
    for(const side of [-1,1]){
      block(12,21,214,body,21*side,8,-448,3)
      block(6,6,188,light,27*side,10,-451,1)
      block(8,4,125,trim,24*side,18,-449)
      for(let n=0;n<4;n++)block(9,22,6,steel,25*side,8,-533+n*15).rotation.x=.41
    }
    port(k,30,12,19,60)
    rail(k,39,-62,206)
    glass(k,false)
    return
  }
  // The knob remains a separate child for hand IK during the bolt cycle.
  const handle=k.moving(0,24,50)
  handle.tube(4.6,k.api.BOLT_KNOB_X/u,steel,-20,0,0,'x',12)
  const knob=handle.tube(10,16,dark,-k.api.BOLT_KNOB_X/u,0,0,'x',14)
  handle.tube(10.4,3,trim,-44,0,0,'x',14)
  handle.tube(7,4,steel,-48,0,0,'x',12)
  handle.obj.rotation.z=.5
  handle.obj.userData.baseRotZ=.5
  k.g.userData.boltKnob=knob
  k.g.userData.handle=handle.obj
  k.g.userData.handleBase=handle.obj.position.clone()
  k.g.userData.ejectLocal=new THREE.Vector3(.031,.016,.024)
  rail(k,39,-62,206)
  glass(k,false)
}

// 亡妻 · open flux channel, asymmetrical heat vanes and twin luminous forks.
function ghost(k) {
  const {form,block,tube,ring,body,dark,black,steel,light,shell,trim}=k
  form(body,59,[-294,4,-225,40,109,40,143,12,113,-34,18,-34,-10,-59,-135,-57,-196,-27,-267,-18])
  form(shell,63,[-231,34,-188,39,-109,39,-67,22,89,22,124,9,87,0,-107,0,-134,12,-232,14])
  form(trim,62,[-225,1,-145,-3,-71,-35,-136,-41,-175,-22,-228,-14])
  form(dark,62,[-129,24,-111,36,68,37,112,20,89,-5,9,-6,-34,-30,-113,-27])
  block(64,13,139,black,0,-12,-21,2)
  for(let i=0;i<8;i++)block(65,8,9,i>5?trim:light,0,-12,-79+i*14).rotation.x=-.36
  sockets(k,32,[86,7],[-113,-16],[-193,22],[34,26])
  block(43,66,58,dark,0,-54,-196,7)
  block(47,12,64,steel,0,-83,-196,3)
  block(48,5,65,trim,0,-74,-196)
  grip(k,115,-35,107)
  stock(k,115,322,116)
  port(k,32.5,11,-9,56)
  // Battery with a protective ceramic cage.
  const a=k.moving(0,-91,-54)
  const primary=a.block(54,91,83,body,0,0,0,6)
  a.block(56,77,61,black,0,0,0,5)
  for(let i=0;i<4;i++)a.block(58,7,46,light,0,i*14-18,0,2)
  a.block(61,16,89,shell,0,-40,0,3)
  a.block(62,4,90,trim,0,-35,0)
  k.setMag(a,primary)
  tube(18,349,black,0,8,-433,'z',18)
  tube(10,184,light,0,8,-590,'z',18)
  for(let i=0;i<9;i++){
    const z=-506+i*26
    tube(26,14,i%3?shell:steel,0,8,z,'z',10)
    tube(22,8,light,0,8,z+11,'z',16)
    if(i%3===1)ring(27,2,trim,0,8,z)
  }
  for(const s of [-1,1]){
    form(body,14,[-698,25,-633,46,-536,46,-470,28,-311,28,-238,0,-257,-20,-372,-17,-462,0,-548,-21,-654,-21,-698,-4],s*28)
    form(shell,16,[-689,22,-642,39,-554,39,-514,23,-492,18,-593,17,-655,9],s*28)
    form(trim,17,[-683,-6,-612,2,-512,8,-541,-11,-649,-13],s*28)
    for(let i=0;i<4;i++)block(17,9,25,black,s*28,29,-632+i*25).rotation.x=.23
    block(14,5,177,light,s*29,27,-390,1)
    block(6,5,126,light,s*35,11,-604,1)
    block(11,4,65,trim,s*30,41,-597,1)
  }
  tube(19,26,dark,0,8,-671,'z',10)
  tube(17,8,light,0,8,-686,'z',10)
  tube(16,11,body,0,8,-694,'z',10)
  ring(11,2.5,light,0,8,-700)
  sockets(k,36,[-670,9],[-529,11],[-455,11],[-326,11])
  rail(k,42,-59,206)
  glass(k,true)
  k.g.userData.energy={lamp:light,pulse:0}
}

export function cycleParts(model,view,dt,rounds) {
  const data=model.userData
  if(data.display)readout(data.display,rounds)
  if(data.revolver)cycleDrum(data,view,dt)
  if(data.lever){
    const l=data.lever
    l.elapsed+=dt
    const phase=Math.min(1,Math.max(0,(l.elapsed-.021)/.20))
    const lift=Math.sin(phase*Math.PI)**2
    l.pivot.rotation.x=lift*.73
    l.breech.position.z=.063+lift*.035
  }
  if(data.energy){
    const cell=data.energy
    cell.pulse=Math.max(view.kick||0,cell.pulse-dt*1.9,0)
    const original=cell.lamp.userData.orig?.emissiveIntensity??.67
    cell.lamp.emissiveIntensity=original*(1+cell.pulse*.95+.07*Math.sin(view.time*3.5))
  }
}

const models={vx9:rain,tr9:ion,kx4:still,rk9:legion,p9:ink,sg12:thunder,sr50:moon,cr7:ghost}
export function buildArms(id,group,materials,spec,api) {
  const k=studio(id,group,materials,api,spec.duel)
  const build=spec.duel&&id==='rk9'?birch:models[id]
  build(k,spec)
  mountDisplay(k,spec)
  groupSurfaces(k)
  group.name=spec.name
  group.userData.muzzleLocal=new THREE.Vector3(...spec.pose.muzzle)
}

// One atlas for the whole collection. Only a mesh's four UVs change on a
// shot. No recurring canvas upload, text layout or material allocation.
let dialAtlas
const firstBar=64-(chambers+1),blankTile=firstBar-1
function ammoTexture(){
  if(dialAtlas)return dialAtlas
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#0d141e'
  ctx.fillRect(0,0,1024,512)
  for(let tile=0;tile<64;tile++){
    ctx.save()
    ctx.translate(tile%8*128,(tile>>3)*64)
    if(tile>=firstBar){
      for(let i=0;i<chambers;i++){
        ctx.fillStyle=i<tile-firstBar?'white':'#343e44'
        ctx.fillRect(8+i*14+(i>=4?4:0),14,10,36)
      }
    }else if(tile<blankTile){
      ctx.textBaseline='middle'
      ctx.font='bold 52px "Bahnschrift", "Arial", sans-serif'
      ctx.fillStyle='white'
      ctx.textAlign='center'
      ctx.fillText(String(tile).padStart(2,'0'),63,35)
      for(let i=0;i<4;i++){
        ctx.fillStyle=i%2?'#a5b3bc':'#657880'
        ctx.fillRect(12,16+i*9,7,4)
        ctx.fillRect(108,16+i*9,7,4)
      }
    }
    ctx.restore()
  }
  dialAtlas=new THREE.CanvasTexture(canvas)
  dialAtlas.colorSpace=THREE.SRGBColorSpace
  dialAtlas.anisotropy=4
  return dialAtlas
}

function readout(d,value){
  // Don't show the local magazine on a replay or when the gun is absent.
  const count=Number.isFinite(value)?Math.max(0,Math.min(d.capacity,value|0)):null
  if(count===d.value)return
  d.value=count
  const index=count===null?blankTile:count+(d.bars?firstBar:0)
  const uv=d.face.geometry.attributes.uv
  const left=(index%8)/8,top=1-(index>>3)/8
  uv.setXY(0,left,top)
  uv.setXY(1,left+.125,top)
  uv.setXY(2,left,top-.125)
  uv.setXY(3,left+.125,top-.125)
  uv.needsUpdate=true
  d.face.material.color.setHex(count===0?0xff6757:count<=d.capacity*.22?0xffae5a:d.color)
}

function mountDisplay(k,spec){
  const {block,form,tube,trim,steel,dark,black}=k
  const bars=k.id==='p9'
  const [y,z]={
    vx9:[46,105],tr9:[47,111],kx4:[43,116],rk9:[44,104],
    sg12:[45,102],sr50:[42,107],cr7:[47,114],p9:[-3,57]
  }[k.id]
  const tilt=bars?-.14:-.72
  if(!bars){
    form(dark,44,[-17,3,-10,6,12,-13,12,-17,-14,-17],0,y,z,.7)
    block(43,24,5,steel,0,y,z,2).rotation.x=tilt
    block(40,21,6,black,0,y+.4,z+.4,1.2).rotation.x=tilt
    for(const s of [-1,1]){
      block(3,19,6,trim,s*20.3,y,z,1).rotation.x=tilt
      tube(3,2,steel,s*22,y-6,z-4,'x',10)
      tube(1.6,2,black,s*23,y-6,z-4,'x',6)
      for(let i=0;i<3;i++)block(3,2,5,k.body,s*19,y+4,z-17-i*8)
    }
  }else{
    block(34,12,6,dark,0,y,z-2,2).rotation.x=tilt
    for(const s of [-1,1]){
      tube(2.3,2,steel,s*16,y+12,z,'z',10)
      tube(1.1,2,black,s*16,y+12,z+.4,'z',6)
    }
  }
  const face=new THREE.Mesh(new THREE.PlaneGeometry(bars?.031:.034,bars?.009:.017),
    new THREE.MeshBasicMaterial({map:ammoTexture(),toneMapped:false}))
  face.name='局内余弹'
  face.position.set(0,(y-(bars?2:4.2)*Math.sin(tilt))*u,(z+(bars?2:4.2)*Math.cos(tilt))*u)
  face.rotation.x=tilt
  k.g.add(face)
  const d=k.g.userData.display={face,bars:bars&&!k.duel,capacity:spec.mag,color:(k.duel?duelPalettes:palettes)[k.id][3]}
  readout(d,spec.mag)
}
