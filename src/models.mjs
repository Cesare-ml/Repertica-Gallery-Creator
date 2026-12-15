// SPDX-License-Identifier: MIT
import models from './models.json' with {type:'json'};
import {inspectArchive,maxPackage} from './archive.mjs';
import './models.css';

export const modelFor = slug => models.find(model => model.slug === slug);
const local = () => globalThis.__CREATOR_MODELS__;
const path = name => '/models/' + name;
const thumbnail = room => local() ? 'data:image/webp;base64,'+local()[room.thumb] : path(room.thumb);

export async function readModel(model) {
  // File names and hashes always come from the compiled catalogue, never the URL.
  if (!models.includes(model) || model.bytes > maxPackage) throw Error('Unknown template');
  let bytes;
  if (local()) bytes = Uint8Array.from(atob(local()[model.zip]), ch=>ch.charCodeAt(0));
  else {
    const response = await fetch(path(model.zip), {redirect:'error',mode:'same-origin',signal:AbortSignal.timeout(60000)});
    if (!response.ok || Number(response.headers.get('content-length'))>maxPackage) throw Error('HTTP '+response.status);
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  if (bytes.length!==model.bytes) throw Error('Incomplete file');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if (Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==model.sha) throw Error('Checksum mismatch');
  const data = await inspectArchive(bytes);
  if (data.manifest.slug!==model.slug) throw Error('Model mismatch');
  return {bytes,data};
}

export function installModels({lang,t,open,hosted,visit,initial,discard}) {
  const panel = document.getElementById('package-tools');
  const make=(tag,cls,label)=>{
    const el=document.createElement(tag);el.className=cls;if(label)el.textContent=label;return el;
  };
  const button=make('button','model-choose',t('Gallery templates','Modelli di galleria')+' · '+models.length);
  button.id='models';button.setAttribute('aria-haspopup','dialog');panel.prepend(button);
  const dialog=make('dialog','model-dialog');dialog.id='model-dialog';
  dialog.setAttribute('aria-labelledby','model-title');
  const bar=make('div','model-bar'),head=make('h2','',t('Gallery templates','Modelli di galleria'));
  head.id='model-title';
  const close=make('button','',t('Close','Chiudi'));close.onclick=()=>dialog.close();
  bar.append(head,close);
  const info=make('p','model-note',t('Each model has three connected rooms. Choose empty walls or a layout with replaceable studies. Save a ZIP to keep your changes.','Ogni modello ha tre sale collegate. Scegli pareti libere o un allestimento con studi sostituibili. Salva uno ZIP per conservare le modifiche.'));
  const toolbar=make('div','model-filters');
  const search=make('input','');search.type='search';search.placeholder=t('Name or style','Nome o stile');search.setAttribute('aria-label',search.placeholder);
  const size=make('select','');size.setAttribute('aria-label',t('Size','Superficie'));
  size.add(new Option(t('All sizes','Tutte le superfici'),'all'));size.add(new Option(t('Over 500 m²','Oltre 500 m²'),'large'));size.add(new Option(t('Up to 500 m²','Fino a 500 m²'),'small'));
  toolbar.append(search,size);
  const grid=make('div','model-grid'),status=make('p','model-notice');status.setAttribute('role','status');
  dialog.append(bar,info,toolbar,status,grid);document.body.append(dialog);
  const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const link=(m,layout,reader=false)=>{
    const q=new URLSearchParams({lang,model:m.slug,layout});if(reader)q.set('visit','1');
    return '?'+q.toString();
  };
  let busy=false;
  async function pick(m,layout) {
    if(busy||!discard())return;
    if(visit){location.assign(link(m,layout,true));return;}
    busy=true;close.disabled=true;grid.inert=true;toolbar.inert=true;
    status.textContent=t('Opening ','Apertura di ')+m.title[lang]+'…';
    try{await open(m,layout);dialog.close();}
    catch{status.textContent=t('Could not open this model. Check your connection and try again.','Impossibile aprire il modello. Verifica la connessione e riprova.');}
    finally{busy=false;close.disabled=false;grid.inert=false;toolbar.inert=false;}
  }
  function show(){
    const term=normalize(search.value);
    const matches=models.filter(m=>(size.value==='all'||(m.area>500)===(size.value==='large'))&&normalize([m.title.it,m.title.en,m.style.it,m.style.en,m.slug].join(' ')).includes(term));
    status.textContent=matches.length?t('Models','Modelli')+' · '+matches.length:t('No matches','Nessun risultato');
    grid.replaceChildren(...matches.map(m=>{
      const card=make('section','model-card'),img=make('img','');
      img.alt=m.rooms[0].name[lang];img.loading='lazy';img.src=thumbnail(m.rooms[0]);
      const title=make('h3','',m.title[lang]),desc=make('p','',m.style[lang]+' · '+m.area+' m² · '+m.works+t(' places',' posizioni'));
      const actions=make('div','model-actions');
      for(const [layout,label] of [['empty',t('Empty','Vuoto')],['studi',t('Furnished','Allestito')]]){
        const b=make('button','',label);
        b.setAttribute('aria-label',label+' · '+m.title[lang]);b.onclick=()=>pick(m,layout);actions.append(b);
      }
      card.append(img,title,desc,actions);return card;
    }));
  }
  search.oninput=show;size.onchange=show;
  button.onclick=()=>{show();dialog.showModal();dialog.scrollTop=0;close.focus({preventScroll:true});};
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  if(visit&&initial){
    document.body.dataset.visit='true';
    const note=make('p','model-label',t('Architecture preview · Sample artworks','Anteprima dello spazio · Opere di prova'));
    const edit=make('a','model-edit',t('Use this template','Usa questo modello')+' ↗');edit.href=link(initial,'empty');
    panel.prepend(note,edit);
    const home=document.getElementById('gallery-link');
    if(hosted&&home)home.href=(lang==='it'?'/spazi/':'/en/spaces/')+initial.slug+'/';
  }
  return button;
}
