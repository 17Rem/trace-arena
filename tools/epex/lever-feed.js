import * as THREE from 'three'

// Kept out of the static gun batch. The casing, copper tip and rim move
// together relative to the receiver, independently of the support wrist.
function makeRound(model){
  const round=new THREE.Group()
  // A recessed receiver plate gives the nose a visible destination.
  const gate=new THREE.Mesh(new THREE.BoxGeometry(.002,.013,.073),
    new THREE.MeshStandardMaterial({color:0x121818,metalness:.43,roughness:.46}))
  gate.position.set(-.029,0,-.002)
  model.add(gate)
  const brass=new THREE.MeshStandardMaterial({color:0xffc560,roughness:.26,metalness:.52,emissive:0x5b3006})
  const copper=new THREE.MeshStandardMaterial({color:0xd87944,roughness:.36,metalness:.42})
  function piece(radius,front,length,z,material){
    const part=new THREE.Mesh(new THREE.CylinderGeometry(radius,front,length,12),material)
    part.rotation.x=Math.PI/2
    part.position.z=z
    round.add(part)
  }
  piece(.007,.0068,.032,0,brass)
  piece(.0078,.0078,.002,.018,brass)
  piece(.005,.0015,.015,-.023,copper)
  piece(.003,.003,.001,.019,copper)
  model.add(round)
  return round
}

function ease(t){
  t=Math.min(1,Math.max(0,t))
  return t*t*(3-2*t)
}

export function feedLever(view,model,state,hand){
  const lever=model.userData.lever
  if(!lever)return
  if(!state.reloading||state.viewShell==null){
    if(lever.round)lever.round.visible=false
    return
  }
  const round=lever.round??=makeRound(model)
  const t=state.viewShell/.74
  const lift=state.firstShell?ease(t/.33):1
  const grip=ease(t/.21),reach=ease((t-.16)/.5),push=ease((t-.64)/.36)
  // Roll the loading gate towards the eye and keep it just below the target.
  // Recoil, FOV and the world camera are not involved.
  view._pos.x-=.019*lift
  view._pos.y+=.053*lift
  view._pos.z-=.054*lift
  view._baseEuler.y+=.29*lift
  view._baseEuler.z-=(.59+.052*push)*lift
  view._baseEuler.x+=.046*lift
  view._reloadGripK=lift
  round.position.set(-.135+.088*reach+.024*push,-.14+.139*reach,
    .112-.081*reach-.044*push)
  round.rotation.set(.11*(1-reach),.15-.36*reach,0)
  round.visible=t>.18 && push<.97
  if(!hand)return
  if(t<.21){
    if(state.firstShell && model.userData.handLBase)hand.position.copy(model.userData.handLBase)
    else hand.position.set(-.065,-.024,.044)
    hand.position.x+=(-.155-hand.position.x)*grip
    hand.position.y+=(-.164-hand.position.y)*grip
    hand.position.z+=(.142-hand.position.z)*grip
  }else hand.position.set(round.position.x-.020-.005*reach-.016*push,round.position.y-.024-.003*reach,
      round.position.z+.030+.024*push)
}
