import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectPackage} from './package-review.mjs';
import {SLUG,MAX_TOTAL} from '../src/contract.mjs';
const [file,slug]=process.argv.slice(2);
let target,created=false;
try{
  if(!file||!slug||!SLUG.test(slug))throw Error('Usage: npm run import -- path/to/package.zip <new-slug>');
  const st=await fs.lstat(file);if(!st.isFile()||st.size>MAX_TOTAL+2*1024*1024)throw Error('Invalid archive file or size');
  const {files}=inspectPackage(await fs.readFile(file));
  const root=await fs.realpath(fileURLToPath(new URL('../public/galleries/',import.meta.url)));
  target=path.join(root,slug);await fs.mkdir(target);created=true;
  await fs.mkdir(path.join(target,'assets'));
  for(const [name,b] of Object.entries(files)){if(name==='manifest.json')continue;await fs.writeFile(path.join(target,name),b,{flag:'wx'});}
  console.log('Imported local proposal: /?gallery='+slug+' (not published).');
}catch(e){if(created)await fs.rm(target,{recursive:true,force:true});console.error(e.message);process.exitCode=1;}
