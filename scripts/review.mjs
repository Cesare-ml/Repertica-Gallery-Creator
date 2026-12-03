import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import {ASSET,SLUG,MAX_ASSET,MAX_TOTAL,validate,checkGLB} from '../src/contract.mjs';
const allowed=new Set(['manifest.json','space.json','preview.json','design.md']);
const required=['manifest.json','space.json','preview.json'];
const maxPackage=MAX_TOTAL+2*1024*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
async function main(){
  const file=process.argv[2];if(!file)throw Error('Usage: npm run review -- path/to/package.zip');
  const st=await fs.lstat(file);if(!st.isFile()||st.size>maxPackage)throw Error('Invalid archive file or size');
  const data=await fs.readFile(file);const seen=new Set();let total=0;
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
    if(!row||typeof row.name!=='string'||row.name==='manifest.json'||listed.has(row.name)||!Object.hasOwn(files,row.name)||row.bytes!==files[row.name].length||row.sha256!==hash(files[row.name]))throw Error('Manifest hash or entry mismatch');
    listed.add(row.name);
  }
  const expected=new Set(['space.json','preview.json',...preview.items.map(p=>p.asset).filter(Boolean)]);
  if(Object.hasOwn(files,'design.md'))expected.add('design.md');
  if(expected.size!==listed.size||Object.keys(files).length!==expected.size+1||[...expected].some(x=>!listed.has(x)))throw Error('Unexpected, missing or unreferenced package files');
  for(const name of expected)if(/\.glb$/i.test(name))checkGLB(files[name]);
  console.log('Package integrity verified (no files extracted): '+manifest.slug);
  console.log(space.sale.length+' native-profile room(s), '+preview.items.length+' preview-only item(s).');
  console.log('Only space.json is a native candidate. Verify rights, actual asset safety, compatibility, navigation, and the design in the production renderer before approval.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
