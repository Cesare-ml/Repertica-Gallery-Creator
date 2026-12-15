// SPDX-License-Identifier: MIT
import * as T from 'three';
import {createAvatar} from './avatar-kit.mjs';

// A single renderer for the open wardrobe. Catalogue portraits are static.
export function previewAvatar(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,12);
  const key=new T.DirectionalLight('#fff1dc',2.45),rim=new T.DirectionalLight('#fff2d6',2.4);
  key.position.set(-2,3.8,4);rim.position.set(1,2,-3);
  scene.add(key,rim,new T.HemisphereLight('#fffafd','#e2c4c6',1.72));
  let actor;
  function show(code){
    if(actor?.root.userData.avatar===code)return;
    const next=createAvatar(code);
    actor?.dispose();
    actor=next;scene.add(actor.root);
  }
  function draw(width,height,angle,portrait=false,walk=0,dpr=1){
    if(!actor||!width||!height)return;
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(w!==canvas.width||h!==canvas.height)renderer.setSize(w,h,false);
    const aspect=w/h,scale=portrait?.51:Math.max(.993,.477/aspect);
    const focus=portrait?1.293:.889;
    camera.top=scale;camera.bottom=-scale;
    camera.left=-scale*aspect;camera.right=scale*aspect;
    camera.position.set(0,focus+(portrait?.334:.586),4.6);
    camera.lookAt(0,focus,0);camera.updateProjectionMatrix();
    if(walk)actor.update(0,1,walk);
    else actor.setSeated(false);
    actor.root.rotation.y=angle;
    renderer.render(scene,camera);
  }
  return {show,draw,dispose(){actor?.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
