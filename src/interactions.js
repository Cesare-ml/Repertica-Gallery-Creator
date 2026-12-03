// SPDX-License-Identifier: MIT
import * as T from 'three';
export function installInteractions({onSelect,key}){
  const $=id=>document.getElementById(id),objects=new Map(),list=$('object-list'),doorList=$('door-list'),dialog=$('book-dialog');
  let active=null;
  const storageKey=()=> 'repertica-guestbook:'+key+':'+active.id;
  const signatures=()=>{try{const a=JSON.parse(localStorage.getItem(storageKey())??'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(-50):[];}catch{return [];}};
  function showSignatures(){ $('signatures').replaceChildren(...signatures().map(s=>{const p=document.createElement('p');p.textContent=s;return p;}));}
  $('signature-form').addEventListener('submit',e=>{e.preventDefault();if(!active?.interaction.guestbook)return;const s=$('signature').value.trim();if(!s)return;try{localStorage.setItem(storageKey(),JSON.stringify([...signatures(),s].slice(-50)));$('signature').value='';showSignatures();}catch{$('signatures').textContent='Local storage unavailable';}});
  function reset(){if(dialog.open)dialog.close();active=null;objects.clear();list.replaceChildren();doorList.replaceChildren();$('interactions').hidden=true;}
  function register(p,root,scene){
    const q=p.interaction,button=document.createElement('button');button.type='button';button.textContent=p.title;button.addEventListener('click',()=>onSelect(p));list.append(button);$('interactions').hidden=false;
    let light=null;if(q.kind==='light'){light=new T.PointLight(q.color,q.defaultOn?q.intensity:0,8,2);light.position.set(p.xM,(p.yM??0)+p.heightM+.12,p.zM);scene.add(light);button.setAttribute('aria-pressed',String(q.defaultOn));}
    objects.set(p.id,{p,root,light,button});
  }
  function activate(p){
    const o=objects.get(p.id);if(!o)return;
    if(o.light){o.light.intensity=o.light.intensity>0?0:p.interaction.intensity;o.button.setAttribute('aria-pressed',String(o.light.intensity>0));}
    else if(p.interaction.kind==='book'){active=p;$('book-title').textContent=p.title;$('book-text').textContent=p.interaction.text;$('signature-form').hidden=!p.interaction.guestbook;$('signature').value='';showSignatures();dialog.showModal();}
  }
  function setDoors(ends,fn,space){doorList.replaceChildren();for(const e of ends){const b=document.createElement('button');b.type='button';b.textContent='Door → '+space.sale[e.target.room].nome.en;b.addEventListener('click',()=>fn(e));doorList.append(b);}}
  return {reset,register,activate,setDoors,isOpen:()=>dialog.open};
}
