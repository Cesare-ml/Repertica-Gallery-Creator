import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate,checkGLB} from '../src/contract.mjs';
const dir=new URL('../public/galleries/heart-demo/',import.meta.url);
const fixture=()=>['space.json','preview.json'].map(n=>JSON.parse(readFileSync(new URL(n,dir))));
test('demo passes native and preview checks',()=>assert.deepEqual(validate(...fixture()),[]));
test('native limits',()=>{const [s,p]=fixture();s.sale[0].larghezzaM=20;assert.ok(validate(s,p).length);});
test('rejects executable or external asset paths',()=>{for(const asset of ['../foo.glb','https://example.com/a.png','assets/a.js','assets/../../x.png']){const [s,p]=fixture();p.items[0].asset=asset;p.items[0].license='test';p.items[0].credit='test';assert.ok(validate(s,p).length);}});
test('rejects room overflow and duplicates',()=>{const [s,p]=fixture();p.items[0].offsetM=200;p.items[1].id=p.items[0].id;assert.equal(validate(s,p).length,2);});
test('rejects arbitrary native extension',()=>{const [s,p]=fixture();s.sale[0].shader='bad';assert.ok(validate(s,p).length);});
test('rejects GLB URI',()=>{const json=new TextEncoder().encode(JSON.stringify({buffers:[{uri:'https://example.com/a.bin'}]}));const b=new Uint8Array(20+json.length);const v=new DataView(b.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.length,true);v.setUint32(12,json.length,true);v.setUint32(16,0x4e4f534a,true);b.set(json,20);assert.throws(()=>checkGLB(b),/URIs/);});

test('valid advanced architecture and lighting',()=>{const [s,p]=fixture();p.roomProfiles=[{room:0,ceiling:true,skylight:true,lightColor:'#ffeecc',lightIntensity:3}];p.items.push({id:'arch',kind:'architecture',title:'Arch',room:0,sample:false,xM:2,zM:-2,widthM:2,heightM:3,depthM:.4,shape:'arch',color:'#b8b8b8',rotationDeg:0,solid:true});assert.deepEqual(validate(s,p),[]);p.items.at(-1).yM=3;assert.ok(validate(s,p).length);});
