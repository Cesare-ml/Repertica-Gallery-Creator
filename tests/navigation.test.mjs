import test from 'node:test';
import assert from 'node:assert/strict';
import {VISITOR,roomCamera,walkable,clearSegment,route} from '../src/navigation.mjs';
test('visitor scale and room camera match the third-person design profile',()=>{
  assert.equal(VISITOR.height,1.75);assert.equal(VISITOR.radius,.26);assert.equal(VISITOR.speed,2.55);
  const c=roomCamera(12,9,4.18);assert.equal(c.fov,22.1);assert.deepEqual(c.position,[13.4,13.75,17.75]);
  assert.ok(roomCamera(12,9,4.18,.6).position[2]>c.position[2]);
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
