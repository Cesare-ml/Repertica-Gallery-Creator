import {validateExperience} from './experience.mjs';
export const SLUG = /^(?=.{1,63}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ASSET = /^assets\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}\.(glb|stl|png|jpe?g|webp)$/i;
export const MAX_ASSET = 20 * 1024 * 1024;
export const MAX_TOTAL = 80 * 1024 * 1024;
const floors = ['legno-chiaro','legno-scuro','pietra','cemento'];
const lights = ['calda','neutra'];
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const number = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const only = (v, keys) => object(v) && Object.keys(v).every(k => keys.includes(k));
const bilingual = (v, max) => only(v,['it','en']) && str(v.it,max) && str(v.en,max);
export function validate(space,preview){return preview?.version===2?validateExperience(space,preview,validateCore):validateCore(space,preview);}
function validateCore(space, preview) {
  const errors = [];
  if (!only(space,['tipo','nome','descrizione','sale']) || space.tipo !== 'su-misura' || !bilingual(space.nome,2000) || !bilingual(space.descrizione,2000)) errors.push('Invalid space header');
  if (!Array.isArray(space?.sale) || !number(space.sale.length,1,4)) return [...errors,'Expected 1–4 rooms'];
  space.sale.forEach((r,i) => {
    if (!only(r,['nome','larghezzaM','profonditaM','altezzaM','pareti','pavimento','luce','panca','piante','opereMassime']) || !bilingual(r.nome,40) || !number(r.larghezzaM,6,14) || !number(r.profonditaM,5,12) || !number(r.altezzaM,3.5,5) || typeof r.pareti !== 'string' || !/^#[0-9a-f]{6}$/i.test(r.pareti) || !floors.includes(r.pavimento) || !lights.includes(r.luce) || typeof r.panca !== 'boolean' || !Number.isInteger(r.piante) || !number(r.piante,0,3) || (r.opereMassime !== undefined && (!Number.isSafeInteger(r.opereMassime) || r.opereMassime < 0))) errors.push('Invalid room '+i);
  });
  if (errors.length) return errors;
  if (!only(preview,['version','items','roomProfiles']) || preview.version !== 1 || !Array.isArray(preview.items) || preview.items.length > 100) return ['Invalid preview (version 1, up to 100 items)'];
  const color = v => typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v);
  if(preview.roomProfiles!==undefined){
    if(!Array.isArray(preview.roomProfiles)||preview.roomProfiles.length>space.sale.length)errors.push('Invalid roomProfiles');
    else{const used=new Set();for(const q of preview.roomProfiles){
      if(!only(q,['room','ceiling','floorColor','wallColor','lightColor','lightIntensity','skylight'])||!Number.isInteger(q.room)||!space.sale[q.room]||used.has(q.room)||['ceiling','skylight'].some(k=>q[k]!==undefined&&typeof q[k]!=='boolean')||['floorColor','wallColor','lightColor'].some(k=>q[k]!==undefined&&!color(q[k]))||(q.lightIntensity!==undefined&&!number(q.lightIntensity,0,5)))errors.push('Invalid room profile');
      else used.add(q.room);
    }}
  }
  const ids = new Set();
  for (const p of preview.items) {
    const common = ['id','kind','title','room','sample','asset','license','credit','widthM','heightM','color','roughness','metalness'];
    const extra = p?.kind === 'painting' ? ['wall','offsetM','centerHeightM'] : ['xM','zM','depthM','shape','yM','rotationDeg','solid'];
    if (!only(p,[...common,...extra]) || typeof p.id !== 'string' || !SLUG.test(p.id) || ids.has(p.id) || !['painting','sculpture','prop','architecture'].includes(p.kind) || !str(p.title,160) || !Number.isInteger(p.room) || !space.sale[p.room] || typeof p.sample !== 'boolean' || !number(p.widthM,0.01,14) || !number(p.heightM,0.01,5)) {errors.push('Invalid or duplicate preview item'); continue;}
    ids.add(p.id);
    if((p.color!==undefined&&!color(p.color))||['roughness','metalness'].some(k=>p[k]!==undefined&&!number(p[k],0,1)))errors.push(p.id+': invalid material');
    if(p.kind!=='painting'&&((p.shape!==undefined&&!['box','cylinder','sphere','cone','torus','arch'].includes(p.shape))||(p.yM!==undefined&&!number(p.yM,0,5))||(p.rotationDeg!==undefined&&!number(p.rotationDeg,-360,360))||(p.solid!==undefined&&typeof p.solid!=='boolean')))errors.push(p.id+': invalid architectural placement');
    const r = space.sale[p.room];
    if (p.asset !== undefined && (typeof p.asset !== 'string' || !ASSET.test(p.asset) || !str(p.license,300) || !str(p.credit,300) || !(p.kind === 'painting' ? /\.(png|jpe?g|webp)$/i : /\.(glb|stl)$/i).test(p.asset))) errors.push(p.id+': invalid local asset or missing rights metadata');
    if (p.kind === 'painting') {
      const wallWidth = ['back','front'].includes(p.wall) ? r.larghezzaM : r.profonditaM;
      if (!['back','front','left','right'].includes(p.wall) || !number(p.offsetM,-wallWidth/2,wallWidth/2) || !number(p.centerHeightM,0,r.altezzaM) || Math.abs(p.offsetM)+p.widthM/2>wallWidth/2 || p.centerHeightM-p.heightM/2<0 || p.centerHeightM+p.heightM/2>r.altezzaM) errors.push(p.id+': painting exceeds wall');
    } else {
      if (!number(p.depthM,0.01,12) || !number(p.xM,-r.larghezzaM/2,r.larghezzaM/2) || !number(p.zM,-r.profonditaM/2,r.profonditaM/2) || Math.abs(p.xM)+p.widthM/2>r.larghezzaM/2 || Math.abs(p.zM)+p.depthM/2>r.profonditaM/2 || p.heightM+(p.yM??0)>r.altezzaM) errors.push(p.id+': object exceeds room');
    }
  }
  return errors;
}
export function checkGLB(bytes) {
  const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (v.byteLength < 20 || v.getUint32(0,true)!==0x46546c67 || v.getUint32(4,true)!==2 || v.getUint32(8,true)!==v.byteLength || v.getUint32(16,true)!==0x4e4f534a) throw Error('Invalid GLB header');
  const len=v.getUint32(12,true);
  if (len>v.byteLength-20) throw Error('Invalid GLB JSON length');
  // GLTFLoader reads the last JSON chunk: allow only the one checked below, plus an optional BIN.
  let offset=12;
  for (let n=0; offset<v.byteLength; n++) {
    if (n>1 || offset+8>v.byteLength || (n===1 && v.getUint32(offset+4,true)!==0x004e4942)) throw Error('GLB must contain one JSON chunk and at most one binary chunk');
    offset+=8+v.getUint32(offset,true);
  }
  if (offset!==v.byteLength) throw Error('Invalid GLB chunk length');
  const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)));
  const scan=x=>{if(x&&typeof x==='object'){if(Object.hasOwn(x,'uri'))throw Error('GLB must not reference URIs');for(const y of Object.values(x))scan(y);}};
  scan(doc);
  if ([...(doc.extensionsRequired??[]),...(doc.extensionsUsed??[])].some(x=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(x))) throw Error('Use an uncompressed GLB with standard textures');
}
