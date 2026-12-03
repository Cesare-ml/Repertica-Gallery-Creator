// SPDX-License-Identifier: MIT
import * as T from 'three';
const MAX_DOTS=256;
export function createTrail(scene){
  const group=new T.Group();group.name='Creator navigation trail';scene.add(group);
  const material=new T.MeshBasicMaterial({color:0xffd9a7,transparent:true,opacity:.85,depthWrite:false,toneMapped:false,side:T.DoubleSide});
  const dots=new T.InstancedMesh(new T.CircleGeometry(.033,12),material,MAX_DOTS);
  dots.frustumCulled=false;dots.count=0;group.add(dots);
  const ring=new T.Mesh(new T.RingGeometry(.14,.19,32),material);
  ring.rotation.x=-Math.PI/2;group.add(ring);
  const dummy=new T.Object3D();dummy.rotation.x=-Math.PI/2;
  const clear=()=>{group.visible=false;dots.count=0;};
  function show(start,path){
    const pts=[start,...path];let total=0;
    for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    if(total<.02){clear();return;}
    const spacing=Math.max(.22,total/MAX_DOTS);let distance=spacing,count=0,offset=0;
    for(let i=1;i<pts.length&&count<MAX_DOTS;i++){
      const a=pts[i-1],b=pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<1e-8)continue;
      while(distance<=offset+length&&count<MAX_DOTS){
        const t=(distance-offset)/length;dummy.position.set(a[0]+(b[0]-a[0])*t,.018,a[1]+(b[1]-a[1])*t);
        dummy.updateMatrix();dots.setMatrixAt(count++,dummy.matrix);distance+=spacing;
      }offset+=length;
    }
    dots.count=count;dots.instanceMatrix.needsUpdate=true;
    const end=pts.at(-1);ring.position.set(end[0],.024,end[1]);group.visible=true;
  }
  clear();return {show,clear};
}
