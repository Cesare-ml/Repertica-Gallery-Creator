// SPDX-License-Identifier: MIT
import {getResource,hostedCreator,templateSlug} from './packages.js';
import {SLUG} from './contract.mjs';

export const $=id=>document.getElementById(id);
export const query=new URLSearchParams(location.search);
export const originalSlug=templateSlug||query.get('gallery')||'heart-demo';
export let slug=originalSlug;
export function setSlug(value){slug=value;}
export const lang=query.get('lang')==='it'||(!query.has('lang')&&navigator.language.startsWith('it'))?'it':'en';
export const t=(en,it)=>lang==='it'?it:en;

const labels={
  local:t('Local preview','Anteprima locale'),
  change:t('Choose project','Scegli progetto'),
  layout:t('Exhibition layout','Allestimento'),
  rooms:t('Rooms','Sale'),
  works:t('Artworks in this room','Opere nella sala'),
  objects:t('Interactive objects','Oggetti interattivi'),
  credits:t('Assets and credits','Modelli e crediti'),
  noWorks:t('No artworks in this room.','Nessuna opera in questa sala.'),
  loading:t('Preparing preview…','Preparazione anteprima…'),
  capture:t('Screenshot','Salva immagine'),
  cannot:t('Preview unavailable','Anteprima non disponibile'),
  retry:t('Retry','Riprova'),
  browse:t('Local projects','Progetti locali'),
  observe:t('Observe artwork','Osserva opera'),
  stand:t('Stand up','Alzati'),
  first:t('First person','Prima persona'),
  third:t('Third person','Terza persona'),
  overview:t('Overview','Panoramica'),
  close:t('Close','Chiudi'),
  private:t('These designs are on your computer. Opening one does not publish it.','I progetti sono sul tuo computer. Aprendoli qui non li pubblichi.'),
  slug:t('Open by folder name','Apri per nome della cartella'),
  open:t('Open','Apri'),
  closeArt:t('Close artwork','Chiudi opera'),
  closeBook:t('Close book','Chiudi libro'),
  sign:t('Sign','Firma')
};
export const help={
  third:t('Click the floor to walk, an artwork to approach it or a door to enter.','Fai clic sul pavimento per camminare, su un’opera per avvicinarti o su una porta per entrare.'),
  first:t('Drag to look around. Walk with WASD or the arrow keys.','Trascina per guardarti attorno. Cammina con WASD o le frecce.'),
  overview:t('Return to third person to walk through the exhibition.','Torna alla terza persona per esplorare la mostra.')
};

export function syncLocation(room,view,layout){
  const url=new URL(location.href);
  url.searchParams.set('gallery',slug);
  url.searchParams.set('room',String(room+1));
  url.searchParams.set('view',view);
  if(layout)url.searchParams.set('layout',layout);
  else url.searchParams.delete('layout');
  if(location.protocol!=='file:')history.replaceState(null,'',url);
  updateLanguageLink();
}

function updateLanguageLink(){
  const url=new URL(location.href);
  if(hostedCreator)url.searchParams.delete('gallery');
  const other=t('it','en');
  url.searchParams.set('lang',other);
  const link=$('language');
  link.href=url.href;
  link.hreflang=other;
  link.lang=other;
  link.textContent=other.toUpperCase();
  link.setAttribute('aria-label',t('Italiano','English'));
}

const projectUrl=id=>'?'+new URLSearchParams({gallery:id,lang});
async function showProjects(){
  const list=$('project-list');
  list.textContent=labels.loading;
  $('projects').showModal();
  try{
    const response=await getResource('/creator-index.json',{cache:'no-store',redirect:'error'});
    const projects=await response.json();
    list.replaceChildren(...projects.map(project=>{
      const a=document.createElement('a');
      a.href=projectUrl(project.slug);
      a.textContent=project.name[lang];
      if(project.slug===slug)a.setAttribute('aria-current','true');
      const info=document.createElement('small');
      info.textContent=project.slug+' · '+project.rooms+' '+(project.rooms===1?t('room','sala'):t('rooms','sale'));
      a.append(info);
      return a;
    }));
    if(!projects.length)list.textContent=t('No valid projects found.','Nessun progetto valido trovato.');
  }catch{
    list.textContent=t('Project list unavailable. Enter a folder name below.','Elenco non disponibile. Inserisci il nome della cartella qui sotto.');
  }
}

export function prepareUI(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(node=>node.textContent=labels[node.dataset.t]);
  $('rooms').setAttribute('aria-label',labels.rooms);
  $('panel').setAttribute('aria-label',t('Project','Progetto'));
  $('modes').setAttribute('aria-label',t('View','Vista'));
  const directions=[t('Left','Sinistra'),t('Forward','Avanti'),t('Back','Indietro'),t('Right','Destra')];
  [...$('touch').children].forEach((button,i)=>button.setAttribute('aria-label',directions[i]));
  $('project-name').textContent=slug;
  $('slug').value=slug;
  $('retry').addEventListener('click',()=>location.reload());
  updateLanguageLink();
  if(hostedCreator){
    const home=document.createElement('a');
    home.id='gallery-link';
    home.href=t('/en/','/');
    home.setAttribute('aria-label',t('Back to Repertica Gallery','Torna a Repertica Gallery'));
    document.querySelector('header').prepend(home);
    home.append(document.querySelector('.logo'),document.querySelector('.brand'));
    const project=document.createElement('div');
    project.id='active-project';
    const label=document.createElement('span');
    label.className='label';label.textContent=t('Current project','Progetto attuale');
    project.append(label,$('project-name'),$('project-id'));
    $('browse').replaceWith(project);
    $('recover').hidden=true;
    return;
  }
  $('browse').addEventListener('click',showProjects);
  $('recover').addEventListener('click',showProjects);
  $('open').addEventListener('submit',e=>{
    e.preventDefault();
    if(SLUG.test($('slug').value))location.search=projectUrl($('slug').value);
  });
}

export function showIssue(error){
  $('progress').hidden=true;
  $('problem').hidden=false;
  $('reason').textContent=error.message;
  $('status').textContent=t('Unable to load the room','Impossibile caricare la sala');
  $('name').textContent=slug;
  $('capture').disabled=true;
  document.querySelector('footer').hidden=true;
}

export function describeRoom(room,i,total,works,available,failures){
  $('name').textContent=room.nome[lang];
  document.title=room.nome[lang]+' · Repertica Gallery Creator';
  $('status').textContent=t('Room ','Sala ')+(i+1)+' / '+total+' · '+
    [room.larghezzaM,room.profonditaM,room.altezzaM].map(n=>n.toLocaleString(lang)).join(' × ')+' m';
  $('warnings').textContent=failures.length?t('Unable to display — ','Impossibile mostrare — ')+failures.join('\n'):'';
  $('count').textContent=available;
  $('empty').hidden=available>0||failures.length>0;
  const assets=works.filter(w=>w.asset);
  $('credits').hidden=!assets.length;
  $('details').replaceChildren(...assets.map(work=>{
    const li=document.createElement('li');
    li.textContent=[work.title,work.credit,work.license].join(' · ');
    return li;
  }));
  [...$('rooms').children].forEach((el,j)=>el.setAttribute('aria-current',String(i===j)));
  $('capture').disabled=false;
  document.querySelector('footer').hidden=false;
}
