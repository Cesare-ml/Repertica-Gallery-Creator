import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate,checkGLB} from '../src/contract.mjs';
const dir=new URL('../public/galleries/heart-demo/',import.meta.url);
const fixture=()=>['space.json','preview.json'].map(n=>JSON.parse(readFileSync(new URL(n,dir))));
test('demo passes native and preview checks',()=>assert.deepEqual(validate(...fixture()),[]));
test('native limits include large galleries up to 24 by 20 m',()=>{
  const [s,p]=fixture(), room=s.sale[0];
  room.larghezzaM=24; room.profonditaM=20;
  assert.deepEqual(validate(s,p),[]);
  room.larghezzaM=24.01; assert.ok(validate(s,p).length);
  room.larghezzaM=24; room.profonditaM=20.01; assert.ok(validate(s,p).length);
});
test('rejects executable or external asset paths',()=>{for(const asset of ['../foo.glb','https://example.com/a.png','assets/a.js','assets/../../x.png']){const [s,p]=fixture();p.items[0].asset=asset;p.items[0].license='test';p.items[0].credit='test';assert.ok(validate(s,p).length);}});
test('rejects room overflow and duplicates',()=>{const [s,p]=fixture();p.items[0].offsetM=200;p.items[1].id=p.items[0].id;assert.equal(validate(s,p).length,2);});
test('rejects arbitrary native extension',()=>{const [s,p]=fixture();s.sale[0].shader='bad';assert.ok(validate(s,p).length);});
test('rejects GLB URI',()=>{const json=new TextEncoder().encode(JSON.stringify({buffers:[{uri:'https://example.com/a.bin'}]}));const b=new Uint8Array(20+json.length);const v=new DataView(b.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.length,true);v.setUint32(12,json.length,true);v.setUint32(16,0x4e4f534a,true);b.set(json,20);assert.throws(()=>checkGLB(b),/URIs/);});

test('valid advanced architecture and lighting',()=>{const [s,p]=fixture();p.roomProfiles=[{room:0,ceiling:true,skylight:true,lightColor:'#ffeecc',lightIntensity:3}];p.items.push({id:'arch',kind:'architecture',title:'Arch',room:0,sample:false,xM:2,zM:-2,widthM:2,heightM:3,depthM:.4,shape:'arch',color:'#b8b8b8',rotationDeg:0,solid:true});assert.deepEqual(validate(s,p),[]);p.items.at(-1).yM=3;assert.ok(validate(s,p).length);});

const JSON_CHUNK=0x4e4f534a,BIN_CHUNK=0x004e4942,URI_DOC={buffers:[{uri:'https://example.com/a.bin',byteLength:4}]};
const json=doc=>{const s=JSON.stringify({asset:{version:'2.0'},...doc});return [JSON_CHUNK,new TextEncoder().encode(s+' '.repeat((4-s.length%4)%4))];};
const bin=[BIN_CHUNK,new Uint8Array(4)];
function glb(...chunks){
  const b=new Uint8Array(chunks.reduce((n,[,data])=>n+8+data.length,12)),v=new DataView(b.buffer);
  v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.length,true);
  let offset=12;
  for(const [type,data] of chunks){v.setUint32(offset,data.length,true);v.setUint32(offset+4,type,true);b.set(data,offset+8);offset+=8+data.length;}
  return b;
}
test('accepts a GLB with one JSON chunk and at most one binary chunk',()=>{
  assert.doesNotThrow(()=>checkGLB(glb(json({}))));
  assert.doesNotThrow(()=>checkGLB(glb(json({buffers:[{byteLength:4}]}),bin)));
});
// GLTFLoader reads the last JSON chunk, so a later one must never go unchecked.
test('rejects a second GLB JSON chunk',()=>{
  for(const b of [glb(json({}),json(URI_DOC)),glb(json({}),bin,json(URI_DOC))])assert.throws(()=>checkGLB(b),/one JSON chunk/);
});
test('rejects extra, unknown or truncated GLB chunks',()=>{
  for(const b of [glb(json({}),bin,bin),glb(json({}),[0x12345678,new Uint8Array(4)]),glb(json({}),[0,new Uint8Array(0)])])assert.throws(()=>checkGLB(b),/one JSON chunk/);
  const trailing=glb(json({}),[BIN_CHUNK,new Uint8Array(8)]),overrun=trailing.slice(),at=trailing.length-16;
  new DataView(trailing.buffer).setUint32(at,4,true);assert.throws(()=>checkGLB(trailing),/one JSON chunk/);
  new DataView(overrun.buffer).setUint32(at,12,true);assert.throws(()=>checkGLB(overrun),/chunk length/);
});
