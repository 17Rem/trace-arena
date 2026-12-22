import * as THREE from 'three'

// These six coatings share their textures, UVs and rendering mode. Only the
// parameters below differ. Keep the shader and geometry shared across guns,
// with a private palette per instance so previews cannot recolor the player.
function surfaceMaterial(paints) {
  const material=paints[0].clone()
  const count=paints.length
  const colors=new Float32Array(3*count), glow=new Float32Array(3*count)
  const finish=new Float32Array(4*count)
  function sync() {
    paints.forEach((p,i)=>{
      p.color.toArray(colors,3*i)
      const a=p.emissiveIntensity
      glow[3*i]=p.emissive.r*a
      glow[3*i+1]=p.emissive.g*a
      glow[3*i+2]=p.emissive.b*a
      finish.set([p.roughness,p.metalness,p.bumpScale,p.envMapIntensity],4*i)
    })
  }
  sync()
  material.trApplyPalette=apply=>{
    paints.forEach(apply)
    sync()
    material.needsUpdate=true
  }
  material.customProgramCacheKey=()=> 'trace-coatings-'+count
  material.onBeforeCompile=shader=>{
    shader.uniforms.trColors={value:colors}
    shader.uniforms.trGlows={value:glow}
    shader.uniforms.trFinishes={value:finish}
    const outputs=`flat varying vec3 trColor;
flat varying vec3 trGlow;
flat varying vec4 trFinish;
`
    shader.vertexShader=outputs+`attribute float trSlot;
uniform vec3 trColors[${count}];
uniform vec3 trGlows[${count}];
uniform vec4 trFinishes[${count}];
`+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    int slot=int(trSlot);
    trColor=trColors[slot];
    trGlow=trGlows[slot];
    trFinish=trFinishes[slot];`)
    const chunk=THREE.ShaderChunk
    shader.fragmentShader=outputs+shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=trColor;')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance=trGlow;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=trFinish.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=trFinish.y;')
      .replace('#include <bumpmap_pars_fragment>',chunk.bumpmap_pars_fragment.replaceAll('bumpScale *','trFinish.z *'))
      .replace('#include <envmap_physical_pars_fragment>',chunk.envmap_physical_pars_fragment.replaceAll('envMapIntensity','trFinish.w'))
  }
  return material
}

export function groupSurfaces(k) {
  const paints=[k.body,k.black,k.steel,k.dark,k.shell,k.trim]
  const material=surfaceMaterial(paints)
  // Batch siblings only. A magazine, slide or rotating cylinder must retain
  // its own transform and visibility. Optics and pulsing lights stay separate.
  const parents=[]
  k.g.traverse(node=>{if(node.isGroup)parents.push(node)})
  parents.forEach((parent,i)=>{
    const parts=parent.children.filter(p=>p.isMesh && p.visible && !p.children.length &&
      p!==k.g.userData.boltKnob && paints.includes(p.material))
    const key=k.id+'@group'+i
    if(parts.length>1) {
      const geometry=k.api.cachedGeo(key,()=>{
        const result=k.api.mergeParts(parts)
        const slots=new Uint8Array(result.attributes.position.count)
        let start=0
        for(const part of parts) {
          const end=start+part.geometry.attributes.position.count
          slots.fill(paints.indexOf(part.material),start,end)
          start=end
        }
        result.setAttribute('trSlot',new THREE.BufferAttribute(slots,1))
        return result
      })
      parent.remove(...parts)
      parent.add(new THREE.Mesh(geometry,material))
      for(const part of parts)if(!part.geometry.userData.shared)part.geometry.dispose()
    }
    if(parent!==k.g)k.api.batchGunMeshes(key,parent)
  })
}
