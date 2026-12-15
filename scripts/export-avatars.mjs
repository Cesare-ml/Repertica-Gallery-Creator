// SPDX-License-Identifier: MIT
// Run with Node 24 from the Creator checkout: node scripts/export-avatars.mjs
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {characters,validateWardrobe} from '../src/avatar-data.mjs';
import {createAvatar} from '../src/avatar-kit.mjs';
import portraits from '../src/avatar-portraits.json' with {type:'json'};

// Binary GLTFExporter only needs Blob -> ArrayBuffer. No DOM or image conversion.
globalThis.FileReader??=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const out=new URL('../exports/',import.meta.url);
const file=new URL('Repertica-30-avatar.zip',out);
const exporter=new GLTFExporter(),loader=new GLTFLoader();
const frames=48,period=2*Math.PI/9.4;
const joints=['torso','head','hip_L','hip_R','knee_L','knee_R','arm_L','arm_R'];
const base=({name,id})=>{
  const stem=String(id).padStart(2,'0')+'-'+name.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  assert.match(stem,/^[0-9]{2}-[a-zA-Z]+$/);
  return stem+'/'+stem;
};

function prepare(root){
  const shadow=root.children.find(child=>child.geometry?.type==='CircleGeometry');
  assert.ok(shadow,'Missing expected floor shadow');
  shadow.visible=false; // Leave it attached for the avatar's own resource cleanup.
  root.traverse(node=>{
    if(['hip','arm','knee'].includes(node.name)){
      const x=node.name==='knee'?node.parent.position.x:node.position.x;
      node.name+=x>0?'_L':'_R';
    }
    if(node.isMesh&&node.visible)node.name=node.parent.name+'_mesh';
  });
}

// Sample the live rig at steady speed. Repeat the first frame at the end so
// looping hosts see exactly the same translation and rotations at the seam.
function clips(actor){
  const dt=period/frames;
  const body=actor.root.getObjectByName('body');
  const bones=joints.map(name=>actor.root.getObjectByName(name));
  const pose=()=>[body.position.toArray(),...bones.map(b=>b.quaternion.toArray())];
  const clip=(name,duration,samples)=>{
    const times=samples.map((_,i)=>duration*i/(samples.length-1));
    return new T.AnimationClip(name,duration,[
      new T.VectorKeyframeTrack('body.position',times,samples.flatMap(row=>row[0])),
      ...bones.map((b,i)=>new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,samples.flatMap(row=>row[i+1])))
    ]);
  };
  for(let i=0;i<frames*3;i++)actor.update(0,1,dt);
  const walk=[];
  for(let i=0;i<frames;i++){walk.push(pose());actor.update(0,1,dt);}
  walk.push(walk[0]);
  actor.setSeated(true,.48);
  const seated=pose();
  actor.setSeated(false);
  return [clip('Walk',period,walk),clip('Seated',1,[seated,seated])];
}

async function makeGLB(code){
  const actor=createAvatar(code);
  try{
    prepare(actor.root);
    const animations=clips(actor);
    const data=await exporter.parseAsync(actor.root,{binary:true,onlyVisible:true,animations});
    return new Uint8Array(data);
  }finally{actor.dispose();}
}

