// SPDX-License-Identifier: MIT
import {characters,skin,hair,fabric,accents,groups,describeAvatar,decodeAvatar,encodeAvatar,
  wardrobe,saveWardrobe,validateWardrobe,storageKey,limit} from './avatar-data.mjs';
import {previewAvatar} from './avatar-preview.mjs';
import portraits from './avatar-portraits.json' with {type:'json'};
import './avatar-studio.css';

const symbol={
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  heart:'<path d="M12 21 3.8 13C-2 6.5 6 0 12 6c6-6 14 0 8.2 7Z"/>',
  undo:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  turn:'<path d="M7 6c-7 2-7 9 0 11M17 6c7 2 7 9 0 11H9m4-4-4 4 4 4"/>',
  walk:'<circle cx="14" cy="4" r="2"/><path d="M5 12l3-4 5-1 3 5 4 1m-8-5-2 7-5 6m5-7 5 2 2 6"/>',
  face:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M10 7v6M7 10h6"/>',
  check:'<path d="m4 12 5 5L20 6"/>'
};
function icon(key){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+symbol[key]+'</svg>';
}
function node(tag,cls='',label){
  const el=document.createElement(tag);if(cls)el.className=cls;
  if(label!==undefined)el.textContent=label;
  return el;
}
function control(label,action,key='',cls=''){
  const b=node('button',cls);b.type='button';
  if(key)b.innerHTML=icon(key);
  if(label)b.append(node('span','',label));
  b.onclick=action;return b;
}
function tool(label,key,action){
  const b=control('',action,key,'rp-icon');b.title=label;b.setAttribute('aria-label',label);
  return b;
}
const pressed=(button,value)=>button.setAttribute('aria-pressed',String(value));
const backgrounds=['#eed9c5','#dce6d6','#e4deee','#d4e4eb','#e9d8d1'];
const colours=[
 ['Porcellana|Porcelain','Pesca|Peach','Miele|Honey','Ambra|Amber','Cannella|Cinnamon','Castagna|Chestnut','Cacao|Cocoa','Ebano|Ebony'],
 ['Nero|Black','Bruno|Dark brown','Castano|Brown','Rame|Copper','Dorato|Gold','Biondo|Blond','Argento|Silver','Bianco|White','Petrolio|Petrol','Malva|Mauve'],
 ['Blu notte|Midnight','Avorio|Ivory','Rosso|Red','Arancio|Orange','Ocra|Ochre','Oliva|Olive','Verde|Green','Menta|Mint','Cobalto|Cobalt','Avio|Sky','Viola|Violet','Rosa|Pink','Borgogna|Burgundy','Terra|Earth','Grafite|Graphite','Grigio|Grey']
];

