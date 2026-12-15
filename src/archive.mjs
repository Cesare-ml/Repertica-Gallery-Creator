import {allItems} from './experience.mjs';
import {unzipSync,zipSync} from 'fflate';
import {ASSET,SLUG,MAX_ASSET,MAX_TOTAL,validate,checkGLB} from './contract.mjs';
const allowed=new Set(['manifest.json','space.json','preview.json','design.md']);
const required=['manifest.json','space.json','preview.json'];
export const maxPackage=MAX_TOTAL+2*1024*1024;
// This module runs in both the CLI and the local browser preview. No files are
// written or interpreted by either reader until all manifest hashes match.
export function readEnvelope(data){
  if(!(data instanceof Uint8Array)||data.length>maxPackage)throw Error('Invalid archive file or size');
  const seen=new Set();let total=0;
  const files=unzipSync(data,{filter(entry){
    const {name,originalSize}=entry;
    if(seen.has(name)||(!allowed.has(name)&&!ASSET.test(name))||seen.size>=104)throw Error('Unexpected or duplicate entry: '+name);
    const limit=ASSET.test(name)?MAX_ASSET:256*1024;
    if(!Number.isSafeInteger(originalSize)||originalSize<0||originalSize>limit)throw Error('Oversized entry: '+name);
    total+=originalSize;if(total>maxPackage)throw Error('Archive expansion budget exceeded');
    seen.add(name);return true;
  }});
  for(const name of required)if(!Object.hasOwn(files,name))throw Error('Missing '+name);
  const parse=name=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files[name]));
  const manifest=parse('manifest.json'),space=parse('space.json'),preview=parse('preview.json');
  if(manifest?.format!=='repertica-gallery-creator'||manifest.version!==1||manifest.nativeProfile!=='built-space-v1'||manifest.nativeCandidate!=='space.json'||manifest.status!=='review-required'||typeof manifest.slug!=='string'||!SLUG.test(manifest.slug)||!Array.isArray(manifest.files))throw Error('Invalid package manifest');
  const issues=validate(space,preview);if(issues.length)throw Error(issues.join('\n'));
  const listed=new Set();
  for(const row of manifest.files){
    if(!row||typeof row.name!=='string'||row.name==='manifest.json'||listed.has(row.name)||!Object.hasOwn(files,row.name)||row.bytes!==files[row.name].length||typeof row.sha256!=='string'||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('Manifest hash or entry mismatch');
    listed.add(row.name);
  }
  const expected=new Set(['space.json','preview.json',...allItems(preview).map(p=>p.asset).filter(Boolean)]);
  if(Object.hasOwn(files,'design.md'))expected.add('design.md');
  if(expected.size!==listed.size||Object.keys(files).length!==expected.size+1||[...expected].some(x=>!listed.has(x)))throw Error('Unexpected, missing or unreferenced package files');
  for(const name of expected)if(/\.glb$/i.test(name))checkGLB(files[name]);
  return {manifest,space,preview,files};
}

async function digest(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, n => n.toString(16).padStart(2, '0')).join('');
}

export async function inspectArchive(bytes) {
  const result = readEnvelope(bytes);
  for (const row of result.manifest.files) {
    if (await digest(result.files[row.name]) !== row.sha256) throw Error('Manifest hash or entry mismatch');
  }
  return result;
}

const encode = value => new TextEncoder().encode(JSON.stringify(value, null, 2) + '\n');

export async function packageProject(slug, files) {
  if (!SLUG.test(slug)) throw Error('Invalid project name');
  const manifest = {
    format: 'repertica-gallery-creator', version: 1, slug, status: 'review-required',
    nativeProfile: 'built-space-v1', nativeCandidate: 'space.json', previewOnly: ['preview.json', 'assets/'],
    files: []
  };
  for (const [name, data] of Object.entries(files)) {
    manifest.files.push({name, bytes: data.length, sha256: await digest(data)});
  }
  return zipSync({...files, 'manifest.json': encode(manifest)}, {level: 6});
}