async function verifyGLB(bytes){
  const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const bounds=new T.Box3().setFromObject(scene,true);
  assert.ok(Math.abs(bounds.min.y)<1e-5&&Math.abs(bounds.max.y-1.75)<1e-5,'Ground or height mismatch');
  let meshes=0;
  scene.traverse(node=>{
    if(!node.isMesh)return;
    meshes++;
    assert.ok(node.material.vertexColors&&!node.material.transparent);
    assert.equal(node.geometry.attributes.color.count,node.geometry.attributes.position.count);
  });
  assert.equal(meshes,8,'Unexpected mesh or shadow');
  assert.deepEqual(animations.map(c=>c.name),['Walk','Seated']);
  const mixer=new T.AnimationMixer(scene);
  for(const clip of animations){
    assert.ok(clip.validate()&&clip.duration>0);
    assert.equal(clip.tracks.length,9);
    for(const track of clip.tracks)assert.ok(scene.getObjectByName(track.name.split('.')[0]),track.name);
    const action=mixer.clipAction(clip).play();
    const hip=scene.getObjectByName('hip_L'),knee=scene.getObjectByName('knee_L');
    if(clip.name==='Walk'){
      mixer.setTime(clip.duration*.25);
      const angle=hip.rotation.x;
      mixer.setTime(clip.duration*.75);
      assert.ok(Math.abs(hip.rotation.x-angle)>.6,'No walking motion');
    }else{
      mixer.setTime(.5);
      assert.ok(Math.abs(hip.rotation.x+Math.PI/2)<1e-5&&Math.abs(knee.rotation.x-Math.PI/2)<1e-5,'Incorrect seated pose');
    }
    action.stop();
  }
  mixer.uncacheRoot(scene);
  scene.traverse(node=>{node.geometry?.dispose();node.material?.dispose();});
}

const note=`Repertica Gallery · 30 avatar

Italiano
Ogni cartella contiene un personaggio 3D (.glb), il suo ritratto (.webp)
e la sua configurazione per Repertica (.json).
In Avatar → Preferiti → Importa scegli il JSON. Conferma con “Aggiungi e mostra”,
poi scegli “Salva e usa”. Puoi conservare fino a 12 preferiti sul dispositivo.
Apri il GLB in un programma compatibile con glTF 2.0 e colori dei vertici.
La figura è alta 1,75 m, con asse Y verso l’alto e fronte +Z.
Walk è una camminata ciclica sul posto. Seated mantiene la posa seduta
per una seduta alta 48 cm. La posa iniziale è in piedi.

English
Each folder contains one 3D character (.glb), its portrait (.webp)
and its Repertica configuration (.json).
In Avatar → Favourites → Import, select the JSON. Choose “Add and preview”,
then “Save and use”. You can keep up to 12 favourites on the device.
Open the GLB in a viewer supporting glTF 2.0 and vertex colours.
The character is 1.75 m tall, with Y up and +Z forward.
Walk loops in place. Seated holds a sitting pose for a 48 cm seat.
The default pose is standing.
`;

assert.equal(characters.length,30);
assert.equal(portraits.length,30);
const files={'LEGGIMI-README.txt':strToU8(note),'LICENSE':await readFile(new URL('../LICENSE',import.meta.url))};
for(const character of characters){
  const path=base(character),{code,id}=character;
  const portrait=portraits[id-1];
  assert.ok(portrait.startsWith('data:image/webp;base64,'));
  files[path+'.glb']=await makeGLB(code);
  files[path+'.webp']=Buffer.from(portrait.split(',')[1],'base64');
  files[path+'.json']=strToU8(JSON.stringify({version:1,current:code,saved:[code]},null,2)+'\n');
}
const zip=zipSync(files,{level:6,mtime:new Date(1980,0,1)});
const unpacked=unzipSync(zip);
assert.equal(Object.keys(unpacked).length,92);
for(const [name,data] of Object.entries(files))assert.equal(Buffer.compare(unpacked[name],data),0,name);
for(const character of characters){
  const path=base(character),{code}=character;
  const saved=validateWardrobe(JSON.parse(strFromU8(unpacked[path+'.json'])));
  assert.deepEqual(saved,{version:1,current:code,saved:[code]});
  assert.equal(strFromU8(unpacked[path+'.webp'].subarray(8,12)),'WEBP');
  await verifyGLB(unpacked[path+'.glb']);
}
await mkdir(out,{recursive:true});
await writeFile(file,zip);
assert.equal(Buffer.compare(await readFile(file),zip),0);
console.log('Verified 30 avatars, 60 animation clips and 92 files in exports/Repertica-30-avatar.zip');
console.log(zip.length,'bytes · SHA-256',createHash('sha256').update(zip).digest('hex'));
