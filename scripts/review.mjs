import {allItems} from '../src/experience.mjs';
import fs from 'node:fs/promises';
import {inspectPackage} from './package-review.mjs';
import {MAX_TOTAL} from '../src/contract.mjs';
const file=process.argv[2];
try {
  if(!file)throw Error('Usage: npm run review -- path/to/package.zip');
  const st=await fs.lstat(file);if(!st.isFile()||st.size>MAX_TOTAL+2*1024*1024)throw Error('Invalid archive file or size');
  const {manifest,space,preview}=inspectPackage(await fs.readFile(file));
  console.log('Package integrity verified (no files extracted): '+manifest.slug);
  console.log(space.sale.length+' native-profile room(s), '+allItems(preview).length+' item(s). Profile v'+preview.version+'.');
  if(preview.version===2){console.log('Empty model + '+preview.layouts.length+' named layout(s); '+preview.doors.length+' door pair(s).');for(const l of preview.layouts)console.log('Layout '+l.id+': '+l.items.length+' work(s)');for(const p of preview.featureProposals??[])console.log('Needs integration: '+p.title);}
  console.log('Only space.json is a native candidate. Verify rights, actual asset safety, compatibility, navigation, and the design in the production renderer before approval.');
} catch(e){console.error(e.message);process.exitCode=1;}