export function mountAvatarButton({host,lang,onChange}){
  const it=lang==='it',t=(italian,english)=>it?italian:english,local=s=>s.split('|')[it?0:1];
  const button=control('Avatar',open,'user','rp-avatar-button');
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','rp-wardrobe');
  button.title=t('Scegli il tuo avatar','Choose your avatar');
  host.append(button);
  const dlg=node('dialog');dlg.id='rp-wardrobe';dlg.lang=lang;
  dlg.setAttribute('aria-labelledby','rp-heading');document.body.append(dlg);
  const header=node('div','rp-top'),heading=node('h2','',t('Il tuo avatar','Your avatar'));
  heading.id='rp-heading';
  const close=tool(t('Chiudi','Close'),'close',()=>dlg.close());
  header.append(heading,close);
  const main=node('div','rp-main'),left=node('div','rp-left'),stage=node('div','rp-stage');
  const label=node('div','rp-caption'),name=node('strong'),role=node('span');
  label.append(name,role);
  const favourite=tool(t('Mantieni nei preferiti','Keep in favourites'),'heart',toggleFavourite);
  favourite.dataset.favourite='';
  const turn=tool(t('Ruota di 45 gradi','Rotate 45 degrees'),'turn',()=>{angle+=Math.PI/4;render();});
  const play=tool(t('Prova la camminata','Preview walking'),'walk',()=>{
    walking=!walking;if(walking)zoom=false;
    pressed(play,walking);pressed(zoomButton,zoom);render();
  });
  const zoomButton=tool(t('Dettaglio del volto','Face detail'),'face',()=>{
    zoom=!zoom;if(zoom)walking=false;
    pressed(zoomButton,zoom);pressed(play,walking);render();
  });
  const actions=node('div','rp-rotate');actions.append(turn,play,zoomButton);
  const right=node('div','rp-right'),tabs=node('div','rp-tabs'),content=node('div','rp-content');
  const tabNames=[t('Personaggi','Characters'),t('Personalizza','Customise'),t('Preferiti','Favourites')];
  const nav=tabNames.map((text,i)=>control(text,()=>selectTab(i)));
  tabs.append(...nav);right.append(tabs,content);
  const bottom=node('div','rp-bottom'),message=node('div','rp-status');
  message.setAttribute('role','status');
  const apply=control(t('Salva e usa','Save and use'),()=>use(code),'check','rp-primary');
  apply.dataset.apply='';
  const original=control(t('Predefinito','Default'),()=>use(''),'undo','rp-default');
  original.dataset.default='';
  bottom.append(original,message,apply);
  left.append(stage,label,actions,favourite);main.append(left,right);dlg.append(header,main,bottom);
  let code,tab,preview,canvas,angle,walking,zoom,frame,previous,pointer,category='';
  const observer=new ResizeObserver(()=>render());
  const savedPictures=new Map();
  const hint=t('Sul dispositivo. In sala l’aspetto è visibile agli altri.','Saved on this device. Others see your look in the live room.');
  const warn=t('Salvataggio locale non disponibile. Esporta da Preferiti.','Local storage unavailable. Export from Favourites.');
  let persisted=true;
  const inform=value=>{message.textContent=value||(persisted?hint:warn);};
  function sync(){
    const current=wardrobe().current;
    button.toggleAttribute('data-selected',!!current);
    if(current)button.dataset.code=current;else delete button.dataset.code;
    onChange(current);
  }
  function save(data){
    persisted=saveWardrobe(data);
    inform();
    return persisted;
  }
  function use(next){
    const same=!persisted&&wardrobe().current===next;
    const ok=save({...wardrobe(),current:next});
    sync();
    if(ok||same)dlg.close();
    else inform(warn+t(' Premi di nuovo per chiudere.',' Press again to close.'));
  }
  function storage(e){
    if(e.key!==storageKey&&e.key!==null)return;
    sync();
    if(dlg.open){refresh();if(tab===2)selectTab(2);}
  }
  function toggleFavourite(){
    const data=wardrobe(),has=data.saved.includes(code);
    if(!has&&data.saved.length===limit){
      inform(t('Hai 12 preferiti. Togli un cuore per fare spazio.','12 favourites saved. Remove a heart to free space.'));return;
    }
    data.saved=has?data.saved.filter(s=>s!==code):[code,...data.saved];
    if(save(data))inform(has?t('Rimosso dai preferiti','Removed from favourites'):t('Aggiunto ai preferiti','Added to favourites'));
    refresh();if(tab===2)selectTab(2);
  }
  function render(now=performance.now()){
    if(!preview||!dlg.open)return;
    cancelAnimationFrame(frame);
    const dt=Math.max(.001,Math.min(.06,(now-previous)/1000));
    previous=now;
    preview.draw(stage.clientWidth,stage.clientHeight,angle,zoom,walking?dt:0,Math.min(2,Math.max(1.5,window.devicePixelRatio||1)));
    if(walking)frame=requestAnimationFrame(render);
  }
  function refresh(){
    const p=describeAvatar(code);
    left.style.setProperty('--portrait',backgrounds[p.group]);
    name.textContent=p.name;role.textContent=local(p.label);
    const saved=wardrobe().saved.includes(code);
    pressed(favourite,saved);
    favourite.title=saved?t('Togli dai preferiti','Remove from favourites'):t('Aggiungi ai preferiti','Add to favourites');
    favourite.setAttribute('aria-label',favourite.title);
    for(const b of content.querySelectorAll('[data-avatar]'))pressed(b,+b.dataset.avatar===p.id);
    for(const b of content.querySelectorAll('[data-saved]'))pressed(b,b.dataset.saved===code);
    for(const b of content.querySelectorAll('[data-color]'))pressed(b,+b.dataset.color===decodeAvatar(code)[+b.dataset.index]);
    if(preview){preview.show(code);render();}
    else if(canvas?.tagName==='IMG')canvas.src=portraits[p.id-1];
  }
  function choose(next){
    code=next;angle=-.24;inform();refresh();
  }
  function gallery(){
    const filter=node('select','rp-filter');filter.setAttribute('aria-label',t('Collezione','Collection'));
    filter.add(new Option(t('Tutti i 30 personaggi','All 30 characters'),''));
    groups.forEach((g,i)=>filter.add(new Option(local(g),String(i))));
    filter.value=category;
    const grid=node('div','rp-grid');
    function list(){
      grid.replaceChildren();
      for(const p of characters){
        if(category!==''&&+category!==p.group)continue;
        const card=control(p.name,()=>choose(p.code),'','rp-card');
        card.dataset.avatar=p.id;card.setAttribute('aria-label',p.name+' · '+local(p.label));
        const img=node('img');img.src=portraits[p.id-1];img.alt='';img.draggable=false;
        card.prepend(img);grid.append(card);
      }
      refresh();
    }
    filter.onchange=()=>{category=filter.value;list();content.scrollTop=0;};
    content.append(filter,grid);list();
  }
  function customise(){
    const fields=[
      ['coat',t('Abito','Outfit'),fabric,3,2],['accent',t('Dettagli','Accents'),fabric,4,2],
      ['skin',t('Carnagione','Skin tone'),skin,1,0],['hair',t('Capelli','Hair'),hair,2,1],
      ['face',t('Viso','Face'),accents,5,0]
    ];
    for(const [key,text,palette,index,names] of fields){
      const row=node('fieldset','rp-tones'),buttons=node('div','rp-swatches');
      row.dataset.tone=key;
      row.append(node('legend','',text),buttons);content.append(row);
      palette.forEach((value,i)=>{
        const face=key==='face',title=local(face?value:colours[names][i]);
        const b=control(face?title:'',()=>{
          const values=decodeAvatar(code);values[index]=i;code=encodeAvatar(values);
          inform();refresh();
        },'',face?'rp-option':'rp-dot');
        b.dataset.index=index;b.dataset.color=i;b.title=title;b.setAttribute('aria-label',title);
        if(!face)b.style.setProperty('--tone',value);
        buttons.append(b);
      });
    }
    const reset=control(t('Colori e viso originali','Original colours and face'),()=>{choose(characters[decodeAvatar(code)[0]-1].code);},'undo','rp-default');
    content.append(reset);
  }
  function favourites(){
    const data=wardrobe();
    const status=node('p','rp-explain',t('Tocca il cuore per conservare una variante. Puoi tenerne fino a 12.','Tap the heart to keep up to 12 variations.'));
    const grid=node('div','rp-saved');
    content.append(status,grid);
    for(const value of data.saved){
      const p=describeAvatar(value),card=control('',()=>choose(value),'','rp-fav');
      card.dataset.saved=value;
      const img=node('img');
      if(preview&&!savedPictures.has(value)&&characters[p.id-1].code!==value){
        preview.show(value);preview.draw(116,116,-.22,true);
        savedPictures.set(value,canvas.toDataURL('image/webp',.88));
      }
      img.src=savedPictures.get(value)||portraits[p.id-1];img.alt='';
      const caption=node('div');caption.append(node('strong','',p.name),node('small','',local(accents[p.detail])));
      const dots=node('div','rp-dots');
      for(const colour of [p.coat,p.accent,p.skin,p.hair]){const dot=node('i');dot.style.background=colour;dots.append(dot);}
      card.setAttribute('aria-label',p.name+' · '+local(accents[p.detail])+' · '+value);
      card.append(img,caption,dots);grid.append(card);
    }
    const transfer=node('div','rp-transfer');
    const file=node('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
    const download=control(t('Esporta','Export'),()=>{
      const body=JSON.stringify({...wardrobe(),current:code},null,2);
      const url=URL.createObjectURL(new Blob([body],{type:'application/json'})),link=node('a');
      link.href=url;link.download='Repertica-avatar.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    const load=control(t('Importa','Import'),()=>file.click());
    transfer.append(download,load,file);
    content.append(node('p','rp-explain',t('Per passare su un altro dispositivo, esporta l’avatar in anteprima e i preferiti.','Export the preview and favourites to use them on another device.')),transfer);
    file.onchange=async()=>{
      const incoming=file.files[0];file.value='';
      if(!incoming)return;
      try{
        if(incoming.size>4096)throw Error();
        const data=validateWardrobe(JSON.parse(await incoming.text()));
        if(!dlg.open||!transfer.isConnected)return;
        if(!data.current&&!data.saved.length)throw Error();
        const merged=[...new Set([...wardrobe().saved,...data.saved])];
        if(merged.length>limit){inform(t('Spazio insufficiente. Rimuovi qualche preferito.','Not enough space. Remove a favourite first.'));return;}
        const accept=control(t('Aggiungi e mostra','Add and preview'),()=>{
          const latest=wardrobe(),saved=[...new Set([...latest.saved,...data.saved])];
          if(saved.length>limit){inform(t('Preferiti pieni','Favourites full'));return;}
          save({...latest,saved});choose(data.current||data.saved[0]);selectTab(2);
        },'','rp-primary');
        transfer.replaceChildren(node('span','',t('Preferiti nel file','Favourites in file')+' · '+data.saved.length),accept);
        accept.focus();
      }catch{inform(t('File avatar non valido','Invalid avatar file'));}
    };
  }
  function selectTab(next){
    tab=next;content.replaceChildren();content.scrollTop=0;
    nav.forEach((b,i)=>pressed(b,i===next));
    [gallery,customise,favourites][next]();refresh();
  }
  function open(){
    if(dlg.open)return;
    code=wardrobe().current||characters[0].code;
    walking=zoom=false;angle=-.24;previous=performance.now();category='';
    pressed(play,false);pressed(zoomButton,false);
    dlg.showModal();
    canvas=node('canvas');canvas.setAttribute('aria-label',t('Anteprima avatar 3D','3D avatar preview'));
    stage.append(canvas);
    try{preview=previewAvatar(canvas);}
    catch{
      canvas=node('img');canvas.alt=t('Ritratto originale','Original portrait');stage.replaceChildren(canvas);
    }
    actions.hidden=!preview;
    inform(preview?null:t('Anteprima 3D non disponibile. Ritratto originale.','3D unavailable. Showing original portrait.'));
    selectTab(0);observer.observe(stage);close.focus({preventScroll:true});
  }
  function clean(){
    cancelAnimationFrame(frame);observer.disconnect();pointer=null;preview?.dispose();preview=null;
    savedPictures.clear();
    canvas=null;stage.replaceChildren();content.replaceChildren();
  }
  stage.onpointerdown=e=>{
    if(!preview||e.button!==0||pointer)return;
    stage.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,angle};
  };
  stage.onpointermove=e=>{
    if(pointer?.id!==e.pointerId)return;
    angle=pointer.angle+(e.clientX-pointer.x)*.02;render();
  };
  stage.onlostpointercapture=()=>{pointer=null;};
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  dlg.addEventListener('close',()=>{if(!dlg.open)clean();});
  window.addEventListener('storage',storage);
  sync();
  return {button,dispose(){window.removeEventListener('storage',storage);clean();dlg.remove();button.remove();}};
}
