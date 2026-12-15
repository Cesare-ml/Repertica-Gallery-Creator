import test from 'node:test';
import assert from 'node:assert/strict';
import {clampPitch,roomPlanes,stickVector} from '../src/view-controls.mjs';
import {roomCamera} from '../src/navigation.mjs';

test('thumbstick rests, scales speed radially, and caps long diagonal drags',()=>{
  assert.deepEqual(stickVector(0,0,50),{right:0,forward:0});
  assert.deepEqual(stickVector(3,5,50),{right:0,forward:0});
  assert.ok(Math.abs(stickVector(0,-29,50).forward-.5)<1e-8);
  assert.equal(stickVector(-100,0,50).right,-1);
  assert.equal(stickVector(0,100,50).forward,-1);
  const diagonal=stickVector(300,-400,50);
  assert.equal(diagonal.right,.6);
  assert.equal(diagonal.forward,.8);
  assert.equal(Math.hypot(diagonal.right,diagonal.forward),1);
});

test('first-person pitch stays short of vertical in both directions',()=>{
  assert.equal(clampPitch(.5),.5);
  assert.equal(clampPitch(-100),-1.3);
  assert.equal(clampPitch(100),1.3);
});

test('elevated clipping range includes the room and keeps the depth ratio small',()=>{
  for(const [w,d,h] of [[6,5,3.5],[24,20,8],[6,20,8]]){
    for(const aspect of [.4,1,1.8,3.1]){
      const {position,target}=roomCamera(w,d,h,aspect);
      const size=Math.max(w,d)*Math.max(1,1.35/aspect);
      for(const [p,centre] of [[position,target],[[size*.7,size*1.45,size*.7],[0,0,0]]]){
        const v=p.map((n,i)=>n-centre[i]);
        const distance=Math.hypot(...v);
        const {near,far}=roomPlanes(distance,w,d,h);
        assert.ok(near>1&&far/near<6);
        for(const x of [-w/2-.15,w/2+.15])for(const y of [-.15,h+.15])for(const z of [-d/2-.15,d/2+.15]){
          const depth=[x,y,z].reduce((sum,n,i)=>sum+(p[i]-n)*v[i],0)/distance;
          assert.ok(depth>near&&depth<far);
        }
      }
    }
  }
});
