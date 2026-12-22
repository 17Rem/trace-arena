import * as T from 'three'

const neutral = { fog:0xbcd6e4,density:.0085, sun:0xffdfb4, power:3.2, skyLight:0xc1dbea, bounce:0x46504f, fill:0x97bed9 }
export const climates = {
  arena:{
    fog:0x514981,density:.011,sun:0xffb0c2,power:2.15,skyLight:0xaebfff,bounce:0x6961a7,fill:0x8fbcfb,
    sky:0x10122f,mid:0x302867,horizon:0xfe8a92,cloud:0x944c99,sunAngle:.115,
    pavement:'#5f6487',stripe:'#fabe58',ink:'#172344',shell:'#404874',metal:'#b6c6eb',lit:'#70fff8',hot:'#ff64a6',
    tones:['#307da7','#b4457d','#494e8b']
  },
  forts:{
    fog:0xb0e1f1,density:.0075,sun:0xffebc6,power:3.25,skyLight:0xbfddff,bounce:0xac947d,fill:0x93b5dc,
    sky:0x0766c0,mid:0x2aa8eb,horizon:0xd9f2ff,cloud:0xffffff,sunAngle:.51,
    pavement:'#d5be9e',stripe:'#418da5',ink:'#1e4c7e',shell:'#ebe4ce',metal:'#d5b997',lit:'#c1f6fa',hot:'#f99553',
    tones:['#efe9db','#ecd0ae','#ccdfe1']
  },
  quay: {
    fog:0xb48aa9, density:.011, sun:0xff9565, power:2.6, skyLight:0x95bbf8, bounce:0x6e7696, fill:0x8dcbff,
    sky:0x20254f,mid:0x85538d,horizon:0xff986a,cloud:0xffbd95, sunAngle:.18,
    pavement:'#495066',stripe:'#ffb340', ink:'#171f36',shell:'#4a5976',metal:'#909eba',lit:'#65fff6',hot:'#ffad48',
    tones:['#56688c','#d95228','#147d8d','#885395']
  },
  court: {
    fog:0xffd7ae, density:.010, sun:0xffd393, power:3.75, skyLight:0xa4ccec, bounce:0x99735a, fill:0x9bbcd7,
    sky:0x247ab6,mid:0x57b7d6,horizon:0xffddb0,cloud:0xfff4e4,sunAngle:.6,
    pavement:'#c6a079',stripe:'#087978',ink:'#533737',shell:'#ba6743',metal:'#dfaf79',lit:'#4bfedb',hot:'#ffca63',
    tones:['#c47a4b','#df9968','#9e563f','#906149']
  },
  polar: {
    fog:0xc5e6f2, density:.0095, sun:0xfff6dd, power:3.1, skyLight:0xb6e0fc,bounce:0x809db6, fill:0xbddeff,
    sky:0x154782,mid:0x64b8e4,horizon:0xe2fcff,cloud:0xffffff,sunAngle:.36,
    pavement:'#aabac5',stripe:'#f08c16',ink:'#213452',shell:'#698aa1',metal:'#cadae1',lit:'#86fcff',hot:'#ff8e32',
    tones:['#7994aa','#376789','#e27526','#4d9eab']
  },
  ridge: {
    fog:0xb9dfd5, density:.010, sun:0xffdfab, power:3.4, skyLight:0xc2e2ff,bounce:0x657568, fill:0x92c7ed,
    sky:0x2473b0,mid:0x6bcfdc,horizon:0xffeac6,cloud:0xfffbde,sunAngle:.44,
    pavement:'#8f9b9a',stripe:'#f4ce54',ink:'#20393d',shell:'#557472',metal:'#dad9c2',lit:'#9dfdf1',hot:'#ffda65',
    tones:['#498272','#238977','#c99543','#8ab052']
  }
}

export function illuminate(game,id) {
  const p=climates[id] || neutral
  game.scene.fog = new T.FogExp2(p.fog,p.density)
  game.scene.background.setHex(p.fog)
  game.world.sky?.material.uniforms.uFog.value.setHex(p.fog)
  game.hemi.color.setHex(p.skyLight)
  game.hemi.groundColor.setHex(p.bounce)
  game.hemi.intensity=id==='quay'?2.05:2.35
  game.sun.color.setHex(p.sun)
  game.sun.intensity=p.power
  game.sun.position.set(20,22,14)
  game.fill.color.setHex(p.fill)
  game.fill.intensity=1.2
  game.amb.intensity=.52
}

// A gradient, two octaves of wind-driven clouds and a sun disc. No remote HDRI.
export function skyDome(group,palette) {
  const uniforms={
    uFog:{value:new T.Color(palette.fog)},uClouds:{value:true},uTime:{value:0},
    uSun:{value:new T.Vector3(1,palette.sunAngle,.7).normalize()}
  }
  for(const name of ['sky','mid','horizon','cloud']) uniforms[name+'Color']={value:new T.Color(palette[name])}
  const mat=new T.ShaderMaterial({
    depthWrite:false, side:T.BackSide, uniforms, toneMapped:false,
    vertexShader:`
      varying vec3 v;
      void main() {
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 v;
      uniform vec3 skyColor,midColor,horizonColor,cloudColor,uFog,uSun;
      uniform bool uClouds;
      uniform float uTime;
      float hash(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(v);
        float h=max(d.y,0.);
        vec3 color=mix(horizonColor,midColor,smoothstep(.0,.30,h));
        color=mix(color,skyColor,smoothstep(.15,.84,h));
        float sun=max(0.,dot(d,uSun));
        color+=cloudColor*(.52*pow(sun,18.)+.83*pow(sun,160.));
        if (uClouds && h>.02) {
          vec2 uv=d.xz*vec2(1.8,3.6)/(.15+h)+vec2(uTime*.009,0.);
          float n=noise(uv)*.60+noise(uv*2.42)*.26+noise(uv*5.5)*.14;
          color=mix(color,cloudColor,smoothstep(.55,.78,n)*.64*smoothstep(.025,.14,h));
        }
        color=mix(color,vec3(1.,.97,.84),smoothstep(.99865,.99885,sun));
        gl_FragColor=vec4(mix(uFog,color,smoothstep(-.07,.054,d.y)),1.);
        #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(295,32,20),mat)
  sky.renderOrder=-50
  sky.frustumCulled=false
  group.add(sky)
  return sky
}
