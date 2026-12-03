import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {SLUG,validate,MAX_ASSET,checkGLB} from './contract.mjs';
import {primitive} from './geometry.mjs';
import {VISITOR,roomCamera,walkable,clearSegment,route} from './navigation.mjs';
import {createVisitor} from './visitor.js';
import {createTrail} from './trail.js';
import {installArtworkInspector} from './artwork-inspector.js';
import './style.css';
const $=id=>document.getElementById(id);
const slug=new URLSearchParams(location.search).get('gallery')||'heart-demo';
$('slug').value=slug;
$('open').addEventListener('submit',e=>{e.preventDefault();if(SLUG.test($('slug').value))location.search='?gallery='+$('slug').value;});
const floors={'legno-chiaro':0xd9c7aa,'legno-scuro':0x795b44,pietra:0xbcbab1,cemento:0x9a9993};
const keys=new Set();
let space,preview,renderer,scene,camera,room,roomIndex=0,colliders=[],yaw=0,pitch=0,mode='third',loading=false,visitor,floorMesh,path=[],arrival=null,artMeshes=[],portalMeshes=[],trail,inspector;
const pointer={active:false,x:0,y:0,startX:0,startY:0};
const ray=new T.Raycaster();
const base='/galleries/'+slug+'/';
const walk=new T.Vector3();
const clock=new T.Clock();
const material=(color,p={})=>new T.MeshStandardMaterial({color,roughness:p.roughness??.82,metalness:p.metalness??0});
function box(w,h,d,x,y,z,color){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);scene.add(m);return m;}
function obstacle(x,z,w,d){colliders.push({x,z,w,d});}
function sampleTexture(index){
  const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d');
  g.fillStyle='hsl('+(index*83%360)+',26%,42%)';g.fillRect(0,0,512,512);
  g.fillStyle='#ded0b7';g.beginPath();g.arc(330,170,95,0,Math.PI*2);g.fill();
  g.fillStyle='hsl('+(index*83%360)+',30%,20%)';g.beginPath();g.moveTo(0,370);g.quadraticCurveTo(240,190,512,410);g.lineTo(512,512);g.lineTo(0,512);g.fill();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
async function bytes(asset){const r=await fetch(base+asset,{redirect:'error'});if(!r.ok)throw Error('Cannot read '+asset);const size=Number(r.headers.get('content-length'));if(size>MAX_ASSET)throw Error('Oversized asset');const b=new Uint8Array(await r.arrayBuffer());if(b.length>MAX_ASSET)throw Error('Oversized asset');return b;}
async function texture(asset){
  const b=await bytes(asset);
  const blob=new Blob([b],{type:/\.png$/i.test(asset)?'image/png':/\.webp$/i.test(asset)?'image/webp':'image/jpeg'});
  const url=URL.createObjectURL(blob);
  try{const t=await new T.TextureLoader().loadAsync(url);t.colorSpace=T.SRGBColorSpace;return t;}finally{URL.revokeObjectURL(url);}
}
async function item(p,i){
  if(p.kind==='painting'){
    const g=new T.Group();
    const tex=p.asset?await texture(p.asset):sampleTexture(i+1);
    const image=new T.Mesh(new T.PlaneGeometry(p.widthM,p.heightM),new T.MeshStandardMaterial({map:tex,roughness:.92}));
    const frame=new T.Mesh(new T.BoxGeometry(p.widthM+.07,p.heightM+.07,.04),material(0x302a22));
    frame.position.z=-.023;g.add(frame,image);
    const x=room.larghezzaM/2,z=room.profonditaM/2;
    if(p.wall==='back')g.position.set(p.offsetM,p.centerHeightM,-z+.05);
    if(p.wall==='front'){g.position.set(p.offsetM,p.centerHeightM,z-.05);g.rotation.y=Math.PI;}
    if(p.wall==='left'){g.position.set(-x+.05,p.centerHeightM,p.offsetM);g.rotation.y=Math.PI/2;}
    if(p.wall==='right'){g.position.set(x-.05,p.centerHeightM,p.offsetM);g.rotation.y=-Math.PI/2;}
    g.userData.cutaway=['front','right'].includes(p.wall);g.userData.art=p;g.userData.artTexture=tex;artMeshes.push(g);scene.add(g);return;
  }
  let obj;
  if(p.asset){
    const b=await bytes(p.asset);
    if(/\.glb$/i.test(p.asset)){checkGLB(b);obj=(await new GLTFLoader().parseAsync(b.buffer,'')).scene;}
    else obj=new T.Mesh(new STLLoader().parse(b.buffer),material(p.color??0xc9c5b7,p));
  } else obj=new T.Mesh(p.shape?primitive(p.shape):p.kind==='sculpture'?new T.TorusKnotGeometry(.5,.18,80,12):primitive('box'),material(p.color??0xbcb8ab,p));
  const bounds=new T.Box3().setFromObject(obj),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(![size.x,size.y,size.z,center.x,center.y,center.z].every(Number.isFinite)||Math.min(size.x,size.y,size.z)<1e-8)throw Error('Degenerate model: '+p.id);
  const pivot=new T.Group(),scaled=new T.Group();scaled.add(obj);scaled.scale.set(p.widthM/size.x,p.heightM/size.y,p.depthM/size.z);
  scaled.position.set(-center.x*scaled.scale.x,-bounds.min.y*scaled.scale.y,-center.z*scaled.scale.z);pivot.add(scaled);
  pivot.position.set(p.xM,p.yM??0,p.zM);pivot.rotation.y=T.MathUtils.degToRad(p.rotationDeg??0);scene.add(pivot);if(p.kind==='sculpture'){pivot.userData.art=p;artMeshes.push(pivot);}
  if(p.solid!==false&&(p.yM??0)<1.9){const a=pivot.rotation.y;obstacle(p.xM,p.zM,Math.abs(Math.cos(a))*p.widthM+Math.abs(Math.sin(a))*p.depthM,Math.abs(Math.sin(a))*p.widthM+Math.abs(Math.cos(a))*p.depthM);}
}
function dispose(){visitor?.dispose?.();visitor=null;if(!scene)return;scene.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;for(const x of Object.values(m))if(x?.isTexture)x.dispose();m.dispose();}});}
async function enter(i,fromBack=false){
  if(loading)return;loading=true;
  try{
    dispose();roomIndex=i;room=space.sale[i];scene=new T.Scene();scene.background=new T.Color(room.pareti);
    colliders=[];artMeshes=[];portalMeshes=[];path=[];arrival=null;inspector.reset();trail=createTrail(scene);$('stage').dataset.route='idle';const w=room.larghezzaM,d=room.profonditaM,h=room.altezzaM;
    const q=preview.roomProfiles?.find(x=>x.room===i)??{},wall=q.wallColor??room.pareti;
    floorMesh=box(w,.12,d,0,-.06,0,q.floorColor??floors[room.pavimento]);floorMesh.receiveShadow=true;
    const frontBack=(z,portal,cutaway)=>{
      const part=(ww,hh,x,y)=>{const a=box(ww,hh,.15,x,y,z,wall);a.userData.wall=cutaway;};
      if(!portal){part(w,h,0,h/2);return;}
      const half=1.1,doorH=2.3,side=w/2-half;
      part(side,h,-(half+side/2),h/2);part(side,h,half+side/2,h/2);part(2*half,h-doorH,0,doorH+(h-doorH)/2);
    };
    frontBack(-d/2-.075,i<space.sale.length-1,false);
    box(.15,h,d,-w/2-.075,h/2,0,wall);
    box(.15,h,d,w/2+.075,h/2,0,wall).userData.wall=true;
    frontBack(d/2+.075,i>0,true);
    for(const dir of [-1,1]){if(dir<0?i>=space.sale.length-1:i===0)continue;const portal=new T.Mesh(new T.PlaneGeometry(2.2,2.3),new T.MeshBasicMaterial({transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));portal.position.set(0,1.15,dir*d/2);portal.userData.dir=dir;portalMeshes.push(portal);scene.add(portal);box(1.35,.013,.18,0,.007,dir*(d/2-.38),0x9d8862);}
    if(q.ceiling){if(q.skylight){for(const x of [-w*.375,w*.375])box(w*.25,.15,d,x,h+.075,0,wall).userData.wall=true;for(const z of [-d*.375,d*.375])box(w*.5,.15,d*.25,0,h+.075,z,wall).userData.wall=true;}else box(w,.15,d,0,h+.075,0,wall).userData.wall=true;}
    if(room.panca){box(2,.46,.65,.3,.23,.9,0x806d55);obstacle(.3,.9,2,.65);}
    for(let n=0;n<room.piante;n++){
      const x=n===0?-w/2+.75:w/2-.75,z=n===2?-d/2+.75:d/2-.75;
      const pot=new T.Mesh(new T.CylinderGeometry(.24,.2,.4,16),material(0x715f48));pot.position.set(x,.2,z);scene.add(pot);
      const leaf=new T.Mesh(new T.IcosahedronGeometry(.48,2),material(0x566a49));leaf.position.set(x,.95,z);scene.add(leaf);obstacle(x,z,.96,.96);
    }
    const warm=room.luce==='calda';
    scene.add(new T.HemisphereLight(q.lightColor??(warm?0xffead5:0xf6f7ff),0x62615b,q.lightIntensity??2.1));
    const key=new T.DirectionalLight(q.lightColor??(warm?0xffdfb9:0xffffff),q.skylight?3:2);key.position.set(w/3,h*2,d/3);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-w;key.shadow.camera.right=w;key.shadow.camera.top=d;key.shadow.camera.bottom=-d;scene.add(key);
    const works=preview.items.filter(p=>p.room===i);const failures=[];
    for(let j=0;j<works.length;j++){try{await item(works[j],j);}catch(e){failures.push(e.message);}}
    const spawnZ=fromBack?-d/2+.65:d/2-.65;
    const freeSpawn=(x,z)=>walkable(x,z,w,d,colliders,.35);
    const candidates=[[0,spawnZ]];
    for(let z=-d/2+.5;z<d/2-.35;z+=.5)for(let x=-w/2+.5;x<w/2-.35;x+=.5)candidates.push([x,z]);
    const spawn=candidates.find(([x,z])=>freeSpawn(x,z));
    if(!spawn)throw Error('No walkable spawn in this room');
    walk.set(spawn[0],0,spawn[1]);yaw=fromBack?Math.PI:0;pitch=0;visitor=createVisitor();visitor.root.position.copy(walk);visitor.root.rotation.y=fromBack?0:Math.PI;scene.add(visitor.root);setMode(mode);
    $('name').textContent=room.nome.en;
    $('selection').textContent='';$('details').textContent=works.map(p=>p.title+(p.sample?' [sample]':'')).join(' · ');
    inspector.setWorks(artMeshes.map(mesh=>mesh.userData.art));$('navigation-status').textContent='';
    $('status').textContent=failures.length?failures.join('\n'):'Room '+(i+1)+' / '+space.sale.length+' · '+w+' × '+d+' × '+h+' m';
    [...$('rooms').children].forEach((el,j)=>el.setAttribute('aria-current',String(j===i)));
  }finally{loading=false;}
}
function setMode(next){
  mode=next;document.body.dataset.view=mode;
  $('mode').textContent=mode==='third'?'First person':mode==='first'?'Overview':'Third person';
  $('controls').textContent=mode==='third'?'Click the floor to walk · click an artwork or opening · WASD / arrows also work.':mode==='first'?'WASD / arrows to walk · drag to look · walk through openings.':'Design overview · switch to third person to navigate.';
  if(!scene)return;visitor.root.visible=mode!=='first';
  scene.traverse(o=>{if(o.userData.wall||o.userData.cutaway)o.visible=mode==='first';});
  clearRoute();updateCamera();
}
function updateCamera(){
  if(mode==='third'){const c=roomCamera(room.larghezzaM,room.profonditaM,room.altezzaM,camera.aspect);camera.fov=c.fov;camera.position.set(...c.position);camera.lookAt(...c.target);}
  else if(mode==='overview'){camera.fov=45;const size=Math.max(room.larghezzaM,room.profonditaM)*Math.max(1,1.35/camera.aspect);camera.position.set(size*.70,size*1.45,size*.70);camera.lookAt(0,0,0);}
  else{camera.fov=65;camera.position.set(walk.x,1.65,walk.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);}
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function clearRoute(){path=[];arrival=null;trail?.clear();$('stage').dataset.route='idle';}
function moveTo(x,z,done=null){
  const r=VISITOR.radius,w=room.larghezzaM,d=room.profonditaM;
  x=T.MathUtils.clamp(x,-w/2+r+.001,w/2-r-.001);z=T.MathUtils.clamp(z,-d/2+r+.001,d/2-r-.001);
  const next=route([walk.x,walk.z],[x,z],w,d,colliders);if(!next)return false;
  path=next;arrival=done;trail?.show([walk.x,walk.z],next);$('stage').dataset.route='moving';$('navigation-status').textContent='';return true;
}
function changeRoom(dir){enter(roomIndex-dir,dir>0).catch(e=>$('status').textContent=e.message);}
function selectPortal(dir){if(!moveTo(0,dir*(room.profonditaM/2-.30),()=>changeRoom(dir))){clearRoute();$('navigation-status').textContent='Passage is blocked';}}
function selectArt(p){
  if(loading||!scene)return;
  if(mode!=='third')setMode('third');
  const w=room.larghezzaM,d=room.profonditaM;
  let x=p.xM,z=p.zM,targets=[];
  if(p.kind==='painting'){
    if(p.wall==='back'||p.wall==='front'){x=p.offsetM;z=(p.wall==='back'?-1:1)*d/2;targets=[[x,z+(p.wall==='back'?1:-1)*1.45]];}
    else{x=(p.wall==='left'?-1:1)*w/2;z=p.offsetM;targets=[[x+(p.wall==='left'?1:-1)*1.45,z]];}
  }else{const gap=Math.max(p.widthM,p.depthM)/2+.85;targets=[[x+gap,z],[x-gap,z],[x,z+gap],[x,z-gap]];}
  const reached=targets.some(t=>moveTo(...t,()=>{visitor.root.rotation.y=Math.atan2(x-walk.x,z-walk.z);}));
  if(!reached){clearRoute();$('navigation-status').textContent='No clear route to this artwork';}
  $('selection').textContent=p.title;
  inspector.select(p,artMeshes.find(mesh=>mesh.userData.art===p)?.userData.artTexture?.image);
}
function clickScene(e){
  if(mode!=='third'||loading||!scene)return;
  const rect=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
  const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
  const hits=ray.intersectObjects([floorMesh,...portalMeshes,...artMeshes],true).filter(h=>visible(h.object));const hit=hits[0];if(!hit)return;
  let o=hit.object;while(o&&!o.userData.art&&o.userData.dir===undefined&&o!==floorMesh)o=o.parent;
  if(o?.userData.art){selectArt(o.userData.art);return;}if(o?.userData.dir!==undefined){selectPortal(o.userData.dir);return;}
  if(o===floorMesh){const z=hit.point.z;if(Math.abs(hit.point.x)<1.1&&Math.abs(z)>room.profonditaM/2-.6&&((z<0&&roomIndex<space.sale.length-1)||(z>0&&roomIndex>0)))selectPortal(Math.sign(z));else if(!moveTo(hit.point.x,z)){clearRoute();$('navigation-status').textContent='Destination is blocked';}}
}
function draw(){
  requestAnimationFrame(draw);const dt=Math.min(clock.getDelta(),.05);if(!scene||loading)return;
  const oldX=walk.x,oldZ=walk.z;
  if(mode!=='overview'){
    const f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
    const strafe=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
    const w=room.larghezzaM,d=room.profonditaM;
    const clear=(x,z)=>clearSegment([walk.x,walk.z],[x,z],w,d,colliders);
    if(f||strafe){
      clearRoute();
      const angle=mode==='first'?yaw:0,speed=VISITOR.speed*dt/Math.max(1,Math.hypot(f,strafe));
      const dx=(-Math.sin(angle)*f+Math.cos(angle)*strafe)*speed,dz=(-Math.cos(angle)*f-Math.sin(angle)*strafe)*speed;
      if(Math.abs(walk.x)<.8&&walk.z+dz<-d/2+.30&&dz<0&&roomIndex<space.sale.length-1){changeRoom(-1);return;}
      if(Math.abs(walk.x)<.8&&walk.z+dz>d/2-.30&&dz>0&&roomIndex>0){changeRoom(1);return;}
      if(clear(walk.x+dx,walk.z))walk.x+=dx;if(clear(walk.x,walk.z+dz))walk.z+=dz;
    }else if(path.length){
      const [x,z]=path[0],dist=Math.hypot(x-walk.x,z-walk.z),step=VISITOR.speed*dt;
      if(dist<=step){walk.x=x;walk.z=z;path.shift();}
      else if(dist>0){walk.x+=(x-walk.x)*step/dist;walk.z+=(z-walk.z)*step/dist;}
    }
    visitor.root.position.copy(walk);visitor.update(walk.x-oldX,walk.z-oldZ,dt);
    if(!path.length){trail?.clear();$('stage').dataset.route='idle';if(arrival){const done=arrival;arrival=null;done();if(loading)return;}}
  }
  $('stage').dataset.visitorVisual=visitor?.root.userData.visual??'procedural';
  $('stage').dataset.visitorX=walk.x.toFixed(3);$('stage').dataset.visitorZ=walk.z.toFixed(3);
  updateCamera();renderer.render(scene,camera);
}
async function start(){
  inspector=installArtworkInspector({onSelect:selectArt,onOpen:()=>keys.clear()});
  if(!SLUG.test(slug))throw Error('Invalid gallery slug');
  const json=async name=>{const r=await fetch(base+name,{redirect:'error'});if(!r.ok)throw Error('Gallery not found: '+slug);return r.json();};
  [space,preview]=await Promise.all([json('space.json'),json('preview.json')]);const errors=validate(space,preview);if(errors.length)throw Error(errors.join('\n'));
  renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  $('stage').append(renderer.domElement);camera=new T.PerspectiveCamera(22.1,innerWidth/innerHeight,.05,200);
  const resize=()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};addEventListener('resize',resize);resize();
  for(let i=0;i<space.sale.length;i++){const b=document.createElement('button');b.textContent=space.sale[i].nome.en;b.addEventListener('click',()=>enter(i).catch(e=>$('status').textContent=e.message));$('rooms').append(b);}
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{pointer.active=true;pointer.x=pointer.startX=e.clientX;pointer.y=pointer.startY=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!pointer.active||mode!=='first')return;yaw-=(e.clientX-pointer.x)*.004;pitch=T.MathUtils.clamp(pitch-(e.clientY-pointer.y)*.004,-1.3,1.3);pointer.x=e.clientX;pointer.y=e.clientY;});
  canvas.addEventListener('pointerup',e=>{if(pointer.active&&Math.hypot(e.clientX-pointer.startX,e.clientY-pointer.startY)<6)clickScene(e);pointer.active=false;});
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>pointer.active=false);
  addEventListener('keydown',e=>{if(inspector.isOpen()||['INPUT','BUTTON','TEXTAREA','SELECT'].includes(e.target?.tagName))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){keys.add(e.code);e.preventDefault();}});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  for(const b of $('touch').querySelectorAll('button')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(b.dataset.key));}
  $('mode').addEventListener('click',()=>{if(!scene||loading)return;setMode(mode==='third'?'first':mode==='first'?'overview':'third');});
  $('capture').addEventListener('click',()=>{if(!scene||loading)return;renderer.render(scene,camera);renderer.domElement.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=slug+'-room-'+(roomIndex+1)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
  await enter(0);draw();
}
start().catch(e=>{$('status').textContent=e.message;});
