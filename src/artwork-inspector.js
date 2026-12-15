// SPDX-License-Identifier: MIT
import {commerceHref} from './experience.mjs';
export function installArtworkInspector({onSelect,onOpen,lang="en"}){
  const t=(en,it)=>lang==='it'?it:en;
  const $=id=>document.getElementById(id);
  const list=$('art-list'),observe=$('observe'),dialog=$('art-dialog'),image=$('art-dialog-image');
  let selected=null,source=null;
  function reset(){
    if(dialog.open)dialog.close();
    selected=null;source=null;observe.hidden=true;list.replaceChildren();image.removeAttribute('src');image.hidden=true;
  }
  function setWorks(works){
    list.replaceChildren();$('artworks').hidden=!works.length;
    for(const work of works){
      const button=document.createElement('button');button.type='button';button.textContent=work.title;
      button.dataset.artId=work.id;button.setAttribute('aria-pressed','false');
      button.addEventListener('click',()=>onSelect(work));list.append(button);
    }
  }
  function select(work,decodedImage){
    selected=work;source=decodedImage;observe.hidden=false;
    for(const button of list.children)button.setAttribute('aria-pressed',String(button.dataset.artId===work.id));
  }
  observe.addEventListener('click',()=>{
    if(!selected||dialog.open)return;
    $('art-dialog-title').textContent=selected.title;
    const size=[selected.widthM,selected.heightM,...(selected.kind==='sculpture'?[selected.depthM]:[])].map(m=>Number((m*100).toFixed(2))).join(' × ');
    $('art-dialog-meta').textContent=size+' cm'+(selected.sample?t(' · Sample artwork',' · Opera di prova'):'');
    image.hidden=true;image.removeAttribute('src');
    if(source){
      try{
        const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
        if(w>0&&h>0){
          const c=document.createElement('canvas'),s=Math.min(1,1800/Math.max(w,h));
          c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
          c.getContext('2d').drawImage(source,0,0,c.width,c.height);
          image.alt=selected.title;image.src=c.toDataURL('image/png');image.hidden=false;
        }
      }catch{image.hidden=true;}
    }
    const link=$('art-commerce'),href=!selected.sample&&commerceHref(selected.commerce);link.hidden=!href;link.removeAttribute('href');if(href){link.href=href;link.textContent=selected.commerce.kind==='auction'?t('View auction','Vedi asta'):selected.commerce.kind==='purchase'?t('Purchase page','Pagina di acquisto'):t('Email artist','Scrivi all’artista');}
    onOpen?.();dialog.showModal();
  });
  dialog.addEventListener('close',()=>{image.removeAttribute('src');image.hidden=true;});
  reset();return {reset,setWorks,select,isOpen:()=>dialog.open};
}
