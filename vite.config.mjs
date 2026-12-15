import {defineConfig} from 'vite';
import {readdir, lstat, readFile} from 'node:fs/promises';
import {SLUG,validate} from './src/contract.mjs';

const root=new URL('./public/galleries/',import.meta.url);
const fileName='creator-index.json';

async function readDefinition(slug,file){
  const url=new URL(slug+'/'+file,root);
  const stat=await lstat(url);
  if(!stat.isFile()||stat.size>256*1024)throw Error('Invalid gallery file');
  return JSON.parse(await readFile(url,'utf8'));
}

// Include only public project labels. An incomplete edit must not break other previews.
async function catalogue(){
  const entries=await readdir(root,{withFileTypes:true});
  const projects=[];
  for(const entry of entries){
    const slug=entry.name;
    if(!entry.isDirectory()||!SLUG.test(slug))continue;
    try{
      const space=await readDefinition(slug,'space.json');
      const preview=await readDefinition(slug,'preview.json');
      if(!validate(space,preview).length)
        projects.push({slug,name:space.nome,rooms:space.sale.length});
    }catch{ /* Missing or malformed files stay accessible via the manual slug field. */ }
  }
  return JSON.stringify(projects.sort((a,b)=>a.slug.localeCompare(b.slug)));
}

export default defineConfig({
  plugins:[{
    name:'creator-projects',
    configureServer(server){
      server.middlewares.use('/'+fileName,async (_req,res,next)=>{
        try{
          res.setHeader('Content-Type','application/json; charset=utf-8');
          res.setHeader('Cache-Control','no-store');
          res.end(await catalogue());
        }catch(error){next(error);}
      });
    },
    async generateBundle(){
      this.emitFile({type:'asset',fileName,source:await catalogue()});
    }
  }]
});
