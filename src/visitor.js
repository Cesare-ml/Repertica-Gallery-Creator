// SPDX-License-Identifier: MIT
// Original preview mannequin; no private avatar assets.
import * as T from 'three';
import {VISITOR} from './navigation.mjs';
export function createVisitor(){
  const root=new T.Group(),body=new T.Group();root.name='creator-visitor';root.add(body);
  const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.85});
  const fabric=mat(0x526274),pants=mat(0x30343a),skin=mat(0xc69b7a),hair=mat(0x30271f),shoes=mat(0x22252a);
  function mesh(parent,g,m,x,y,z){const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a;}
  mesh(body,new T.CapsuleGeometry(.21,.36,6,12),fabric,0,1.15,0);
  mesh(body,new T.SphereGeometry(.135,20,12),skin,0,1.59,0);
  const cap=mesh(body,new T.SphereGeometry(.14,20,12),hair,0,1.66,-.015);cap.scale.set(1,.63,1);
  mesh(body,new T.SphereGeometry(.035,10,8),skin,0,1.58,.126);
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const leg=new T.Group();leg.position.set(side*.105,.78,0);body.add(leg);
    mesh(leg,new T.CapsuleGeometry(.077,.52,5,10),pants,0,-.34,0);
    mesh(leg,new T.BoxGeometry(.15,.10,.25),shoes,0,-.72,.043);legs.push(leg);
    const arm=new T.Group();arm.position.set(side*.25,1.36,0);body.add(arm);
    mesh(arm,new T.CapsuleGeometry(.055,.36,5,10),fabric,0,-.23,0);
    mesh(arm,new T.SphereGeometry(.057,10,8),skin,0,-.46,0);arms.push(arm);
  }
  const shadow=mesh(root,new T.CircleGeometry(.29,32),new T.MeshBasicMaterial({color:0x231d18,transparent:true,opacity:.18,depthWrite:false}),0,.006,0);shadow.rotation.x=-Math.PI/2;
  const bounds=new T.Box3().setFromObject(body),height=bounds.max.y-bounds.min.y;
  body.position.y=-bounds.min.y*VISITOR.height/height;body.scale.setScalar(VISITOR.height/height);
  const ground=body.position.y;let phase=0,seated=false,seatHeight=.48;
  function update(dx,dz,dt){
    if(seated){body.position.y=ground+seatHeight-.76*body.scale.y;for(let i=0;i<2;i++){legs[i].rotation.x=-Math.PI/2;arms[i].rotation.x=-.3;}return;}
    const moving=Math.hypot(dx,dz)>1e-5;
    if(moving){root.rotation.y=Math.atan2(dx,dz);phase+=dt*10.5;}
    const swing=moving?Math.sin(phase)*.48:0;
    for(let i=0;i<2;i++){const sign=i?1:-1;legs[i].rotation.x=T.MathUtils.damp(legs[i].rotation.x,sign*swing,16,dt);arms[i].rotation.x=T.MathUtils.damp(arms[i].rotation.x,-sign*swing*.62,16,dt);}
    body.position.y=ground+(moving?Math.abs(Math.sin(phase*2))*.014:0);
  }
  return {root,update,setSeated(value,height=.48){seated=value;seatHeight=height;if(!value){body.position.y=ground;legs.forEach(l=>l.rotation.x=0);}}};
}
