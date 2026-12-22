import * as T from 'three'
import {Batch,canvas,random,texture} from './geometry.js'

const tau=Math.PI*2
function basic(color,extra={}) {
  return new T.MeshBasicMaterial({color,toneMapped:false,...extra})
}
function piece(parent,shape,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(shape,material)
  mesh.position.set(x,y,z); parent.add(mesh)
  return mesh
}

function twilight(scene) {
  // A continuous sky wraps around the whole deck, including when the aim
  // crosses the edge of the lane. Draw distant cirrus into the texture once.
  const w=4096,h=1536,c=canvas(w,h),rng=random(531)
  const grad=c.createLinearGradient(0,0,0,h*.55)
  for(const [y,col] of [[0,'#0b172e'],[.38,'#173158'],[.57,'#345d88'],[.7,'#8a92ad'],
    [.79,'#eba58d'],[.865,'#ffd39b'],[.94,'#c58b7f'],[1,'#343951']])grad.addColorStop(y,col)
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  const x=w*.765,y=h*.438
  const sun=c.createRadialGradient(x,y,8,x,y,285)
  sun.addColorStop(0,'#ffecb8');sun.addColorStop(.27,'#ffaf6c8a');sun.addColorStop(1,'#ff7d4c00')
  c.fillStyle=sun;c.fillRect(0,0,w,h)
  c.fillStyle='#fff6ce';c.beginPath();c.ellipse(x,y,49,37,0,0,tau);c.fill()
  for(let i=0;i<840;i++){
    const X=rng()*w,Y=rng()*h*.4
    c.fillStyle='rgba(212,246,255,'+(.04+rng()*.6)+')';c.fillRect(X,Y,1.45,1.3)
  }
  for(let i=0;i<170;i++){
    const X=rng()*w,Y=(.33+rng()*.145)*h,s=12+rng()*130
    c.save();c.translate(X,Y);c.rotate(-.044)
    c.fillStyle=rng()<.55?'rgba(255,204,158,.28)':'rgba(255,246,206,.25)'
    c.beginPath();c.moveTo(-s,0);c.lineTo(-s*.32,-1);c.lineTo(0,-2-rng()*4)
    c.lineTo(s,0);c.lineTo(-s*.1,1+rng()*2);c.fill();c.restore()
  }
  const sky=piece(scene,new T.SphereGeometry(190,80,36).scale(-1,1,1),
    basic(0xffffff,{map:texture(c),depthWrite:false,fog:false}))
  sky.renderOrder=-10
}

function mountains(scene) {
  const rng=random(4709),rocks=new Batch(),trees=new Batch()
  for(const [z,h,gap,lit,dark,snow] of [
    [-99,40,15,0xb5878c,0x786a85,0xffd2b6],[-72,28,13,0x906879,0x4a526f,0xf4b08e],
    [-55,16,10,0x514869,0x293950,0x986775],[-38,8,6,0x273854,0x13263f,0x5a5367]]){
    for(let i=-16;i<=16;i++){
      const x=(i+rng()*.7)*gap, y=3+h*(.36+.62*rng())*(Math.abs(x)<12 ? .38 : 1)
      const p=[x,y,z],left=[x-gap*(1+rng()),-5,z+1],right=[x+gap*(1+rng()),-5,z+2]
      const base=[x+gap*(rng()-.44),-5,z+7]
      const mix=(a,s)=>p.map((v,k)=>v+(a[k]-v)*s)
      const sl=mix(left,.16+rng()*.21),sr=mix(right,.13+rng()*.24),sc=mix(base,.24+rng()*.22)
      const l=x>8?lit:dark,r=x>8?dark:lit
      rocks.face(left,base,sc,sl,l,.48); rocks.face(base,right,sr,sc,r,.44)
      rocks.tri(p,sl,sc,x>8?snow:l,.94); rocks.tri(p,sc,sr,x>8?r:snow,.91)
      const mid=mix(base,.51)
      rocks.tri(sl,mid,sc,l,.75);rocks.tri(sc,mid,sr,r,.81)
    }
  }
  for(let i=0;i<530;i++){
    const x=(rng()-.5)*153,z=-30-rng()*15
    const h=1.6+rng()*4+Math.min(5,Math.abs(x-9)*.14),y=-1+rng()*1.8
    const color=z<-39?0x324059:0x172e43
    for(let j=0;j<3;j++){
      const r=h*(.19-.035*j),low=y+h*.21*j
      trees.tri([x-r,low,z],[x+r,low,z],[x,low+h*(.69-.05*j),z],color,.65)
    }
  }
  for(const b of [rocks,trees])b.mesh(scene,basic(0xffffff,{vertexColors:true,side:T.DoubleSide}))
}

