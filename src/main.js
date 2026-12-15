import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {SLUG,validate,MAX_ASSET,checkGLB} from './contract.mjs';
import {primitive} from './geometry.mjs';
import {VISITOR,crossesDoor,roomCamera,walkable,clearSegment,route} from './navigation.mjs';
import {createVisitor} from './visitor.js';
import {doorEnds,doorPoint,sceneForLayout} from './experience.mjs';
import {installInteractions} from './interactions.js';
import {createTrail} from './trail.js';
import {installArtworkInspector} from './artwork-inspector.js';
import {createAvatar} from './avatar-kit.mjs';
import {mountAvatarButton} from './avatar-studio.js';
import {clampPitch,installViewControls,roomPlanes} from './view-controls.mjs';
import './style.css';
import './view-controls.css';
import {$,query,slug,setSlug,lang,t,help,syncLocation,prepareUI,showIssue,describeRoom} from './preview.js';
import {getResource,installPackages,templateSlug} from './packages.js';
prepareUI();
let packageBytes=null;
const floors={'legno-chiaro':0xd9c7aa,'legno-scuro':0x795b44,pietra:0xbcbab1,cemento:0x9a9993};
let controls;
function releaseInput(){controls?.reset();}
let space,preview,project,interactions,interactiveMeshes=[],renderer,scene,camera,room,roomIndex=0,colliders=[],yaw=0,pitch=0,mode='third',loading=false,visitor,floorMesh,path=[],arrival=null,artMeshes=[],portalMeshes=[],trail,inspector;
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
async function bytes(asset){if(packageBytes)return packageBytes(asset);const r=await getResource(base+asset,{redirect:'error'});if(!r.ok)throw Error('Cannot read '+asset);const size=Number(r.headers.get('content-length'));if(size>MAX_ASSET)throw Error('Oversized asset');const b=new Uint8Array(await r.arrayBuffer());if(b.length>MAX_ASSET)throw Error('Oversized asset');return b;}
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
  obj.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    mesh.castShadow=!materials.some(m=>m?.name?.startsWith('inside:'));
  });
  const bounds=new T.Box3().setFromObject(obj),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(![size.x,size.y,size.z,center.x,center.y,center.z].every(Number.isFinite)||Math.min(size.x,size.y,size.z)<1e-8)throw Error('Degenerate model: '+p.id);
  const pivot=new T.Group(),scaled=new T.Group();scaled.add(obj);scaled.scale.set(p.widthM/size.x,p.heightM/size.y,p.depthM/size.z);
  scaled.position.set(-center.x*scaled.scale.x,-bounds.min.y*scaled.scale.y,-center.z*scaled.scale.z);pivot.add(scaled);
  pivot.position.set(p.xM,p.yM??0,p.zM);pivot.rotation.y=T.MathUtils.degToRad(p.rotationDeg??0);scene.add(pivot);if(p.interaction){pivot.userData.interactive=p;interactiveMeshes.push(pivot);interactions.register(p,pivot,scene);}
  if(p.kind==='sculpture'){pivot.userData.art=p;artMeshes.push(pivot);}
  if(p.solid!==false&&(p.yM??0)<1.9){const a=pivot.rotation.y;obstacle(p.xM,p.zM,Math.abs(Math.cos(a))*p.widthM+Math.abs(Math.sin(a))*p.depthM,Math.abs(Math.sin(a))*p.widthM+Math.abs(Math.cos(a))*p.depthM);}
}
let avatarCode='';
const createActor=()=>avatarCode?createAvatar(avatarCode):createVisitor();

function disposeTree(group){
  const resources=new Set();
  group.traverse(object=>{
    if(object.geometry)resources.add(object.geometry);
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      if(!material)continue;
      resources.add(material);
      for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
    }
  });
  for(const resource of resources)resource.dispose();
}

function removeVisitor(){
  if(!visitor)return;
  const {root}=visitor;
  const custom=root.userData.visual==='avatar';
  root.removeFromParent();
  visitor.dispose?.();
  // Custom avatars own their meshes. The default visitor leaves its fallback
  // geometry attached even after any asynchronously loaded visual is released.
  if(!custom)disposeTree(root);
  visitor=null;
}

