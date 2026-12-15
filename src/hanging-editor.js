// SPDX-License-Identifier: MIT
import {MAX_ASSET,MAX_TOTAL} from './contract.mjs';
import {beginHanging,finishHanging,trialEntry,hangingIssues,place,fromLeft,direction,wallWidth} from './hanging.mjs';
import './hanging.css';

const cm=m=>Number((m*100).toFixed(2));
const percent=n=>(100*n)+'%';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const trialTypes={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};

export function openHangingEditor({data,index,layoutId,selected,lang,t,apply}){
  const walls={back:t('Back','Fondo'),left:t('Left','Sinistra'),front:t('Front','Frontale'),right:t('Right','Destra')};
  const outdoor=data.preview.roomProfiles?.some(p=>p.room===index&&p.outdoor);
  if(outdoor||layoutId==='empty'&&data.preview.layouts.length>=8){
    alert(outdoor?t('Choose an indoor room to hang paintings.','Scegli una sala interna per appendere i quadri.'):
      t('All eight layouts are in use. Select an existing layout.','Ci sono già otto allestimenti. Selezionane uno esistente.'));
    return;
  }
  const session=beginHanging(data,index,layoutId);
  const {room,profile,doors,layout}=session;
  const dialog=document.createElement('dialog');
  dialog.id='hanging';
  dialog.setAttribute('aria-labelledby','hang-title');
  // Only application labels are templates. Package strings go into textContent.
  dialog.innerHTML=`
    <div class="hang-bar">
      <div>
        <span class="hang-eyebrow" id="hang-location"></span>
        <h2 id="hang-title">${t('Hang paintings','Disponi quadri')}</h2>
      </div>
      <button id="hang-undo">${t('Undo','Annulla modifica')}</button>
      <button id="hang-cancel">${t('Close','Chiudi')}</button>
    </div>
    <div class="hang-scroll">
      <div class="hang-studio">
        <nav id="hang-walls" aria-label="${t('Wall elevations','Viste delle pareti')}"></nav>
        <div class="hang-board">
          <div class="hang-elevation">
            <div class="hang-ruler" id="hang-length"></div>
            <div id="hang-wall" role="group"></div>
            <div class="hang-caption">
              <span id="hang-elevation-name"></span>
              <span>${t('Grid · 50 cm','Griglia · 50 cm')}</span>
            </div>
          </div>
        </div>
        <div class="hang-guide">
          <span>${t('Drag a painting or use the arrow keys. Shift moves it 10 cm.','Trascina un quadro o usa le frecce. Con Maiusc lo sposti di 10 cm.')}</span>
          <span id="hang-cutaway">${t('Switch to first person in 3D to see this wall.','In 3D passa alla prima persona per vedere questa parete.')}</span>
        </div>
      </div>
      <div class="hang-inspector">
        <label id="hang-new">${t('New layout name','Nome del nuovo allestimento')}
          <input id="hang-name" maxlength="160" required>
        </label>
        <button id="hang-add">+ ${t('Add painting','Aggiungi quadro')}</button>
        <label id="hang-picker">${t('Paintings in this room','Quadri nella sala')}
          <select id="hang-work"></select>
        </label>
        <div id="hang-selection">
          <label>${t('Move to wall','Sposta sulla parete')}
            <select id="hang-move"></select>
          </label>
          <button id="hang-fit" hidden>${t('Find a free spot','Trova spazio libero')}</button>
          <div class="hang-pair">
            <label>${t('Width (cm)','Larghezza (cm)')}<input id="hang-width" type="number" step="any" min="1" max="1400" required></label>
            <label>${t('Height (cm)','Altezza (cm)')}<input id="hang-height" type="number" step="any" min="1" max="500" required></label>
          </div>
          <small>${t('Proportions are locked.','Le proporzioni restano invariate.')}</small>
          <div class="hang-pair">
            <label>${t('Centre from left (cm)','Centro da sinistra (cm)')}<input id="hang-x" type="number" step="any" required></label>
            <label>${t('Centre from floor (cm)','Centro da terra (cm)')}<input id="hang-y" type="number" step="any" required></label>
          </div>
          <div class="hang-pair" id="hang-buttons">
            <button id="hang-replace">${t('Replace','Sostituisci')}</button>
            <button id="hang-remove">${t('Remove','Rimuovi')}</button>
          </div>
          <small id="hang-real">${t('Only trial images can be replaced or removed here.','Qui puoi sostituire o rimuovere soltanto le immagini di prova.')}</small>
        </div>
        <p id="hang-empty"></p>
        <p class="hang-note">${t('New images are trial works. Leave 4 cm at edges and doors, 8 cm between paintings.','Le nuove immagini sono opere di prova. Lascia 4 cm da bordi e porte e 8 cm tra i quadri.')}</p>
      </div>
    </div>
    <div class="hang-bottom">
      <div id="hang-status" role="status"></div>
      <button id="hang-apply">${t('Apply to 3D','Applica in 3D')}</button>
    </div>`;
  document.body.append(dialog);
  const $=name=>dialog.querySelector('#hang-'+name);
  const history=[],urls=new Map();
  let entries=session.entries,active=entries.find(e=>e.item.id===selected)??entries[0];
  let wall=active?.item.wall??'back',drag,group,busy=false;
  const title=layout?.title??t('Exhibition ','Allestimento ')+(data.preview.layouts.length+1);
  $('location').textContent=room.nome[lang]+(layout?' · '+layout.title:'');
  $('name').value=title;
  $('new').hidden=!!layout;
  const dirty=()=>entries!==session.entries||$('name').value!==title;
  const width=()=>wallWidth(room,wall);
  const available=()=>entries.filter(e=>e.item.wall===wall);
  const conflictMessages={
    overlap:t('Paintings overlap or are too close.','Quadri sovrapposti o troppo vicini.'),
    edge:t('Leave 4 cm inside the wall edges.','Lascia 4 cm dai bordi della parete.'),
    door:t('Keep the doorway clear.','Lascia libera la porta.'),
    size:t('Check the dimensions and position.','Controlla le misure e la posizione.')
  };
  function checkpoint(key){
    if(key&&group===key)return;
    group=key;
    history.push({entries,active,wall});
    if(history.length>30)history.shift();
    // Keep references to immutable images only while they are undoable.
    const retained=new Set(entries.map(e=>e.bytes).filter(Boolean));
    let bytes=[...retained].reduce((n,b)=>n+b.length,0);
    for(let i=history.length-1;i>=0;i--){
      for(const entry of history[i].entries){
        if(!entry.bytes||retained.has(entry.bytes))continue;
        retained.add(entry.bytes);
        bytes+=entry.bytes.length;
      }
      if(bytes>MAX_TOTAL&&i<history.length-1){history.splice(0,i+1);break;}
    }
  }
  function change(item){
    const changed={...active,item,aspect:active.aspect??active.item.widthM/active.item.heightM};
    entries=entries.map(e=>e===active?changed:e);
    active=changed;
  }
  function undo(){
    if(!history.length||busy||drag)return;
    ({entries,active,wall}=history.pop());
    group=null;
    refresh();
  }
  $('undo').onclick=undo;

  function setPosition(node,item){
    const w=width(),h=room.altezzaM;
    node.style.left=percent(fromLeft(room,item)/w);
    node.style.bottom=percent(item.centerHeightM/h);
    node.style.width=percent(item.widthM/w);
    node.style.height=percent(item.heightM/h);
  }
  function validateDraft(){
    const problems=hangingIssues(session,entries);
    const bad=entries.find(e=>problems.has(e.item.id));
    $('fit').hidden=!active||!['door','overlap','edge'].includes(problems.get(active.item.id));
    for(const node of $('wall').querySelectorAll('button')){
      node.classList.toggle('hang-conflict',problems.has(node.dataset.id));
    }
    const message=bad?walls[bad.item.wall]+' · '+bad.item.title+' — '+conflictMessages[problems.get(bad.item.id)]:
      !$('name').value.trim()?t('Name the layout.','Dai un nome all’allestimento.'):
      !layout&&!entries.length?t('Add an image to start a layout.','Aggiungi un’immagine per creare un allestimento.'):'';
    $('status').classList.toggle('hang-warning',!!message);
    $('status').textContent=message||t('Save the ZIP afterwards to keep your changes.','Poi salva lo ZIP per conservare le modifiche.');
    $('undo').disabled=!history.length;
    $('apply').disabled=busy||!!message||!dirty();
  }
  function updateSelection(source){
    $('selection').hidden=!active;
    $('empty').hidden=!!active;
    $('empty').textContent=entries.length?t('This wall is empty. Choose a work above or add an image.','Parete libera. Scegli un quadro dall’elenco o aggiungi un’immagine.'):
      t('Choose a wall, then add your first image.','Scegli una parete e aggiungi la prima immagine.');
    $('work').value=active?.item.id??'';
    for(const node of $('wall').querySelectorAll('button')){
      const selected=node.dataset.id===active?.item.id;
      node.setAttribute('aria-pressed',String(selected));
      if(selected)setPosition(node,active.item);
    }
    if(active){
      const p=active.item;
      $('move').value=wall;
      $('buttons').hidden=!p.sample;
      $('real').hidden=p.sample;
      const fields={width:p.widthM,height:p.heightM,x:fromLeft(room,p),y:p.centerHeightM};
      for(const [name,value] of Object.entries(fields)){
        if(name!==source)$(name).value=Number.isFinite(value)?cm(value):'';
      }
    }
    validateDraft();
  }
  function choose(entry){
    group=null;
    active=entry;
    if(active&&active.item.wall!==wall){wall=active.item.wall;refresh();}
    else updateSelection();
  }
  function shift(x,y){
    const p=active.item;
    const dx=Math.max(0,(width()-p.widthM)/2-.04);
    const dy=Math.max(0,(room.altezzaM-p.heightM)/2-.04);
    change({...p,offsetM:clamp(x,-dx,dx),centerHeightM:room.altezzaM/2+clamp(y-room.altezzaM/2,-dy,dy)});
    updateSelection();
  }

  function paintButton(entry){
    const p=entry.item;
    const node=document.createElement('button');
    node.className='hang-painting';
    node.dataset.id=p.id;
    node.title=p.title;
    node.setAttribute('aria-label',p.title);
    if(p.asset){
      const bytes=entry.bytes??data.files[p.asset];
      if(!urls.has(bytes)){
        const extension=p.asset.split('.').pop().toLowerCase();
        urls.set(bytes,URL.createObjectURL(new Blob([bytes],{type:trialTypes[extension]})));
      }
      const img=document.createElement('img');
      img.draggable=false;img.alt='';img.src=urls.get(bytes);
      node.append(img);
    }
    setPosition(node,p);
    const pick=()=>choose(entries.find(e=>e.item.id===p.id));
    node.onclick=pick;
    node.onpointerdown=e=>{
      if(drag||e.button!==0)return;
      pick();
      node.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:active.item,changed:false};
    };
    node.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.changed&&Math.hypot(dx,dy)<3)return;
      if(!drag.changed){checkpoint();drag.changed=true;}
      const surface=$('wall').getBoundingClientRect();
      shift(drag.start.offsetM+direction(wall)*Math.round(dx*width()/surface.width*100)/100,
        drag.start.centerHeightM-Math.round(dy*room.altezzaM/surface.height*100)/100);
    };
    node.onpointerup=node.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
    node.onpointercancel=e=>{
      if(drag?.id!==e.pointerId)return;
      const restore=drag.changed;drag=null;
      if(restore)undo();
    };
    node.onkeydown=e=>{
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
      if(!delta||drag)return;
      e.preventDefault();pick();checkpoint();
      const step=e.shiftKey ? .1 : .01;
      shift(active.item.offsetM+direction(wall)*delta[0]*step,active.item.centerHeightM+delta[1]*step);
    };
    return node;
  }

  function refresh(){
    drag=null;group=null;
    for(const url of urls.values())URL.revokeObjectURL(url);
    urls.clear();
    for(const button of $('walls').children){
      const side=button.dataset.wall;
      button.setAttribute('aria-pressed',String(side===wall));
      button.textContent=walls[side]+' · '+entries.filter(e=>e.item.wall===side).length;
    }
    const surface=$('wall'),w=width(),h=room.altezzaM;
    surface.replaceChildren();
    surface.style.aspectRatio=w+' / '+h;
    surface.style.backgroundColor=profile?.wallColor??room.pareti;
    surface.style.backgroundSize=percent(.5/w)+' '+percent(.5/h);
    surface.parentElement.style.setProperty('--ratio',w/h);
    surface.setAttribute('aria-label',walls[wall]);
    $('length').textContent=w.toLocaleString(lang)+' m';
    $('elevation-name').textContent=walls[wall]+' · '+w.toLocaleString(lang)+' × '+h.toLocaleString(lang)+' m';
    $('cutaway').hidden=!['right','front'].includes(wall);
    for(const door of doors.filter(d=>d.wall===wall)){
      const el=document.createElement('div');
      el.className='hang-door';
      el.textContent=t('Door','Porta');
      el.title=data.space.sale[door.target.room].nome[lang];
      setPosition(el,{...door,centerHeightM:door.heightM/2});
      surface.append(el);
    }
    for(const entry of available())surface.append(paintButton(entry));
    $('work').replaceChildren(...entries.map(({item})=>new Option(item.title+' · '+walls[item.wall],item.id)));
    if(!active)$('work').add(new Option(t('Select a painting','Scegli un quadro'),''),0);
    $('picker').hidden=!entries.length;
    updateSelection();
  }

  for(const [side,label] of Object.entries(walls)){
    const button=document.createElement('button');
    button.dataset.wall=side;
    button.onclick=()=>{wall=side;active=available()[0];refresh();};
    $('walls').append(button);
    $('move').add(new Option(label,side));
  }
  $('name').oninput=validateDraft;
  $('work').onchange=()=>choose(entries.find(e=>e.item.id===$('work').value));
  $('move').onchange=()=>{
    checkpoint();
    wall=$('move').value;
    change(place(session,entries,active.item,wall));
    refresh();
  };
  $('fit').onclick=()=>{
    const adjusted=place(session,entries,active.item,wall);
    const test=entries.map(e=>e===active?{item:adjusted}:e);
    if(hangingIssues(session,test).has(adjusted.id)){
      $('status').textContent=t('Try a smaller size or a different wall.','Prova una misura più piccola o una parete diversa.');
      return;
    }
    checkpoint();
    change(adjusted);
    updateSelection();
  };
  for(const name of ['width','height','x','y']){
    const field=$(name);
    field.onblur=()=>{group=null;};
    field.oninput=()=>{
      if(!active)return;
      checkpoint(name);
      const p=active.item;
      const ratio=active.aspect??p.widthM/p.heightM;
      const value=field.valueAsNumber/100;
      if(name==='x')change({...p,offsetM:direction(wall)*(value-width()/2)});
      if(name==='y')change({...p,centerHeightM:value});
      if(name==='width'||name==='height'){
        change({...p,widthM:name==='width'?value:value*ratio,heightM:name==='height'?value:value/ratio});
      }
      updateSelection(name);
    };
  }
  $('remove').onclick=()=>{
    if(!active?.item.sample)return;
    checkpoint();
    entries=entries.filter(e=>e!==active);
    active=available()[0];refresh();
  };
  function openImage(previous){
    chooseTrial({t,previous,onConfirm:picture=>{
      const next=trialEntry(session,entries,wall,picture,previous);
      const updated=previous?entries.map(e=>e===active?next:e):[...entries,next];
      if(updated.reduce((sum,e)=>sum+(e.bytes?.length??0),0)>MAX_TOTAL)
        throw Error(t('Keep new images under 80 MB in total.','Le nuove immagini non possono superare 80 MB in totale.'));
      checkpoint();
      entries=updated;active=next;refresh();
    }});
  }
  $('add').onclick=()=>openImage();
  $('replace').onclick=()=>{if(active?.item.sample)openImage(active.item);};
  $('apply').onclick=async()=>{
    if(busy||$('apply').disabled)return;
    busy=true;
    $('apply').disabled=true;
    dialog.querySelector('.hang-scroll').inert=true;
    $('undo').disabled=$('cancel').disabled=true;
    $('status').textContent=t('Checking the project…','Verifica del progetto…');
    try{
      const updated=await finishHanging(session,entries,$('name').value);
      await apply(updated,session.id);
      dialog.close();
    }catch(error){
      busy=false;
      dialog.querySelector('.hang-scroll').inert=false;
      $('cancel').disabled=false;
      validateDraft();
      $('status').textContent=error.message;
      $('status').classList.add('hang-warning');
    }
  };
  const cancel=()=>{
    if(!busy&&(!dirty()||confirm(t('Discard changes to these paintings?','Scartare le modifiche ai quadri?'))))dialog.close();
  };
  $('cancel').onclick=cancel;
  dialog.oncancel=e=>{e.preventDefault();cancel();};
  dialog.onkeydown=e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&e.target.tagName!=='INPUT'){
      e.preventDefault();undo();
    }
  };
  const protect=e=>{if(dirty()){e.preventDefault();e.returnValue=true;}};
  window.addEventListener('beforeunload',protect);
  dialog.onclose=()=>{
    window.removeEventListener('beforeunload',protect);
    for(const url of urls.values())URL.revokeObjectURL(url);
    dialog.remove();
  };
  refresh();
  dialog.showModal();
}

