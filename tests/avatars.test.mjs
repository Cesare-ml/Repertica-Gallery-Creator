import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Scene} from 'three';
import {characters,encodeAvatar,decodeAvatar,validAvatar,describeAvatar,validateWardrobe,saveWardrobe,readAvatar,wardrobe} from '../src/avatar-data.mjs';
import {createAvatar} from '../src/avatar-kit.mjs';
import portraits from '../src/avatar-portraits.json' with {type:'json'};

test('30 different visitor silhouettes and bundled portraits with stable codes',()=>{
  assert.equal(characters.length,30);
  assert.equal(new Set(characters.map(p=>[p.cut,p.hat,p.suit].join('/'))).size,30);
  assert.equal(new Set(portraits).size,30);
  for(const [index,p] of characters.entries()){
    assert.equal(p.id,index+1);
    assert.ok(validAvatar(p.code));
    assert.equal(encodeAvatar(decodeAvatar(p.code)),p.code);
    assert.equal(describeAvatar(p.code).name,p.name);
    assert.match(portraits[index],/^data:image\/webp;base64,UklGR/);
  }
  assert.equal(encodeAvatar([30,7,9,15,15,6]),'u79ff6');
  for(const value of ['000000','v00111','1a0000','1x0000','111111\n','111117','1fffff','1--','a79g16',{},null,3]){
    assert.equal(validAvatar(value),false);assert.throws(()=>createAvatar(value));
  }
});

test('each 3D figure grounds to the same scale, bends its knees, walks, sits and releases resources',()=>{
  const scene=new Scene();
  for(const p of characters){
    const av=createAvatar(p.code),body=av.root.getObjectByName('body');
    scene.add(av.root);
    const bounds=new Box3().setFromObject(av.root,true);
    assert.ok(Math.abs(bounds.max.y-1.75)<.00001,p.name);
    assert.ok(Math.abs(bounds.min.y)<.00001,p.name);
    const original=body.position.y,leg=av.root.getObjectByName('hip');
    let disposed=0,meshes=0;
    av.root.traverse(n=>{
      if(!n.isMesh)return;
      meshes++;n.geometry.addEventListener('dispose',()=>disposed++);
      if(n.material.vertexColors)assert.equal(n.geometry.attributes.color.count,n.geometry.attributes.position.count);
    });
    assert.ok(meshes<=10);
    for(let i=0;i<8;i++)av.update(.03,.01,1/60);
    assert.ok(leg.rotation.x!==0);assert.ok(av.root.rotation.y>0);
    av.setSeated(true,.5);av.update(0,0,.03);
    assert.equal(leg.rotation.x,-Math.PI/2);assert.ok(body.position.y<original);
    av.setSeated(false);assert.equal(body.position.y,original);assert.equal(leg.rotation.x,0);
    av.dispose();av.dispose();assert.equal(disposed,meshes);assert.equal(scene.children.length,0);
  }
});

test('wardrobe imports are bounded, deduplicated and carry only visual data',()=>{
  const code=characters[0].code;
  const sample={version:1,current:code,saved:[code]};
  assert.deepEqual(validateWardrobe({...sample,displayName:'Test',saved:[code,code]}),sample);
  for(const data of [{},null,{...sample,version:2},{...sample,current:'file:///'},{...sample,saved:[1]},
    {...sample,saved:Array(13).fill(code)}])assert.throws(()=>validateWardrobe(data));
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('disabled')}});
    assert.equal(saveWardrobe(sample),false);assert.equal(readAvatar(),code);
    wardrobe().saved.pop();assert.deepEqual(wardrobe(),sample);
  }finally{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage;}
});
