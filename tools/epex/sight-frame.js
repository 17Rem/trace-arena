import * as THREE from 'three'

// A single, shallow, bevelled metal mesh per eyepiece. Coordinates in this
// file are relative to the aiming axis at a reference height of 720 units.
// Only the rim, the shoe and its two rails are drawn. There is no lens quad
// covering the target, and the reticle stays on the independent HUD layer.
const colors={
  native:0x8acbc5, classic:0xd8ebf0, holo:0x65cfdf, variable:0x86edd9,
  bruiser:0xffae62, ranger:0x80dbec, aog:0xe6ac6a, six:0x85ccd1,
  long:0xf1be78, lever:0xe9bc77
}
const arc=(rx,ry,from,to,n=48,cy=0)=>Array.from({length:n+1},(_,i)=>{
  const a=(from+(to-from)*i/n)*Math.PI/180
  return [rx*Math.cos(a),cy+ry*Math.sin(a)]
})
function outline(id){
  switch(id){
    case 'native':return [[-133,-54],[-150,-37],[-150,72],[-96,126],[-57,135],[57,135],[96,126],[150,72],[150,-37],[133,-54]]
    case 'classic':return [[-128,-68],[-140,-56],[-140,84],[-102,122],[102,122],[140,84],[140,-56],[128,-68]]
    case 'lever':return [[-151,-93],[-174,-65],[-174,62],[-126,120],[-60,150],[60,150],[126,120],[174,62],[174,-65],[151,-93]]
    case 'holo':return [[-164,63],...arc(164,97,180,360,44,-38),[164,63],[121,120],[76,136],[-76,136],[-121,120],[-164,63]]
    case 'variable':return [[-160,64],[-160,-78],[-106,-131],[106,-131],[160,-78],[160,64],[99,134],[-99,134],[-160,64]]
    case 'bruiser':return arc(164,164,90,450,72)
    case 'ranger':return arc(197,197,90,450,84)
    case 'aog':return arc(196,184,90,450,84)
    case 'six':return arc(269,269,90,450,112)
    case 'long':return arc(292,292,90,450,120)
  }
}

function buildFrame(id,mount){
  const path=outline(id),lever=id==='lever',accent=colors[id]
  const maxY=Math.max(...path.map(p=>p[1])),bottom=maxY-1
  const coords=[],rgb=[],color=new THREE.Color()
  const edge=lever?0x5d4028:0x19222a,side=lever?0x925f31:0x354350
  const black=lever?0x221e1a:0x0d1319,steel=lever?0xd2a368:0x61717b
  function face(c,z,...pts){
    color.setHex(c)
    for(const i of [0,1,2,0,2,3]){
      const [x,y,h=z]=pts[i]
      coords.push(x,-y,h)
      rgb.push(color.r,color.g,color.b)
    }
  }
  function plate(c,x,y,w,h,z){
    face(c,z,[x,y],[x+w,y],[x+w,y+h],[x,y+h])
  }
  // A rail on either side of the barrel leaves the middle and the ground
  // visible. Long rifles have their regular tube lowered out of this sight.
  const toe=mount==='tube'?376:mount==='pistol'?266:Math.max(233,bottom+42)
  for(const s of [-1,1]){
    const rail=(x1,x2,y,c,z)=>face(c,z,[x1*s,bottom+10],[x2*s,bottom+10],
      [(x2-9)*s,y],[(x1-9)*s,y])
    rail(17,40,toe,black,-3)
    rail(20,36,toe,edge,-2)
    rail(34,36,toe,side,-1)
    rail(20,22,toe-9,steel,-1)
    for(let i=0;i<3;i++)plate(black,s*(29-i)-5,bottom+38+i*6,10,3,.1)
  }
  face(black,0,[-69,bottom+3],[69,bottom+3],[46,bottom+30],[-46,bottom+30])
  face(side,1,[-62,bottom+5],[62,bottom+5],[45,bottom+26],[-45,bottom+26])
  face(edge,2,[-59,bottom+8],[59,bottom+8],[43,bottom+24],[-43,bottom+24])
  plate(black,-30,bottom+10,60,10,3)
  plate(steel,-23,bottom+11,46,1,4)
  plate(accent,-10,bottom+14,20,2.4,5)
  for(const s of [-1,1]){
    plate(black,s*41-4,bottom+12,8,7,3)
    plate(steel,s*41-2.5,bottom+15,5,1.4,4)
  }
  const closed=path[0].every((v,i)=>Math.abs(v-path.at(-1)[i])<.01)
  const rim=maxY>220?14:lever?10:8.5
  // Mitred joints follow the contour. The highlights and inner lip are
  // baked into the vertex colours, independent of the map's light level.
  const offset=path.map(([x,y],i)=>{
    const a=path[i-1]||(closed?path.at(-2):path[0])
    const b=path[i+1]||(closed?path[1]:path.at(-1))
    const nx=b[1]-a[1],ny=a[0]-b[0]
    const n=(nx*x+ny*y<0?-1:1)/Math.max(1e-6,Math.hypot(nx,ny))
    return (d,z)=>[x+nx*n*d,y+ny*n*d,z]
  })
  function band(from,to,a,b,c){
    for(let i=1;i<path.length;i++){
      const p=offset[i-1],q=offset[i]
      face(c,0,p(from,a),p(to,b),q(to,b),q(from,a))
    }
  }
  band(-1.2,0,-3,0,lever?0xffdda3:0x87a8ad)
  band(0,2,0,2,black)
  band(2,rim-2,2,2,edge)
  band(rim-2,rim,2,1,steel)
  band(rim,rim+1,1,0,black)
  if(!closed)for(const i of [0,path.length-1]){
    const p=offset[i],q=offset[i?i-1:1]
    const at=(d,f)=>p(d,3).map((v,j)=>v+(q(d,3)[j]-v)*f)
    face(accent,3,at(1,.15),at(rim-1,.15),at(rim-1,.38),at(1,.38))
  }
  if(lever||maxY>145)for(const s of [-1,1]){
    const x=Math.max(...path.map(p=>p[0]))
    plate(black,s*(x+rim+2)-5,-13,10,26,3)
    plate(side,s*(x+rim+2)-3,-10,6,20,4)
    plate(accent,s*(x+rim+2)-3,-2,6,4,5)
  }
  const geom=new THREE.BufferGeometry()
  geom.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))
  geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
  return geom
}

export function sightFrame(view){
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
  const cache=new Map()
  let frame,key
  function hide(){
    if(frame)frame.visible=false
  }
  function show(id,ads){
    if(ads<=.28){hide();return}
    const mount=view.current==='p9'?'pistol':(view.current==='cr7'||view.current==='sr50')?'tube':'rail'
    const wanted=id+'-'+mount
    if(key!==wanted){
      key=wanted
      if(!cache.has(key))cache.set(key,buildFrame(id,mount))
      if(!frame){
        frame=new THREE.Mesh(cache.get(key),material)
        frame.name='Optical housing'
        view.scene.add(frame)
      }else frame.geometry=cache.get(key)
    }
    const k=Math.min(1,(ads-.28)/.72),lower=(1-k)*(1-k)
    const distance=.065,unit=distance*Math.tan(view.camera.fov*Math.PI/360)/360
    frame.visible=true
    frame.position.set(unit*lower*221,-unit*lower*385,-distance)
    frame.scale.setScalar(unit*(1-lower*.71))
    frame.rotation.z=-lower*.18
  }
  return {show,hide,get visible(){return !!frame?.visible}}
}
