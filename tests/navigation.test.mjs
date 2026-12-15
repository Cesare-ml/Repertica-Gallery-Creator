import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera, Vector3} from 'three';
import {VISITOR,crossesDoor,roomCamera,walkable,clearSegment,route} from '../src/navigation.mjs';
test('paired doors require outward motion and clearance on every wall',()=>{
  for (const [wall,x,z,dx,dz] of [['left',-4.65,1,-.1,0],['right',4.65,1,.1,0],['front',1,3.65,0,.1],['back',1,-3.65,0,-.1]]) {
    const door={wall,widthM:1.5,offsetM:1};
    assert.ok(crossesDoor(door,10,8,x,z,dx,dz));
    assert.ok(!crossesDoor(door,10,8,x,z,-dx,-dz));
    assert.ok(!crossesDoor({...door,offsetM:0},10,8,x,z,dx,dz));
  }
});
test('visitor scale and room camera match the third-person design profile',()=>{
  assert.equal(VISITOR.height,1.75);assert.equal(VISITOR.radius,.26);assert.equal(VISITOR.speed,2.55);
  const c=roomCamera(12,9,4.18);assert.equal(c.fov,22.1);
  assert.ok(roomCamera(12,9,4.18,.6).position[2]>c.position[2]);
});
test('cutaway room corners are visible across screen sizes',()=>{
  for(const [w,d,h] of [[12,9,4.18],[6,12,5],[14,5,3.5]]){
    for(const aspect of [.6,1,1.55,16/9,2.4]){
      const view=roomCamera(w,d,h,aspect);
      const camera=new PerspectiveCamera(view.fov,aspect,.1,200);
      camera.position.set(...view.position);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
      for(const x of [-w/2,w/2])for(const y of [0,h])for(const z of [-d/2,d/2]){
        const v=new Vector3(x,y,z).project(camera);
        assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.95&&v.z<1);
      }
    }
  }
});
test('routes around a solid sculpture and reject blocked targets',()=>{
  const obstacles=[{x:0,z:0,w:2,d:2}];const a=[-3,0],b=[3,0];
  assert.equal(clearSegment(a,b,8,6,obstacles),false);
  const path=route(a,b,8,6,obstacles);assert.ok(path&&path.length>1);
  let last=a;for(const p of path){assert.ok(clearSegment(last,p,8,6,obstacles));last=p;}
  assert.deepEqual(last,b);assert.equal(route(a,[0,0],8,6,obstacles),null);
  assert.equal(walkable(4,0,8,6,obstacles),false);
});
test('direct path and thin obstacle collision',()=>{
  assert.deepEqual(route([0,0],[2,0],8,6,[]),[[2,0]]);
  assert.equal(clearSegment([-2,0],[2,0],8,6,[{x:0,z:0,w:.01,d:.5}]),false);
});