function changeAvatar(code){
  if(code===avatarCode)return;
  avatarCode=code;
  // A room still loading will create its visitor from the latest selection.
  if(loading||!visitor)return;
  const next=createActor();
  next.root.position.copy(visitor.root.position);
  next.root.quaternion.copy(visitor.root.quaternion);
  next.root.visible=visitor.root.visible;
  if(sitting)next.setSeated(true,sitting.interaction.seatHeightM);
  removeVisitor();
  visitor=next;
  scene.add(visitor.root);
}

function dispose(){
  removeVisitor();
  if(scene)disposeTree(scene);
}
async function enter(i,fromBack=false,entry=null){
  if(loading)return;
  loading=true;
  $('layout').disabled=true;
  $('progress').hidden=false;
  $('problem').hidden=true;
  $('warnings').textContent='';
  $('stage').setAttribute('aria-busy','true');
  releaseInput();
  try{
    standUp();dispose();roomIndex=i;room=space.sale[i];scene=new T.Scene();scene.background=new T.Color('#f3f1ea');
    colliders=[];artMeshes=[];portalMeshes=[];path=[];arrival=null;inspector.reset();interactions.reset();interactiveMeshes=[];trail=createTrail(scene);$('stage').dataset.route='idle';const w=room.larghezzaM,d=room.profonditaM,h=room.altezzaM;
    const q=preview.roomProfiles?.find(x=>x.room===i)??{},wall=q.wallColor??room.pareti;
    if(q.outdoor)scene.background=new T.Color(q.skyColor??'#b6d5e8');
    floorMesh=box(w,.12,d,0,-.06,0,q.floorColor??floors[room.pavimento]);floorMesh.receiveShadow=true;
    const frontBack=(z,portal,cutaway)=>{
      const part=(ww,hh,x,y)=>{const a=box(ww,hh,.15,x,y,z,wall);a.userData.wall=cutaway;};
      if(!portal){part(w,h,0,h/2);return;}
      const half=1.1,doorH=2.3,side=w/2-half;
      part(side,h,-(half+side/2),h/2);part(side,h,half+side/2,h/2);part(2*half,h-doorH,0,doorH+(h-doorH)/2);
    };
    if(preview.version===1){
    frontBack(-d/2-.075,i<space.sale.length-1,false);
    box(.15,h,d,-w/2-.075,h/2,0,wall);
    box(.15,h,d,w/2+.075,h/2,0,wall).userData.wall=true;
    frontBack(d/2+.075,i>0,true);
    for(const dir of [-1,1]){if(dir<0?i>=space.sale.length-1:i===0)continue;const portal=new T.Mesh(new T.PlaneGeometry(2.2,2.3),new T.MeshBasicMaterial({transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));portal.position.set(0,1.15,dir*d/2);portal.userData.dir=dir;portalMeshes.push(portal);scene.add(portal);box(1.35,.013,.18,0,.007,dir*(d/2-.38),0x9d8862);}
    }else{
      const ends=doorEnds(preview,i);
      for(const side of ['back','front','left','right']){
        const along=['back','front'].includes(side),length=along?w:d,cutaway=['front','right'].includes(side);
        const ds=ends.filter(e=>e.wall===side).sort((a,b)=>a.offsetM-b.offsetM);
        const part=(start,end,height,y)=>{if(q.outdoor||end-start<.001)return;const pos=doorPoint({wall:side,offsetM:(start+end)/2},room,-.075);const m=box(along?end-start:.15,height,along?.15:end-start,pos[0],y,pos[1],wall);m.userData.wall=cutaway;};
        let cursor=-length/2;
        for(const e of ds){
          const l=e.offsetM-e.widthM/2,r=e.offsetM+e.widthM/2;
          part(cursor,l,h,h/2);part(l,r,h-e.heightM,e.heightM+(h-e.heightM)/2);cursor=r;
          const pos=doorPoint(e,room,0),inside=doorPoint(e,room,.38);
          const hit=new T.Mesh(new T.PlaneGeometry(e.widthM,e.heightM),new T.MeshBasicMaterial({transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));
          hit.position.set(pos[0],e.heightM/2,pos[1]);if(!along)hit.rotation.y=Math.PI/2;hit.userData.door=e;portalMeshes.push(hit);scene.add(hit);
          box(along?e.widthM:.18,.02,along?.18:e.widthM,inside[0],.011,inside[1],0xb79a66);
          if(q.outdoor){for(const offset of [l,r]){const pt=doorPoint({...e,offsetM:offset},room,.08);box(.14,e.heightM,.14,pt[0],e.heightM/2,pt[1],0x8c795d);}box(along?e.widthM:.14,.14,along?.14:e.widthM,pos[0],e.heightM,pos[1],0x8c795d);}
        }
        part(cursor,length/2,h,h/2);
      }
    }
    if(q.ceiling){if(q.skylight){for(const x of [-w*.375,w*.375])box(w*.25,.15,d,x,h+.075,0,wall).userData.wall=true;for(const z of [-d*.375,d*.375])box(w*.5,.15,d*.25,0,h+.075,z,wall).userData.wall=true;}else box(w,.15,d,0,h+.075,0,wall).userData.wall=true;}
    if(room.panca){box(2,.46,.65,.3,.23,.9,0x806d55).castShadow=true;obstacle(.3,.9,2,.65);}
    for(let n=0;n<room.piante;n++){
      const x=n===0?-w/2+.75:w/2-.75,z=n===2?-d/2+.75:d/2-.75;
      const pot=new T.Mesh(new T.CylinderGeometry(.24,.2,.4,16),material(0x715f48));pot.position.set(x,.2,z);pot.castShadow=true;scene.add(pot);
      const leaf=new T.Mesh(new T.IcosahedronGeometry(.48,2),material(0x566a49));leaf.position.set(x,.95,z);leaf.castShadow=true;scene.add(leaf);obstacle(x,z,.96,.96);
    }
    const warm=room.luce==='calda';
    scene.add(new T.HemisphereLight(q.lightColor??(warm?0xffead5:0xf6f7ff),0x62615b,q.lightIntensity??2.1));
    const key=new T.DirectionalLight(q.lightColor??(warm?0xffdfb9:0xffffff),q.skylight?3:2);key.position.set(w/3,h*2,d/3);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.018;key.shadow.radius=3;key.shadow.camera.left=-w;key.shadow.camera.right=w;key.shadow.camera.top=d;key.shadow.camera.bottom=-d;scene.add(key);
    const works=preview.items.filter(p=>p.room===i);const failures=[];
    for(let j=0;j<works.length;j++){try{await item(works[j],j);}catch(e){failures.push(works[j].title+' · '+e.message);}}
    const spawnZ=fromBack?-d/2+.65:d/2-.65;
    const freeSpawn=(x,z)=>walkable(x,z,w,d,colliders,.35);
    const candidates=entry?[doorPoint(entry,room,.65),[0,spawnZ]]:[[0,spawnZ]];
    for(let z=-d/2+.5;z<d/2-.35;z+=.5)for(let x=-w/2+.5;x<w/2-.35;x+=.5)candidates.push([x,z]);
    const spawn=candidates.find(([x,z])=>freeSpawn(x,z));
    if(!spawn)throw Error(t('No free space to enter this room','Nessuno spazio libero per entrare nella sala'));
    walk.set(spawn[0],0,spawn[1]);yaw=entry?({back:Math.PI,left:-Math.PI/2,right:Math.PI/2,front:0})[entry.wall]:fromBack?Math.PI:0;pitch=0;visitor=createActor();visitor.root.position.copy(walk);visitor.root.rotation.y=yaw+Math.PI;scene.add(visitor.root);setMode(mode);
    $('selection').textContent='';
    inspector.setWorks(artMeshes.map(mesh=>mesh.userData.art));
    interactions.setDoors(doorEnds(preview,i),selectDoor,space);
    $('navigation-status').textContent='';
    describeRoom(room,i,space.sale.length,works,artMeshes.length,failures);
  }catch(error){
    dispose();
    scene=null;
    showIssue(error);
    throw error;
  }finally{
    loading=false;
    $('layout').disabled=false;
    $('progress').hidden=true;
    $('stage').setAttribute('aria-busy','false');
  }
}
function expandView(expand){
  releaseInput();
  document.body.toggleAttribute('data-expanded',expand);
  const button=$('expand-view');
  button.title=expand?t('Show controls','Mostra comandi'):t('Expand view','Espandi visita');
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-expanded',String(expand));
}
function setMode(next){
  if(next!=='first'&&document.body.hasAttribute('data-expanded'))expandView(false);
  releaseInput();
  mode=next;
  document.body.dataset.view=mode;
  for(const button of $('modes').children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  $('controls').textContent=mode==='first'?t(
    'Drag or use Shift + arrows to look. Walk with WASD, arrows or the stick. Tap the floor, artworks or doors.',
    'Trascina o usa Maiusc + frecce per guardarti attorno. Cammina con WASD, frecce o joystick. Tocca il pavimento, le opere o le porte.'
  ):help[mode];
  if(!packageBytes)syncLocation(roomIndex,mode,$('layout').value);
  if(!scene)return;visitor.root.visible=mode!=='first';
  scene.traverse(o=>{if(o.userData.wall||o.userData.cutaway)o.visible=mode==='first';});
  clearRoute();updateCamera();
}
function updateCamera(){
  if(mode==='third'){const c=roomCamera(room.larghezzaM,room.profonditaM,room.altezzaM,camera.aspect);camera.fov=c.fov;camera.position.set(...c.position);camera.lookAt(...c.target);}
  else if(mode==='overview'){camera.fov=45;const size=Math.max(room.larghezzaM,room.profonditaM)*Math.max(1,1.35/camera.aspect);camera.position.set(size*.70,size*1.45,size*.70);camera.lookAt(0,0,0);}
  else{camera.near=.05;camera.far=200;camera.fov=65;camera.position.set(walk.x,1.65,walk.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);}
  if(mode!=='first'){
    const {x,y,z}=camera.position;
    const distance=Math.hypot(x,y-(mode==='third'?room.altezzaM*.22:0),z);
    const planes=roomPlanes(distance,room.larghezzaM,room.profonditaM,room.altezzaM);
    camera.near=planes.near;
    camera.far=planes.far;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function clearRoute(){path=[];arrival=null;trail?.clear();$('stage').dataset.route='idle';}
function moveTo(x,z,done=null){
  standUp();
  const r=VISITOR.radius,w=room.larghezzaM,d=room.profonditaM;
  x=T.MathUtils.clamp(x,-w/2+r+.001,w/2-r-.001);z=T.MathUtils.clamp(z,-d/2+r+.001,d/2-r-.001);
  const next=route([walk.x,walk.z],[x,z],w,d,colliders);if(!next)return false;
  path=next;arrival=done;trail?.show([walk.x,walk.z],next);$('stage').dataset.route='moving';$('navigation-status').textContent='';return true;
}
function changeRoom(dir){enter(roomIndex-dir,dir>0).catch(showIssue);}
function selectPortal(dir){if(!moveTo(0,dir*(room.profonditaM/2-.30),()=>changeRoom(dir))){clearRoute();$('navigation-status').textContent=t('Passage is blocked','Il passaggio è bloccato');}}
function selectDoor(e){if(!scene||loading)return;if(mode==='overview')setMode('third');const [x,z]=doorPoint(e,room,.36);if(!moveTo(x,z,()=>enter(e.target.room,false,e.target).catch(showIssue))){clearRoute();$('navigation-status').textContent=t('Passage is blocked','Il passaggio è bloccato');}}
let sitting=null;
function standUp(){if(!sitting)return;visitor.setSeated?.(false);visitor.root.position.copy(walk);sitting=null;$('stand').hidden=true;}
function activateObject(p){
  if(loading||!scene)return;if(mode==='overview')setMode('third');standUp();const gap=Math.max(p.widthM,p.depthM)/2+.65;
  const targets=[[p.xM,p.zM+gap],[p.xM+gap,p.zM],[p.xM-gap,p.zM],[p.xM,p.zM-gap]];
  if(!targets.some(t=>moveTo(...t,()=>{if(p.interaction.kind==='seat'){sitting=p;visitor.root.position.set(p.xM,0,p.zM);visitor.root.rotation.y=T.MathUtils.degToRad(p.rotationDeg??0);visitor.setSeated?.(true,p.interaction.seatHeightM);$('stand').hidden=false;}else interactions.activate(p);})))$('navigation-status').textContent=t('Object is unreachable','Oggetto irraggiungibile');
}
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
  if(!reached){clearRoute();$('navigation-status').textContent=t('No clear route to this artwork','Percorso verso l’opera bloccato');}
  highlightArt(p);
}
function highlightArt(p){
  $('selection').textContent=p.title;
  inspector.select(p,artMeshes.find(mesh=>mesh.userData.art===p)?.userData.artTexture?.image);
}
function clickScene(e){
  if(mode==='overview'||loading||!scene)return;
  const rect=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
  const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
  const hits=ray.intersectObjects([floorMesh,...portalMeshes,...artMeshes,...interactiveMeshes],true).filter(h=>visible(h.object));const hit=hits[0];if(!hit)return;
  let o=hit.object;while(o&&!o.userData.art&&!o.userData.door&&!o.userData.interactive&&o.userData.dir===undefined&&o!==floorMesh)o=o.parent;
  if(o?.userData.door){selectDoor(o.userData.door);return;}
  if(o?.userData.interactive){activateObject(o.userData.interactive);return;}
  if(o?.userData.art){
    if(mode==='first'){
      clearRoute();
      highlightArt(o.userData.art);
      $('observe').click();
    }else selectArt(o.userData.art);
    return;
  }
  if(o?.userData.dir!==undefined){selectPortal(o.userData.dir);return;}
  if(o===floorMesh){const z=hit.point.z;if(preview.version===1&&Math.abs(hit.point.x)<1.1&&Math.abs(z)>room.profonditaM/2-.6&&((z<0&&roomIndex<space.sale.length-1)||(z>0&&roomIndex>0)))selectPortal(Math.sign(z));else if(!moveTo(hit.point.x,z)){clearRoute();$('navigation-status').textContent=t('Destination is blocked','Destinazione bloccata');}}
}
function draw(){
  requestAnimationFrame(draw);const dt=Math.min(clock.getDelta(),.05);if(!scene||loading||$('rp-wardrobe')?.open||document.getElementById('hanging')?.open)return;
  const oldX=walk.x,oldZ=walk.z;
  if(mode!=='overview'){
    const {forward:f,right:strafe}=controls.sample(dt);
    const w=room.larghezzaM,d=room.profonditaM;
    const clear=(x,z)=>clearSegment([walk.x,walk.z],[x,z],w,d,colliders);
    if(f||strafe){
      standUp();clearRoute();
      const angle=mode==='first'?yaw:0,speed=VISITOR.speed*dt/Math.max(1,Math.hypot(f,strafe));
      const dx=(-Math.sin(angle)*f+Math.cos(angle)*strafe)*speed,dz=(-Math.cos(angle)*f-Math.sin(angle)*strafe)*speed;
      if(preview.version===1&&Math.abs(walk.x)<.8&&walk.z+dz<-d/2+.30&&dz<0&&roomIndex<space.sale.length-1){changeRoom(-1);return;}
      if(preview.version===1&&Math.abs(walk.x)<.8&&walk.z+dz>d/2-.30&&dz>0&&roomIndex>0){changeRoom(1);return;}
      if(preview.version===2){
        for(const portal of portalMeshes){
          const e=portal.userData.door;
          if(crossesDoor(e,w,d,walk.x,walk.z,dx,dz)){
            enter(e.target.room,false,e.target).catch(showIssue);
            return;
          }
        }
      }
      if(clear(walk.x+dx,walk.z))walk.x+=dx;if(clear(walk.x,walk.z+dz))walk.z+=dz;
    }else if(path.length){
      const [x,z]=path[0],dist=Math.hypot(x-walk.x,z-walk.z),step=VISITOR.speed*dt;
      if(dist<=step){walk.x=x;walk.z=z;path.shift();}
      else if(dist>0){walk.x+=(x-walk.x)*step/dist;walk.z+=(z-walk.z)*step/dist;}
    }
    if(!sitting)visitor.root.position.copy(walk);visitor.update(walk.x-oldX,walk.z-oldZ,dt);
    if(!path.length){trail?.clear();$('stage').dataset.route='idle';if(arrival){const done=arrival;arrival=null;done();if(loading)return;}}
  }
  $('stage').dataset.visitorVisual=visitor?.root.userData.visual??'procedural';
  $('stage').dataset.visitorX=walk.x.toFixed(3);$('stage').dataset.visitorZ=walk.z.toFixed(3);
  updateCamera();renderer.render(scene,camera);
}
async function openProject(data){
  if(loading)throw Error(t('Wait for the room to load.','Attendi il caricamento della sala.'));
  if(!SLUG.test(data.slug))throw Error(t('Invalid gallery name','Nome della galleria non valido'));
  const errors=validate(data.space,data.preview);
  if(errors.length)throw Error(errors.join('\n'));
  space=data.space;
  project=data.preview;
  setSlug(data.slug);
  packageBytes=data.assetBytes??null;
  $('language').hidden=!!packageBytes&&!data.initial;
  $('project-name').textContent=space.nome[lang];
  $('project-id').textContent=slug+(packageBytes?' · ZIP':'');
  $('slug').value=slug;
  const select=$('layout');
  select.replaceChildren();
  $('layout-control').hidden=project.version!==2;
  preview=project;
  if(project.version===2){
    for(const l of [{id:'empty',title:t('Empty template','Modello vuoto')},...project.layouts]){
      select.add(new Option(l.title,l.id));
    }
    const requested=packageBytes?data.layout:query.get('layout');
    select.value=requested==='empty'||project.layouts.some(l=>l.id===requested)?requested:project.layouts[0]?.id??'empty';
    preview=sceneForLayout(project,select.value);
  }
  $('rooms').replaceChildren();
  space.sale.forEach((room,i)=>{
    const b=document.createElement('button');
    b.textContent=room.nome[lang];
    b.addEventListener('click',()=>enter(i).catch(showIssue));
    $('rooms').append(b);
  });
  $('room-panel').hidden=false;
  const requestedRoom=packageBytes?data.room:Number(query.get('room'))-1;
  const view=data.view??query.get('view');
  mode=['overview','first'].includes(view)?view:'third';
  await enter(Number.isInteger(requestedRoom)&&space.sale[requestedRoom]?requestedRoom:0);
}
async function start(){
  interactions=installInteractions({lang,onSelect:activateObject,key:()=>location.pathname+'|'+(packageBytes?'zip|':'')+slug});
  $('stand').addEventListener('click',standUp);
  inspector=installArtworkInspector({lang,onSelect:selectArt,onOpen:releaseInput});
  $('layout').addEventListener('change',()=>{
    if(loading)return;
    preview=sceneForLayout(project,$('layout').value);
    enter(roomIndex).catch(showIssue);
  });
  try{renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});}
  catch{throw Error(t('3D is unavailable. Try a browser with WebGL 2 and hardware acceleration enabled.','Grafica 3D non disponibile. Prova un browser con WebGL 2 e accelerazione hardware attivi.'));}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  $('stage').append(renderer.domElement);camera=new T.PerspectiveCamera(22.1,1,.1,250);
  const wardrobe=mountAvatarButton({host:document.querySelector('header'),lang,onChange:changeAvatar});
  if(query.get('avatar')==='1'&&query.get('models')!=='1'){
    const url=new URL(location.href);
    url.searchParams.delete('avatar');
    if(url.protocol!=='file:')history.replaceState(null,'',url);
    wardrobe.button.click();
  }
  const resize=()=>{
    releaseInput();
    const w=$('stage').clientWidth,h=$('stage').clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe($('stage'));
  resize();
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',t('3D preview','Anteprima 3D'));
  canvas.setAttribute('aria-describedby','controls');
  canvas.addEventListener('webglcontextlost',()=>showIssue(Error(t('3D connection lost. Reload the preview.','Connessione 3D interrotta. Ricarica l’anteprima.'))));
  const look=(dx,dy,level=false)=>{
    yaw+=dx;
    pitch=level?0:clampPitch(pitch+dy);
  };
  controls=installViewControls({canvas,first:()=>mode==='first',ready:()=>scene&&!loading,look,tap:clickScene,t});
  const toggle=document.createElement('button');
  toggle.id='expand-view';
  toggle.type='button';
  toggle.setAttribute('aria-controls','viewport');
  toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/><path d="M4 10h6V4m4 0v6h6m0 4h-6v6m-4 0v-6H4"/></svg>';
  $('viewport').append(toggle);
  expandView(false);
  toggle.onclick=()=>expandView(!document.body.hasAttribute('data-expanded'));
  addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.body.hasAttribute('data-expanded')&&!document.querySelector('dialog[open]')){
      expandView(false);
      toggle.focus({preventScroll:true});
    }
  });
  for(const button of $('modes').children)button.addEventListener('click',()=>{if(scene&&!loading)setMode(button.dataset.mode);});
  $('capture').addEventListener('click',()=>{if(!scene||loading)return;renderer.render(scene,camera);renderer.domElement.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=slug+'-room-'+(roomIndex+1)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
  draw();
  if(templateSlug)return installPackages(openProject);
  try{
    if(!SLUG.test(slug))throw Error(t('Invalid gallery name','Nome della galleria non valido'));
    const json=async name=>{
      const response=await getResource(base+name,{redirect:'error'});
      if(!response.ok||response.headers.get('content-type')?.includes('text/html'))
        throw Error(t('Gallery not found — ','Galleria non trovata — ')+slug);
      return response.json();
    };
    const [space,preview]=await Promise.all([json('space.json'),json('preview.json')]);
    await openProject({space,preview,slug});
  }finally{installPackages(openProject);}
}
start().catch(showIssue);