function chooseTrial({t,previous,onConfirm}){
  const modal=document.createElement('dialog');
  modal.id='hang-image';
  modal.setAttribute('aria-labelledby','trial-title');
  modal.innerHTML=`
    <h2 id="trial-title">${previous?t('Replace trial painting','Sostituisci quadro di prova'):t('Add a trial painting','Aggiungi un quadro di prova')}</h2>
    <form>
      <label>${t('Local image · PNG, JPEG or WebP, up to 20 MB','Immagine locale · PNG, JPEG o WebP, fino a 20 MB')}
        <input id="trial-file" name="picture" type="file" accept=".jpg,.jpeg,.png,.webp" required>
      </label>
      <div class="hang-details">
        <img id="trial-preview" alt="" hidden>
        <div>
          <label>${t('Title','Titolo')}<input name="title" maxlength="160" required></label>
          <label>${t('Width (cm)','Larghezza (cm)')}<input name="width" type="number" step="any" min="1" max="1400" required></label>
        </div>
      </div>
      <label>${t('Artist / credit','Artista o attribuzione')}<input name="credit" required maxlength="300"></label>
      <label>${t('Licence or permission','Licenza o autorizzazione')}<input name="license" required maxlength="300"></label>
      <p>${t('Use authorised images only. The ZIP will include the original file and metadata.','Usa solo immagini autorizzate. Lo ZIP includerà il file originale con i metadati.')}</p>
      <div id="trial-error" role="alert"></div>
      <div class="hang-confirm">
        <button type="button">${t('Cancel','Annulla')}</button>
        <button type="submit">${previous?t('Replace','Sostituisci'):t('Add to wall','Aggiungi alla parete')}</button>
      </div>
    </form>`;
  document.body.append(modal);
  const form=modal.querySelector('form');
  const field=name=>form.elements.namedItem(name);
  field('width').value=previous?cm(previous.widthM):100;
  const file=field('picture'),image=modal.querySelector('img'),error=modal.querySelector('[role=alert]');
  const submit=modal.querySelector('[type=submit]');
  const invalid=t('Choose a valid PNG, JPEG or WebP image up to 20 MB.','Scegli un’immagine PNG, JPEG o WebP valida fino a 20 MB.');
  let url,extension;
  file.onchange=()=>{
    if(url)URL.revokeObjectURL(url);
    image.hidden=true;
    const source=file.files[0];
    extension=source?.name.split('.').pop().toLowerCase();
    if(!source||!Object.hasOwn(trialTypes,extension)||source.size>MAX_ASSET||!source.size){
      error.textContent=invalid;submit.disabled=true;
      return;
    }
    error.textContent='';submit.disabled=false;
    field('title').value=source.name.replace(/\.[^.]+$/,'').slice(0,160);
    url=URL.createObjectURL(new Blob([source],{type:trialTypes[extension]}));
    image.src=url;image.hidden=false;
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const value=name=>field(name).value.trim();
    const source=file.files[0];
    if(!source)return;
    for(const name of ['title','credit','license']){
      if(!value(name)){
        error.textContent=t('Enter a title, artist and permission.','Compila titolo, artista e autorizzazione.');
        field(name).focus();return;
      }
    }
    submit.disabled=true;
    file.disabled=true;
    const widthM=Number(value('width'))/100;
    const picture={extension,title:value('title'),credit:value('credit'),license:value('license'),widthM};
    try{
      const bitmap=await createImageBitmap(source).catch(()=>{throw Error(invalid);});
      const heightM=widthM*bitmap.height/bitmap.width;
      bitmap.close();
      const bytes=new Uint8Array(await source.arrayBuffer());
      if(!modal.open)return;
      onConfirm({...picture,heightM,bytes});
      modal.close();
    }catch(err){
      error.textContent=err.message;
    }finally{
      submit.disabled=false;
      file.disabled=false;
    }
  };
  modal.querySelector('[type=button]').onclick=()=>modal.close();
  modal.onclose=()=>{if(url)URL.revokeObjectURL(url);modal.remove();};
  modal.showModal();
}