function platform(scene) {
  const alloy=new Batch(),glow=new Batch(),black=0x152535,gray=0x506375,amber=0xff9145
  const deck=canvas(2048,2048),grad=deck.createLinearGradient(0,0,0,2048)
  grad.addColorStop(0,'#697080');grad.addColorStop(.45,'#344452');grad.addColorStop(1,'#1c2e40')
  deck.fillStyle=grad;deck.fillRect(0,0,2048,2048)
  for(let i=0;i<16;i++)for(let j=0;j<16;j++){
    const x=i*128,z=j*128
    deck.strokeStyle='#18233898';deck.lineWidth=2;deck.strokeRect(x,z,128,128)
    deck.strokeStyle='#b3dfed25';deck.lineWidth=1;deck.strokeRect(x+2,z+2,124,124)
    deck.fillStyle='#091d3188'
    for(const k of [6,122])for(const l of [6,122])deck.fillRect(x+k,z+l,1.8,1.8)
  }
  const shine=deck.createRadialGradient(1110,0,3,1110,0,930)
  shine.addColorStop(0,'#ffbd959a');shine.addColorStop(1,'#ffcf8c00')
  deck.fillStyle=shine;deck.fillRect(0,0,2048,2048)
  deck.fillStyle='#ffefd0ba'
  for(const j of [419,627,854,1194,1421,1629]){
    deck.fillRect(j,128,3,1920)
    for(let k=0;k<48;k++)deck.fillRect(j-5,178+42*k,k%5?12:23,2)
  }
  for(let k=0;k<8;k++){
    deck.fillStyle=k%2?'#85f8ed94':'#ddecf06d';deck.fillRect(862,256*k+187,324,3)
    deck.font='italic bold 19px Arial';deck.fillText(String(80-k*10).padStart(2,'0'),870,256*k+181)
  }
  const floor=piece(scene,new T.PlaneGeometry(72,72),basic(0xffffff,{map:texture(deck)}),0,0,9)
  floor.rotation.x=-Math.PI/2
  for(const side of [-1,1]){
    for(let i=0;i<10;i++){
      const z=-24+i*5.5,x=side*18
      alloy.box(x,.55,z,1.2,1.1,5.45,gray,.4)
      alloy.box(x,1.14,z,1.3,.13,5.45,black)
      glow.box(x,1.22,z,1.18,.03,4.5,i%3?0x80e4e8:amber)
    }
    for(const [dx,z,h] of [[15,-16,11],[23,-24,14],[16,-3,8]]){
      const x=side*dx
      alloy.box(x,h/2,z,.58,h,.68,gray,.46)
      alloy.box(x+side*.22,h/2,z,.65,h,.35,black)
      alloy.box(x,h-.35,z,.96,.62,1.03,black)
      glow.box(x,h,z,.18,.3,.18,amber)
      glow.box(x-side*.32,h-.82,z+.33,.088,1.37,.06,0xccfeff)
      alloy.beam([x,1,z],[x+side*1.8,1,z+2],.28,0x36425a)
      alloy.beam([x,5,z],[x+side*1.8,1,z+2],.22,black)
      for(const offset of [0,.55]){
        const pos=t=>[x+side*16*t,h-1-4*Math.sin(Math.PI*t)+offset,z-12*t]
        for(let j=0;j<12;j++)alloy.beam(pos(j/12),pos((j+1)/12),.033,black)
      }
    }
  }
  for(let i=-8;i<=8;i++){
    const x=i*3.8
    alloy.box(x,.53,-24,3.78,1.06,1.6,i%4?0x697d86:0xdf7045,.35)
    alloy.box(x,1.12,-24,3.78,.14,1.8,black)
    glow.box(x,1.2,-23.34,3.68,.03,.12,i%4?0x83dce2:amber)
    alloy.box(x,1.9,-24,.11,1.5,.11,black)
    for(const y of [2.1,2.6])alloy.box(x,y,-24,3.8,.06,.06,black)
    for(let j=0;j<8;j++)alloy.box(x-.8+.2*j,.62,-23.18,.098,.28,.04,black)
  }
  alloy.mesh(scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  glow.mesh(scene,basic(0xffffff,{vertexColors:true}))
}

// Reuse an independent copy of the player's local character on the deck.
// It has no tactics, collision, score or connection to live combat actors.
function base(scene){
  const g=new T.Group()
  scene.add(g)
  const finish=color=>new T.MeshStandardMaterial({color,metalness:.32,roughness:.46})
  piece(g,new T.CylinderGeometry(2.62,2.78,.21,64),finish(0x152c40),0,.098,0)
  const inset=piece(g,new T.CircleGeometry(2.37,64),finish(0x425969),0,.208,0)
  inset.rotation.x=-Math.PI/2
  const shade=canvas(128,128),contact=shade.createRadialGradient(64,64,8,64,64,64)
  contact.addColorStop(0,'#020812d6');contact.addColorStop(.52,'#040a184e');contact.addColorStop(1,'#040a1800')
  shade.fillStyle=contact;shade.fillRect(0,0,128,128)
  const pad=piece(g,new T.PlaneGeometry(3.2,2.7),
    basic(0xffffff,{map:texture(shade),transparent:true,depthWrite:false}),0,.214,.1)
  pad.rotation.x=-Math.PI/2
  for(const [radius,color,thickness] of [[2.53,0x8effed,.022],[2.16,0x90a3ac,.012]]){
    const rim=piece(g,new T.TorusGeometry(radius,thickness,6,96),basic(color),0,.212,0)
    rim.rotation.x=-Math.PI/2
  }
  const lit=new Batch()
  for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
    for(let i=-6;i<7;i++){
      const v=a+i*.039
      const p=r=>[r*Math.cos(v),.224,r*Math.sin(v)]
      lit.beam(p(i?2.28:2.21),p(2.45),.021,i?0xceeaff:0xff9852,4)
    }
  }
  lit.mesh(g,basic(0xffffff,{vertexColors:true}))
  return g
}

