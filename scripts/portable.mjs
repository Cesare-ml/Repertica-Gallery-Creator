// A single offline document. Never package dist/ or discover user projects here.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {validate} from '../src/contract.mjs';
import {inspectArchive} from '../src/archive.mjs';
import {createHash} from 'node:crypto';
const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const output = new URL('../exports/',import.meta.url);
const index = '/creator-index.json';
const bundled = {[index]:[]};
for (const slug of ['heart-demo', 'experience-demo']) {
  const base = '/galleries/' + slug + '/';
  const definition = async name => bundled[base + name] = JSON.parse(await read('public' + base + name));
  const space = await definition('space.json');
  const preview = await definition('preview.json');
  const errors = validate(space,preview);
  if (errors.length) throw Error(errors.join('\n'));
  bundled[index].push({slug, name:space.nome, rooms:space.sale.length});
}
let html = await read('dist/index.html');
const moduleTag = /<script type="module" crossorigin src="(\/assets\/[\w-]+\.js)"><\/script>/;
const styleTag = /<link rel="stylesheet" crossorigin href="(\/assets\/[\w-]+\.css)">/;
const js = await read('dist' + html.match(moduleTag)[1]);
const css = await read('dist' + html.match(styleTag)[1]);
if (/import\s*\(\s*["']\.\//.test(js) || /modulepreload" href/.test(html)) throw Error('Expected a single JS bundle');
const data = JSON.stringify(bundled).replaceAll('<','\\u003c');
// This inert, independently removable record keeps ZIPs out of the web entry point.
// The Gallery build extracts these same bytes for on-demand delivery.
const files = {};
const models=JSON.parse(await read('src/models.json'));
for(const m of models){
  for(const name of [m.zip,...m.rooms.map(r=>r.thumb)]){
    if(!/^[a-z0-9-]+\.(zip|webp)$/.test(name)||Object.hasOwn(files,name))throw Error('Invalid template asset');
    const bytes=await readFile(new URL('../public/models/'+name,import.meta.url));
    const digest=createHash('sha256').update(bytes).digest('hex');
    if(name===m.zip){
      if(bytes.length!==m.bytes||digest!==m.sha||(await inspectArchive(bytes)).manifest.slug!==m.slug)throw Error('Template mismatch '+name);
    }else if(!name.endsWith('-'+digest.slice(0,8)+'.webp'))throw Error('Thumbnail mismatch '+name);
    files[name]=bytes.toString('base64');
  }
}
const source = 'globalThis.__CREATOR_MODELS__='+JSON.stringify(files)+';\n' +
  'globalThis.__CREATOR_EXAMPLES__=' + data + ';\n' + js.replace(/<\/script/gi,'<\\/script');
const licenses = await Promise.all(['LICENSE','node_modules/three/LICENSE','node_modules/fflate/LICENSE'].map(read));
const notices = licenses.join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;');
html = html.replace(moduleTag, () => '<script type="module">' + source + '</script>')
  .replace(styleTag, () => '<style>' + css + '</style>')
  .replace('</body>', () => '<pre hidden id="licenses">' + notices + '</pre></body>');
await mkdir(output, {recursive:true});
const version = JSON.parse(await read('package.json')).version;
const file = 'Repertica-Gallery-Creator-' + version + '.html';
await writeFile(new URL(file,output),html);
console.log('Portable preview: exports/' + file);
