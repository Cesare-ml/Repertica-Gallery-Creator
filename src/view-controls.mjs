// SPDX-License-Identifier: MIT

// Radial dead zone. Sliding out past the rim changes direction but never
// makes diagonal movement faster than walking straight ahead.
export function stickVector(x,y,radius){
  const distance=Math.hypot(x,y);
  const speed=Math.max(0,Math.min(1,(distance/radius-.16)/.84));
  if(!speed)return {right:0,forward:0};
  return {right:speed*x/distance,forward:-speed*y/distance};
}

export const clampPitch=value=>Math.max(-1.3,Math.min(1.3,value));

// The elevated cameras target a point inside the room's vertical centreline.
// Fit both clipping planes around that point, with space for the outer walls.
export function roomPlanes(distance,width,depth,height){
  const radius=Math.hypot(width/2,depth/2,height)+1;
  return {near:Math.max(1,distance-radius),far:distance+radius};
}

function capture(node,id){
  node.setPointerCapture(id);
  return ()=>{if(node.hasPointerCapture(id))node.releasePointerCapture(id);};
}

export function installViewControls({canvas,first,ready,look,tap,t}){
  const viewport=document.getElementById('viewport')??canvas.parentElement;
  const buttons=document.getElementById('touch');
  const keys=new Set(),directions=new Map();
  const stick=document.createElement('div'),knob=document.createElement('span');
  stick.id='thumbstick';
  stick.setAttribute('aria-hidden','true');
  stick.innerHTML='<svg viewBox="0 0 100 100"><path d="M45 13l5-4 5 4M87 45l4 5-4 5M55 87l-5 4-5-4M13 55l-4-5 4-5"/></svg>';
  stick.append(knob);
  const hint=document.createElement('div');
  hint.id='look-hint';
  hint.setAttribute('aria-hidden','true');
  hint.innerHTML='<svg viewBox="0 0 24 24"><path d="M1 12q11-16 22 0-11 16-22 0Z"/><circle cx="12" cy="12" r="3"/></svg>';
  hint.append(t('Drag to look around','Trascina per guardare'));
  viewport.append(stick,hint);
  const showTouch=()=>{stick.hidden=false;};
  stick.hidden=!(navigator.maxTouchPoints||matchMedia('(any-pointer: coarse)').matches);

  // The existing step buttons and these turn controls also work with Enter,
  // Space and switch access, without a drag or simultaneous touches.
  for(const left of [true,false]){
    const button=document.createElement('button');
    button.type='button';
    button.className='turn';
    button.title=left?t('Turn left','Ruota a sinistra'):t('Turn right','Ruota a destra');
    button.setAttribute('aria-label',button.title);
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></svg>';
    if(!left)button.firstChild.style.transform='scaleX(-1)';
    button.addEventListener('click',()=>{if(first()&&ready())look((left?1:-1)*Math.PI/6,0,true);});
    if(left)buttons.prepend(button);else buttons.append(button);
  }

  // Keep the tap long enough for at least one frame, including on slow GPUs.
  // The keyboard and step buttons can be used at the same time as the stick.
  for(const button of buttons.querySelectorAll('button[data-key]')){
    const key=button.dataset.key;
    button.addEventListener('pointerdown',e=>{
      if(!ready()||e.button!==0)return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      directions.set(key,{pointer:e.pointerId,remaining:.12});
    });
    button.addEventListener('pointerup',e=>{
      const step=directions.get(key);
      if(step?.pointer===e.pointerId)step.pointer=null;
    });
    for(const type of ['pointercancel','lostpointercapture']){
      button.addEventListener(type,e=>{
        if(directions.get(key)?.pointer===e.pointerId)directions.delete(key);
      });
    }
    button.addEventListener('click',e=>{
      if(ready()&&e.detail===0)directions.set(key,{pointer:null,remaining:.12});
    });
  }
  addEventListener('keydown',e=>{
    if(!ready()||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||
      e.target.closest?.('input,textarea,select,[role=textbox],[contenteditable=true]'))return;
    if(first()&&e.shiftKey&&e.code.startsWith('Arrow')){
      e.preventDefault();
      keys.delete(e.code);
      const step=Math.PI/24;
      look(e.code==='ArrowLeft'?step:e.code==='ArrowRight'?-step:0,e.code==='ArrowUp'?step:e.code==='ArrowDown'?-step:0);
    }else if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
      keys.add(e.code);e.preventDefault();
    }
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  for(const event of ['blur','pagehide','resize'])addEventListener(event,reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('focusin',e=>{if(e.target.closest?.('dialog,input,textarea,select,[role=textbox],[contenteditable=true]'))reset();});
  const pressed=key=>keys.has(key)||directions.has(key);
  function sample(dt){
    for(const [key,step] of directions){
      if(step.pointer===null&&step.remaining<=0)directions.delete(key);
      else step.remaining-=dt;
    }
    return {
      forward:(keys.has('KeyW')||pressed('ArrowUp')?1:0)-(keys.has('KeyS')||pressed('ArrowDown')?1:0)+forward,
      right:(keys.has('KeyD')||pressed('ArrowRight')?1:0)-(keys.has('KeyA')||pressed('ArrowLeft')?1:0)+right
    };
  }

  let movement=null,gesture=null;
  let forward=0,right=0;
  function moveStick(e){
    const {x,y,radius}=movement;
    const axis=stickVector(e.clientX-x,e.clientY-y,radius);
    forward=axis.forward;
    right=axis.right;
    knob.style.translate=axis.right*radius+'px '+(-axis.forward*radius)+'px';
  }
  function stopStick(){
    movement?.release();
    movement=null;
    forward=right=0;
    stick.removeAttribute('data-held');
    knob.style.translate='';
  }
  function stopGesture(){
    gesture?.release();
    gesture=null;
  }
  function reset(){
    keys.clear();
    directions.clear();
    stopStick();
    stopGesture();
  }

  // Capture each thumb independently. A second touch is non-primary by
  // definition and may be the one controlling either the camera or the stick.
  stick.addEventListener('pointerdown',e=>{
    if(!first()||!ready()||movement||e.button!==0)return;
    e.preventDefault();
    const rect=stick.getBoundingClientRect();
    movement={id:e.pointerId,x:rect.left+rect.width/2,y:rect.top+rect.height/2,
      radius:rect.width*.31,release:capture(stick,e.pointerId)};
    if(gesture)gesture.tappable=false;
    stick.setAttribute('data-held','');
    moveStick(e);
  });
  stick.addEventListener('pointermove',e=>{if(movement?.id===e.pointerId)moveStick(e);});
  stick.addEventListener('pointerup',e=>{if(movement?.id===e.pointerId)stopStick();});
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')showTouch();
    if(gesture){gesture.tappable=false;return;}
    if(!ready()||e.button!==0)return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false,tappable:!movement,
      release:capture(canvas,e.pointerId)};
  });
  canvas.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.dragging&&Math.hypot(dx,dy)<6)return;
    gesture.dragging=true;
    gesture.x=e.clientX;gesture.y=e.clientY;
    if(first()){
      const gain=e.pointerType==='touch'?.007:.004;
      look(-dx*gain,-dy*gain);
      hint.hidden=true;
    }
  });
  canvas.addEventListener('pointerup',e=>{
    if(gesture?.id!==e.pointerId)return;
    const clicked=gesture.tappable&&!gesture.dragging&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<6;
    stopGesture();
    if(clicked)tap(e);
  });
  for(const event of ['pointercancel','lostpointercapture']){
    stick.addEventListener(event,e=>{if(movement?.id===e.pointerId)stopStick();});
    canvas.addEventListener(event,e=>{if(gesture?.id===e.pointerId)stopGesture();});
  }
  viewport.addEventListener('contextmenu',e=>{
    if(e.target===stick||e.target===canvas&&e.pointerType==='touch')e.preventDefault();
  });
  return {sample,reset};
}
