// SPDX-License-Identifier: MIT
import * as T from 'three';
export function installInteractions({onSelect,key,guestbook=null,lang="en"}){
  const $=id=>document.getElementById(id),objects=new Map(),list=$('object-list'),doorList=$('door-list'),dialog=$('book-dialog');
  let active=null,revision=0;
  const t=(en,it)=>lang==='it'?it:en;
  const storageKey=()=> 'repertica-guestbook:'+(typeof key==='function'?key():key)+':'+active.id;
  const signatures=()=>{try{const a=JSON.parse(localStorage.getItem(storageKey())??'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(-50):[];}catch{return [];}};
  function renderSignatures(values){$('signatures').replaceChildren(...values.map(s=>{const p=document.createElement('p');p.textContent=s;return p;}));}
  async function showSignatures(){const rev=++revision,id=active?.id;if(!id)return;try{const values=guestbook?await guestbook.list(id):signatures();if(rev===revision&&active?.id===id)renderSignatures(values);}catch{if(rev===revision)$('signatures').textContent=t('Guestbook unavailable','Libro delle firme non disponibile');}}
  $('signature-form').addEventListener('submit',async e=>{e.preventDefault();if(!active?.interaction.guestbook)return;const s=$('signature').value.trim(),id=active.id;if(!s)return;const button=$('signature-form').querySelector('button');button.disabled=true;try{
      if(guestbook){await guestbook.sign(id,s,$('signature-consent').checked);if(active?.id===id)$('signature-status').textContent='Signature submitted for moderation.';}
      else localStorage.setItem(storageKey(),JSON.stringify([...signatures(),s].slice(-50)));
      if(active?.id===id){$('signature').value='';$('signature-consent').checked=false;await showSignatures();}
    }catch{if(active?.id===id)$('signature-status').textContent=t('Could not save your signature.','Impossibile salvare la firma.');}finally{button.disabled=false;}
  });
  function reset(){if(dialog.open)dialog.close();active=null;revision++;objects.clear();list.replaceChildren();doorList.replaceChildren();$('interactions').hidden=true;}
  function register(p,root,scene){
    const q=p.interaction,button=document.createElement('button');button.type='button';button.textContent=p.title;button.addEventListener('click',()=>onSelect(p));list.append(button);$('interactions').hidden=false;
    let light=null;if(q.kind==='light'){light=new T.PointLight(q.color,q.defaultOn?q.intensity:0,8,2);light.position.set(p.xM,(p.yM??0)+p.heightM+.12,p.zM);scene.add(light);button.setAttribute('aria-pressed',String(q.defaultOn));}
    objects.set(p.id,{p,root,light,button});
  }
  function activate(p){
    const o=objects.get(p.id);if(!o)return;
    if(o.light){o.light.intensity=o.light.intensity>0?0:p.interaction.intensity;o.button.setAttribute('aria-pressed',String(o.light.intensity>0));}
    else if(p.interaction.kind==='book'){active=p;$('book-title').textContent=p.title;$('book-text').textContent=p.interaction.text;$('signature-form').hidden=!p.interaction.guestbook;$('signature').value='';$('signature-consent').checked=false;$('signature-status').textContent='';$('signature-label').textContent=guestbook?'Sign the public book (moderated)':t('Sign this book (this browser only)','Firma il libro (solo in questo browser)');$('consent-label').hidden=!guestbook;$('signature-consent').required=!!guestbook;$('signatures').replaceChildren();if(p.interaction.guestbook)showSignatures();dialog.showModal();}
  }
  function setDoors(ends,fn,space){doorList.replaceChildren();for(const e of ends){const b=document.createElement('button');b.type='button';b.textContent=t('Door → ','Porta → ')+space.sale[e.target.room].nome[lang];b.addEventListener('click',()=>fn(e));doorList.append(b);}}
  return {reset,register,activate,setDoors,isOpen:()=>dialog.open};
}
