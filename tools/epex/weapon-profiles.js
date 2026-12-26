import * as T from 'three'

export const palettes={
  // main shell, guard plate, trim, pilot lights
  vx9:  [0x5b7380,0xe0e7e4,0x149daf,0x6cfff4],
  tr9:  [0x1a435a,0x9cc9d4,0xf09739,0x51faff],
  kx4:  [0x334770,0x9daec2,0x4591ed,0x79eaff],
  rk9:  [0x66403b,0xbc6043,0xc88a53,0xff9863],
  p9:   [0x394150,0xb0b9c4,0xc58b45,0xffcf62],
  sg12: [0x505460,0xeb662f,0xf7a632,0xffd871],
  sr50: [0x566270,0xdad6c4,0xa68a41,0xffde85],
  cr7:  [0x41385b,0x998dc1,0x9764d1,0x67fcff]
}

export const duelPalettes={
  kx4: [0x1d4054,0xd4e9e9,0xf28e57,0x62fbea],
  p9:  [0x402926,0xc67641,0xeaba66,0xffc576],
  sr50:[0x23283f,0x77659d,0xbab8ff,0x53e6ff],
  rk9: [0x284443,0xeee1bd,0xe5ad60,0xffda91]
}

// A single vertex-coloured mesh per held world weapon. Unlit actor colours
// and a shared geometry keep silhouettes readable and inexpensive at range.
// The origin is the trigger hand. The same lengths drive IK and muzzle FX.
const specs={
  vx9:[.424,.27],tr9:[.382,.26],kx4:[.628,.44],rk9:[.436,.264],
  p9:[.255,.20],sg12:[.540,.18],sr50:[.655,.34],cr7:[.68,.40],kn:[.3,.18]
}
const cache=new Map()
const cube=new T.BoxGeometry()
const round=new T.CylinderGeometry(.5,.5,1,10,1).rotateX(Math.PI/2)
const across=new T.CylinderGeometry(.5,.5,1,12,1).rotateZ(Math.PI/2)

export function carryModel(id,duel=false){
  if(!specs[id])id='vx9'
  duel=!!(duel&&duelPalettes[id])
  const key=(duel?'duel-':'')+id
  if(cache.has(key))return cache.get(key)
  const [length,front]=duel&&id==='rk9'?[.584,.349]:specs[id]
  const [body,panel,trim,light]=(duel?duelPalettes[id]:palettes[id])||palettes.sr50
  const dark=0x283343,black=0x141d2b,steel=0x7f8d9c
  const pos=[],color=[],pt=new T.Vector3(),tone=new T.Color()
  function part(ink,x,y,z,w,h,d,geo=cube,angle=0){
    const cos=Math.cos(angle),sin=Math.sin(angle)
    tone.setHex(ink)
    for(let i=0;i<geo.index.count;i++){
      pt.fromBufferAttribute(geo.attributes.position,geo.index.getX(i))
      pos.push(x+pt.x*w,y+pt.y*h*cos-pt.z*d*sin,z+pt.y*h*sin+pt.z*d*cos)
      color.push(tone.r,tone.g,tone.b)
    }
  }
  let reach=-Math.max(.17,front*.76)
  if(id==='kn'){
    part(black,0,-.07,0,.044,.165,.044)
    part(dark,0,.012,0,.054,.026,.124)
    part(0xd9f77b,0,.217,0,.023,.39,.055)
  }else{
    part(black,0,-.075,.006,.047,.14,.068,cube,-.19)
    if(id==='p9'){
      part(body,0,.002,-.075,.055,.072,.218)
      part(panel,0,.016,-.17,.063,.061,.141)
      part(dark,0,.015,-.212,.042,.042,.086,round)
      part(steel,0,0,-.046,.093,.093,.072,round)
      part(trim,0,0,-.023,.096,.096,.014,round)
      part(dark,0,.047,-.024,.057,.014,.05)
      if(!duel)for(const side of [-1,1]){
        part(dark,side*.031,.07,-.024,.005,.04,.011)
        part(trim,side*.031,.059,-.024,.006,.011,.012)
      }
      reach=-.055
    }else{
      if(id!=='sg12'){
        part(id==='vx9'?steel:body,0,0,.096,.053,id==='vx9'?.022:.071,.172)
        part(black,0,-.024,.18,.061,.117,.024)
      }
      part(body,0,0,-(front-.044)*.5,.077,.086,front+.044)
      part(panel,0,.015,-front*.75,.082,.049,front*.51)
      part(trim,0,.021,-front*.32,.083,.013,front*.31)
      part(dark,0,.009,-(length+front)*.5,.035,.035,length-front,round)
      part(black,0,.009,-length+.03,.049,.049,.06,round)
      if(id==='tr9'){
        part(black,0,-.093,-.098,.047,.138,.067,cube,.10)
        part(panel,0,-.117,-.101,.05,.058,.056,cube,.10)
        part(light,0,-.116,-.101,.052,.041,.024,cube,.10)
        for(const s of [-1,1]){
          part(dark,s*.04,.009,-.203,.013,.052,.133)
          part(light,s*.047,.014,-.206,.006,.011,.122)
        }
        reach=-.207
      }else if(id==='sg12'){
        part(steel,0,-.023,-.326,.033,.033,.321,round)
        part(panel,0,-.034,-.322,.067,.061,.128)
        for(let i=0;i<4;i++){
          part(trim,0,.003,-.063-.021*i,.105,.063,.016)
          part(body,0,.003,-.063-.021*i,.107,.019,.017)
        }
        reach=-.316
      }else if(duel&&id==='rk9'){
        part(steel,0,-.019,-.377,.022,.022,.249,round)
        part(trim,0,.009,-.415,.04,.04,.014,round)
        part(panel,0,-.013,.112,.061,.064,.134,cube,.19)
        part(trim,0,-.049,-.044,.021,.067,.013,cube,.35)
        part(trim,0,-.087,.006,.023,.014,.114,cube,.25)
        part(trim,0,-.084,.062,.022,.042,.015,cube,-.36)
        reach=-.265
      }else if(id==='rk9'){
        part(black,0,-.063,-.113,.055,.14,.073,cube,.16)
        part(dark,0,-.143,-.149,.057,.084,.082,cube,.48)
        part(trim,0,-.179,-.168,.058,.013,.084,cube,.48)
      }else{
        const h=id==='vx9'?.16:id==='sr50'?.089:.126
        const w=id==='cr7'?.071:.047
        part(dark,0,-.033-h*.42,-.112,w,h,id==='vx9'?.047:.079,cube,.12)
        part(id==='cr7'?light:trim,0,-.033-h*.78,-.118,w+.004,.012,.078)
      }
      if(id==='sr50'||id==='cr7'){
        part(dark,0,.044,-.104,.037,.055,.111)
        part(black,0,.089,-.106,.065,.065,.205,round)
        part(trim,0,.089,-.036,.076,.076,.014,round)
        part(steel,0,.089,-.204,.079,.079,.019,round)
        if(id==='cr7')for(const s of [-1,1]){
          part(body,.03*s,.008,-.526,.021,.064,.293)
          part(light,.03*s,.038,-.524,.014,.009,.253)
          part(panel,.03*s,.009,-.627,.026,.061,.087)
        }
      }else{
        part(dark,0,.056,-.081,.054,.034,.054)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geometry.computeVertexNormals()
  geometry.userData.shared=true
  const data={geometry,length,reach}
  cache.set(key,data)
  return data
}
