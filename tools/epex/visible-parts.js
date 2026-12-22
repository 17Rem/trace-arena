import {Object3D} from 'three'

// Only install on optional visual subtrees. Visibility is checked before the
// normal recursive walk. Once visible again they use the current parent matrix.
// Explicit getWorldPosition()/updateWorldMatrix() lookups remain untouched.
function visibleMatrix(force) {
  if(this.visible)Object3D.prototype.updateMatrixWorld.call(this,force)
}
export function skipHiddenParts(root) {
  if(root.updateMatrixWorld===Object3D.prototype.updateMatrixWorld)
    root.updateMatrixWorld=visibleMatrix
}

export function visualPool(scene,Effects) {
  const begin=scene.children.length
  const effects=new Effects(scene)
  for(let i=begin;i<scene.children.length;i++){
    const node=scene.children[i]
    if(!node.visible)skipHiddenParts(node)
  }
  return effects
}
