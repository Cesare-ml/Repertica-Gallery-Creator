import fs from 'node:fs/promises';
import path from 'node:path';
import {allItems} from '../src/experience.mjs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {zipSync} from 'fflate';
import {SLUG,MAX_ASSET,MAX_TOTAL,validate,checkGLB} from '../src/contract.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const projects=path.join(root,'public','galleries');
const [command,slug]=process.argv.slice(2);
const digest=b=>createHash('sha256').update(b).digest('hex');
async function regular(dir,name,max,optional=false) {
  const f=path.join(dir,name);
  let stat;
  try {stat=await fs.lstat(f);} catch(e){if(optional&&e.code==='ENOENT')return null;throw e;}
  if (!stat.isFile() || stat.size>max || !(await fs.realpath(f)).startsWith(dir+path.sep)) throw Error('Unsafe or oversized file: '+name);
  return fs.readFile(f);
}
async function load() {
  const dir=path.join(projects,slug);
  if (!(await fs.lstat(dir)).isDirectory() || await fs.realpath(dir)!==dir) throw Error('Invalid project directory');
  const files={};
  for(const name of ['space.json','preview.json'])files[name]=await regular(dir,name,256*1024);
  const space=JSON.parse(files['space.json']),preview=JSON.parse(files['preview.json']);
  const errors=validate(space,preview);
  if(errors.length)throw Error(errors.join('\n'));
  const design=await regular(dir,'design.md',128*1024,true);if(design)files['design.md']=design;
  let total=0;
  for(const item of allItems(preview)) {
    if(!item.asset || files[item.asset])continue;
    const b=await regular(dir,item.asset,MAX_ASSET);
    total+=b.length;if(total>MAX_TOTAL)throw Error('Asset budget exceeded');
    if(item.asset.toLowerCase().endsWith('.glb'))checkGLB(b);
    files[item.asset]=b;
  }
  return {files,space,preview};
}
async function main(){
  if(!['new','validate','export'].includes(command)||!slug||!SLUG.test(slug))throw Error('Usage: npm run new|validate|export -- <lowercase-slug>');
  if(command==='new'){
    const dir=path.join(projects,slug);
    await fs.mkdir(dir);
    const base=JSON.parse(await fs.readFile(path.join(projects,'heart-demo','space.json'),'utf8'));
    base.nome={it:slug,en:slug};base.descrizione={it:'Galleria in lavorazione',en:'Gallery in progress'};base.sale=base.sale.slice(0,1);
    await fs.writeFile(path.join(dir,'space.json'),JSON.stringify(base,null,2)+'\n');
    await fs.writeFile(path.join(dir,'preview.json'),JSON.stringify({version:2,items:[],doors:[],layouts:[],featureProposals:[]},null,2)+'\n');
    await fs.writeFile(path.join(dir,'design.md'),'# Design intent\n\nDocument your concept, rights and native compatibility gaps here.\n');
    await fs.mkdir(path.join(dir,'assets'));
    console.log('Created '+slug+'; preview at /?gallery='+slug);return;
  }
  const {files,space,preview}=await load();
  console.log('Valid native-profile data: '+space.sale.length+' room(s); '+allItems(preview).length+' template/layout item(s). Human compatibility and rights review still required.');
  if(command==='export'){
    const manifest={format:'repertica-gallery-creator',version:1,slug,status:'review-required',nativeProfile:'built-space-v1',nativeCandidate:'space.json',previewOnly:['preview.json','assets/'],files:Object.entries(files).map(([name,b])=>({name,bytes:b.length,sha256:digest(b)}))};
    const zip=zipSync({...files,'manifest.json':new TextEncoder().encode(JSON.stringify(manifest,null,2)+'\n')},{level:6});
    const out=path.join(root,'exports');await fs.mkdir(out,{recursive:true});
    const target=path.join(out,slug+'.zip');await fs.writeFile(target,zip);
    console.log('Review package: '+target);
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
