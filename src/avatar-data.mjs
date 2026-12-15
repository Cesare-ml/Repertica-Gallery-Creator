// SPDX-License-Identifier: MIT
// These six base-36 digits describe a visual only. Keep the order stable across releases.
export const skin=['#ffdfc5','#f4bd96','#e9a978','#d79063','#b9714a','#965339','#713b2c','#482b27'];
export const hair=['#201d26','#392020','#6b392a','#a64323','#e9a749','#f2d594','#a7988c','#eee7d9','#29596a','#9a5067'];
export const fabric=['#203043','#f4e3c9','#ad323a','#dd642c','#efac28','#7c8b47','#187467','#78c7b1','#2c539e','#6698b7','#7567b1','#e59ab1','#852e57','#663a2f','#161d21','#c3c0b8'];
export const accents=['Nessuno|None','Occhiali tondi|Round glasses','Montatura larga|Bold frames','Occhiali da sole|Sunglasses','Pendenti|Drop earrings','Lentiggini|Freckles','Baffi|Moustache'];
export const groups=['Atelier|Studio','Viaggio|Travel','Musica|Music','Città|City','Fantasia|Fantasy'];
export const characters=[
 // Name, profession, haircut, headpiece, garment, signature, skin, hair, fabric, accent, face.
 ['Alba','Pittrice|Painter','bob','beret','stripe','scarf',2,1,1,2,5],
 ['Elio','Incisore|Printmaker','wave','','apron','pencils',3,6,0,4,6],
 ['Noura','Ceramista|Ceramist','puff','band','bib','clay',5,0,6,1,4],
 ['Lin','Architetta|Architect','bob','','coat','plans',1,0,14,15,2],
 ['Miro','Illustratore|Illustrator','curls','','sweater','pencil',6,1,4,8,1],
 ['Viola','Restauratrice|Conservator','bun','','lab','badge',0,3,7,0,1],
 ['Teo','Fotografo|Photographer','short','cap','vest','camera',3,1,5,3,0],
 ['Inès','Botanica|Botanist','braids','straw','dress','leaf',4,0,6,4,5],
 ['Ivo','Marinaio|Sailor','wave','watch','stripe','anchor',1,5,8,1,6],
 ['Aïda','Cartografa|Cartographer','wrap','turban','cape','satchel',7,0,3,6,4],
 ['Runa','Alpinista|Mountaineer','braid','pom','puffer','pack',0,3,2,9,0],
 ['Sami','Naturalista|Naturalist','locks','bucket','cargo','binoculars',5,0,5,4,1],
 ['Ada','Direttrice|Conductor','bun','','tails','bow',2,7,14,1,4],
 ['Nico','Pianista jazz|Jazz pianist','short','fedora','suit','keys',6,0,12,1,3],
 ['Lila','DJ|DJ','twins','phones','bomber','equalizer',4,9,10,7,5],
 ['Otis','Cantautore|Songwriter','curls','beret','vest','tie',7,0,13,4,6],
 ['Mei','Violinista|Violinist','long','pin','dress','note',1,0,2,4,4],
 ['Sol','Percussionista|Percussionist','locks','band','poncho','rhythm',5,1,4,2,0],
 ['Leo','Corriere in bici|Bike courier','short','cycle','bomber','messenger',2,0,8,3,3],
 ['Amal','Urbanista|Urbanist','wrap','veil','coat','folio',4,1,12,11,0],
 ['Max','Skater|Skater','wave','beanie','hood','bolt',1,4,6,4,5],
 ['Zoe','Stilista|Fashion designer','crest','','cape','chain',6,7,14,11,3],
 ['Dario','Libraio|Bookseller','part','','cardigan','book',3,2,13,7,1],
 ['Iris','Fiorista|Florist','braids','flowers','apron','bouquet',1,3,9,11,5],
 ['Vega','Astronoma|Astronomer','long','moon','cloak','stars',4,8,0,4,1],
 ['Noè','Pilota di dirigibili|Airship pilot','short','goggles','pilot','wings',3,2,13,4,0],
 ['Onda','Custode del mare|Keeper of tides','bob','fin','poncho','shell',5,8,6,7,4],
 ['Ari','Inventore|Inventor','spikes','gear','bib','cog',2,7,9,3,2],
 ['Dalia','Luce del bosco|Woodland light','puff','sprout','petal','bloom',7,1,5,4,0],
 ['Orfeo','Scenografo|Stage designer','part','top','tails','diamond',0,0,10,4,6]
].map(([name,label,cut,hat,suit,sign,...tones],i)=>({name,label,cut,hat,suit,sign,id:i+1,group:Math.floor(i/6),code:encodeAvatar([i+1,...tones])}));

export function validAvatar(value){
  return typeof value==='string' && value.length===6 && /^[1-9a-u][0-7][0-9][0-9a-f]{2}[0-6]$/.test(value);
}
export function encodeAvatar(list){
  if(list.length!==6||!list.every(n=>Number.isInteger(n)&&n>=0&&n<36))throw Error('Invalid avatar fields');
  const code=list.map(n=>n.toString(36)).join('');
  if(!validAvatar(code))throw Error('Invalid avatar fields');
  return code;
}
export function decodeAvatar(code){
  if(!validAvatar(code))throw Error('Invalid avatar code');
  return Array.from(code,n=>parseInt(n,36));
}
export function describeAvatar(code){
  const [id,s,h,c,a,detail]=decodeAvatar(code);
  return {...characters[id-1],skin:skin[s],hair:hair[h],coat:fabric[c],accent:fabric[a],detail,code};
}
export const storageKey='repertica.wardrobe.v1';
export const limit=12;
export function validateWardrobe(data){
  if(!data||data.version!==1||(!validAvatar(data.current)&&data.current!=='')||
    !Array.isArray(data.saved)||data.saved.length>limit||!data.saved.every(validAvatar))throw Error('Invalid wardrobe');
  return {version:1,current:data.current,saved:[...new Set(data.saved)]};
}
let memory,volatile=false;
export function wardrobe(){
  if(!volatile){
    try{
      const data=globalThis.localStorage.getItem(storageKey);
      memory=data?validateWardrobe(JSON.parse(data)):undefined;
    }catch{ /* Storage may be unavailable in private windows or on file URLs. */ }
  }
  return memory?validateWardrobe(memory):{version:1,current:'',saved:[]};
}
export function readAvatar(){return wardrobe().current;}
export function saveWardrobe(data){
  memory=validateWardrobe(data);
  try{
    globalThis.localStorage.setItem(storageKey,JSON.stringify(memory));
    volatile=false;
    return true;
  }catch{volatile=true;return false;}
}