export class Studio {
  constructor(game){
    const scene=this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(54,16/9,.04,260)
    this.camera.rotation.order='YXZ'
    scene.background=new T.Color(0x13263f)
    scene.fog=new T.FogExp2(0x887585,.0052)
    scene.add(new T.HemisphereLight(0xddebff,0xbca4bd,1.47))
    for(const [x,y,z,col,n] of [[-4,6,3,0xffebcf,2.56],[-4,4,-5,0xff8649,3],[2,-1,1,0x78ddff,1.12]]){
      const lamp=new T.DirectionalLight(col,n)
      lamp.position.set(x,y,z);scene.add(lamp)
    }
    twilight(scene);mountains(scene);platform(scene)
    this.stage=base(scene)
    // A soft key and a grazing rim only reach the operator platform.
    const key=new T.PointLight(0xdeefff,64,9,2)
    key.position.set(-2.5,5.7,3.2)
    const rim=new T.PointLight(0x79e5ff,90,8,2)
    rim.position.set(2.4,3.5,-1.9)
    this.stage.add(key,rim)
    this.actor=game._makeWorldBot(0,false)
    this.stage.add(this.actor.group)
    this.actor.group.position.set(0,.22,0)
    this.actor.group.scale.setScalar(3.54)
    this.actor.group.visible=true
    this.actor.model.visible=true
    this.actor.model.rotation.y=Math.PI-.83
    this.last=0
  }
  load(weapon){
    if(weapon===this.weapon)return
    this.actor.setWeaponModel(weapon)
    this.weapon=weapon
  }
  draw(g){
    const c=this.camera,time=g._time,aspect=g._viewWidth/g._viewHeight
    const narrow=g._viewWidth<=630 && aspect<=1
    if(c.aspect!==aspect){
      c.aspect=aspect;c.updateProjectionMatrix()
    }
    c.position.set(0,narrow?2.25:4.85,0)
    c.rotation.set(narrow?-.158:-.121,-.031,0)
    const z=narrow?17.2:12.25
    this.stage.position.set(narrow?.5:Math.max(3.38,aspect*z*.2+.32),0,-z)
    const b=this.actor
    const outfit=g.outfitOf()
    if(b.outfitId!==outfit)b.applyOutfit(outfit)
    b.model.rotation.y=Math.PI+(narrow?.83:.68)+Math.sin(time*.46)*.09
    b.applyLocomotion(Math.min(.05,time-this.last),{speed:0,pitch:-.024+.017*Math.sin(time*2.02)})
    b._updateArmIK()
    this.last=time
    g.renderer.clear()
    g.renderer.render(this.scene,c)
  }
}
