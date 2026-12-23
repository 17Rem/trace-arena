import * as T from 'three'

const lifetime=.30
const corners=[0,-1,1,-1,1,1,0,-1,1,1,0,1]

// Clip against the camera near plane before expanding the beam in screen
// space. This keeps a shot passing the viewer from turning into a full-screen
// flash. The GPU still depth-tests the whole ribbon against the world.
const vertexShader=`
  attribute vec3 finish;
  attribute float energy;
  uniform vec2 viewportPx;
  varying vec3 fade;
  void main(){
    vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(finish,1.);
    float na=a.z+a.w, nb=b.z+b.w;
    if(na<=0. && nb<=0.){
      gl_Position=vec4(0.,0.,2.,1.);
      fade=vec3(0.);
      return;
    }
    if(na<0.)a=mix(a,b,na/(na-nb));
    if(nb<0.)b=mix(b,a,nb/(nb-na));
    vec2 delta=(b.xy/b.w-a.xy/a.w)*viewportPx;
    vec2 normal=vec2(-delta.y,delta.x)/max(length(delta),.0001);
    float radius=clamp(viewportPx.y/720.,.77,2.2)*(3.3+2.*abs(energy));
    vec4 clip=mix(a,b,uv.x);
    clip.xy+=normal*uv.y*radius*2.*clip.w/viewportPx;
    gl_Position=clip;
    fade=vec3(uv.x*clip.w,uv.y,energy);
  }
`
const fragmentShader=`
  varying vec3 fade;
  void main(){
    float lengthK=fade.x*gl_FragCoord.w;
    float widthK=abs(fade.y);
    float core=1.-smoothstep(.045,.235,widthK);
    float glow=1.-smoothstep(.0,1.,widthK);
    float edge=smoothstep(0.,.065,lengthK)*(1.-smoothstep(.96,1.,lengthK));
    vec3 tint=fade.z>0.?vec3(.045,.86,1.):vec3(1.,.11,.035);
    vec3 color=mix(tint,vec3(1.),core*.94);
    gl_FragColor=vec4(color,abs(fade.z)*edge*(.66*core+.34*glow*glow));
    #include <colorspace_fragment>
  }
`

export class SniperTrails{
  constructor(scene){
    const capacity=16
    this.pool=Array.from({length:capacity},()=>({from:new T.Vector3(),to:new T.Vector3()}))
    this.active=[]
    const geo=new T.BufferGeometry()
    const attr=(name,n)=>{
      const buf=new T.BufferAttribute(new Float32Array(capacity*6*n),n)
      geo.setAttribute(name,buf)
      return buf.setUsage(T.DynamicDrawUsage)
    }
    this.from=attr('position',3)
    this.to=attr('finish',3)
    this.alpha=attr('energy',1)
    const uv=attr('uv',2)
    for(let i=0;i<capacity;i++)uv.array.set(corners,i*12)
    const viewportPx=new T.Vector2()
    const mat=new T.ShaderMaterial({
      uniforms:{viewportPx:{value:viewportPx}},
      vertexShader,fragmentShader,transparent:true,depthWrite:false,toneMapped:false
    })
    this.mesh=new T.Mesh(geo,mat)
    this.mesh.name='Sniper trails'
    this.mesh.visible=this.mesh.frustumCulled=false
    this.mesh.onBeforeRender=renderer=>renderer.getDrawingBufferSize(viewportPx)
    this.mesh.renderOrder=-1
    scene.add(this.mesh)
  }

  add(start,end,viewCamera=null){
    if(!start || !end || start.distanceToSquared(end)<.001)return
    const shot=this.pool.pop() || this.active.shift()
    shot.from.copy(start)
    shot.to.copy(end)
    shot.life=lifetime
    shot.side=viewCamera?1:-1
    if(viewCamera){
      // Keep the muzzle streak clear of the scope's dashed vertical ticks.
      // Only the visual near point moves. The hit endpoint stays in world space.
      const a=shot.from.project(viewCamera)
      if(Math.abs(a.x)<.065)a.x=.065
      a.y=Math.min(a.y,-.44)
      a.unproject(viewCamera)
    }
    this.active.push(shot)
    this.dirty=true
  }

  update(dt){
    if(!this.active.length)return
    let n=0
    for(const s of this.active){
      s.life-=dt
      if(s.life>0)this.active[n++]=s
      else this.pool.push(s)
    }
    this.active.length=n
    this.dirty=true
  }

  flush(){
    if(!this.dirty)return
    let i=0
    for(const s of this.active){
      const t=Math.min(1,s.life/(lifetime-.065))
      const energy=s.side*t*t*(3-2*t)
      for(let k=0;k<6;k++){
        this.from.setXYZ(i,s.from.x,s.from.y,s.from.z)
        this.to.setXYZ(i,s.to.x,s.to.y,s.to.z)
        this.alpha.setX(i++,energy)
      }
    }
    this.mesh.visible=i>0
    this.mesh.geometry.setDrawRange(0,i)
    if(i)this.from.needsUpdate=this.to.needsUpdate=this.alpha.needsUpdate=true
    this.dirty=false
  }

  clear(){
    this.pool.push(...this.active)
    this.active.length=0
    this.dirty=true
    this.flush()
  }
}
