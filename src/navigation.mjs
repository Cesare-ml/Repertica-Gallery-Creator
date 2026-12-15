// SPDX-License-Identifier: MIT
export const VISITOR=Object.freeze({height:1.75,radius:.26,speed:2.55,cell:.24});
export function crossesDoor(end, w, d, x, z, dx, dz) {
  const horizontal = end.wall === 'back' || end.wall === 'front';
  const sign = end.wall === 'back' || end.wall === 'left' ? -1 : 1;
  const beyond = sign * (horizontal ? z + dz : x + dx) > (horizontal ? d : w) / 2 - .30;
  const within = Math.abs((horizontal ? x : z) - end.offsetM) <= end.widthM / 2 - VISITOR.radius;
  return sign * (horizontal ? dz : dx) > 0 && beyond && within;
}
export function roomCamera(w,d,h,aspect=16/9){
  // Fit every corner (including the near floor edge) to the cutaway view.
  // Project along the familiar elevated direction, allowing a margin for the walls.
  const length=Math.hypot(13.4,12,17.75),nx=13.4/length,ny=12/length,nz=17.75/length;
  const horizontal=Math.hypot(nx,nz),fov=22.1,vertical=Math.tan(fov*Math.PI/360)*.943;
  const target=[0,h*.22,0];
  let distance=0;
  for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])for(const y of [-target[1],h-target[1]]){
    const across=(nz*x-nx*z)/horizontal;
    const up=horizontal*y-ny*(nx*x+nz*z)/horizontal;
    const depth=nx*x+ny*y+nz*z;
    distance=Math.max(distance,depth+Math.max(Math.abs(across)/aspect,Math.abs(up))/vertical);
  }
  return {position:[distance*nx,target[1]+distance*ny,distance*nz],target,fov};
}
export function walkable(x,z,w,d,obstacles,r=VISITOR.radius){
  return Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=w/2-r&&Math.abs(z)<=d/2-r&&!obstacles.some(o=>Math.abs(x-o.x)<=o.w/2+r&&Math.abs(z-o.z)<=o.d/2+r);
}
export function clearSegment(a,b,w,d,obstacles){
  if(!walkable(a[0],a[1],w,d,obstacles)||!walkable(b[0],b[1],w,d,obstacles))return false;
  for(const o of obstacles){
    let lo=0,hi=1;
    for(let k=0;k<2;k++){
      const center=k?o.z:o.x,extent=(k?o.d:o.w)/2+VISITOR.radius,delta=b[k]-a[k];
      if(Math.abs(delta)<1e-10){if(Math.abs(a[k]-center)>extent){lo=2;break;}continue;}
      const t1=(center-extent-a[k])/delta,t2=(center+extent-a[k])/delta;
      lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)break;
    }
    if(lo<=hi)return false;
  }
  return true;
}
export function route(a,b,w,d,obstacles){
  const clear=(p,q)=>clearSegment(p,q,w,d,obstacles);
  if(!walkable(...a,w,d,obstacles)||!walkable(...b,w,d,obstacles))return null;
  if(clear(a,b))return [b];
  const r=VISITOR.radius+.002,nx=Math.ceil((w-2*r)/VISITOR.cell),nz=Math.ceil((d-2*r)/VISITOR.cell);
  const points=Array.from({length:(nx+1)*(nz+1)},(_,i)=>[-w/2+r+(i%(nx+1))*(w-2*r)/nx,-d/2+r+Math.floor(i/(nx+1))*(d-2*r)/nz]);
  const valid=points.map(p=>walkable(...p,w,d,obstacles));
  const nearest=p=>points.map((q,i)=>[i,Math.hypot(q[0]-p[0],q[1]-p[1])]).filter(([i])=>valid[i]).sort((x,y)=>x[1]-y[1]).find(([i])=>clear(p,points[i]))?.[0];
  const start=nearest(a),end=nearest(b);if(start===undefined||end===undefined)return null;
  const prev=new Int32Array(points.length).fill(-2);prev[start]=-1;const queue=[start];
  for(let j=0;j<queue.length&&prev[end]===-2;j++){
    const i=queue[j],x=i%(nx+1),z=Math.floor(i/(nx+1));
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const xx=x+dx,zz=z+dz;if(xx<0||xx>nx||zz<0||zz>nz)continue;
      const k=zz*(nx+1)+xx;if(prev[k]!==-2||!valid[k]||!clear(points[i],points[k]))continue;
      prev[k]=i;queue.push(k);
    }
  }
  if(prev[end]===-2)return null;
  const raw=[b];for(let i=end;i>=0;i=prev[i])raw.push(points[i]);raw.push(a);raw.reverse();
  const out=[];for(let i=0;i<raw.length-1;){let j=raw.length-1;while(j>i+1&&!clear(raw[i],raw[j]))j--;out.push(raw[j]);i=j;}
  return out;
}
