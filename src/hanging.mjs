// SPDX-License-Identifier: MIT
import {allItems,doorEnds,WALLS} from './experience.mjs';
import {MAX_ASSET,MAX_TOTAL,validate} from './contract.mjs';
import {packageProject,inspectArchive} from './archive.mjs';

// The renderer adds a 3.5 cm frame to each side. Leave room for it at
// the edge, between neighbours and around door openings.
const edge=.04;
const gap=edge*2;
const epsilon=1e-8;
const belongs=(item,index)=>item.kind==='painting'&&item.room===index;
export const wallWidth=(room,wall)=>['front','back'].includes(wall)?room.larghezzaM:room.profonditaM;
// An elevation is seen from inside the room. Positive X/Z points left
// when facing the front or left wall.
export const direction=wall=>['front','left'].includes(wall)?-1:1;
export const fromLeft=(room,item)=>wallWidth(room,item.wall)/2+direction(item.wall)*item.offsetM;
const fresh=(prefix,occupied)=>{
  let n=1;
  while(occupied.has(prefix+n))n++;
  return prefix+n;
};

export function beginHanging(data,index,layoutId){
  const {space,preview}=data;
  const room=space.sale[index],profile=preview.roomProfiles?.find(p=>p.room===index);
  if(!room||preview.version!==2||profile?.outdoor)throw Error('An indoor v2 room is required');
  const layout=preview.layouts.find(l=>l.id===layoutId);
  if(!layout&&(layoutId!=='empty'||preview.layouts.length>=8))throw Error('Choose a layout');
  const id=layout?.id??fresh('exhibition-',new Set(preview.layouts.map(l=>l.id)));
  const entries=(layout?.items??[]).filter(item=>belongs(item,index)).map(item=>({item}));
  return {data,index,room,profile,doors:doorEnds(preview,index),layout,id,entries};
}

function conflict(session,item,others){
  const {wall,widthM:w,heightM:h,centerHeightM:y,offsetM:x}=item;
  if(!WALLS.includes(wall)||![w,h,x,y].every(Number.isFinite)||w<.01||h<.01)return 'size';
  if(Math.abs(x)+w/2+edge>wallWidth(session.room,wall)/2+epsilon||
      y-h/2<edge-epsilon||y+h/2+edge>session.room.altezzaM+epsilon)return 'edge';
  if(session.doors.some(d=>d.wall===wall&&Math.abs(d.offsetM-x)<(d.widthM+w)/2+edge&&
      y-h/2<d.heightM+edge))return 'door';
  if(others.some(({item:p})=>p.id!==item.id&&p.wall===wall&&
      Math.abs(p.offsetM-x)<(p.widthM+w)/2+gap-epsilon&&
      Math.abs(p.centerHeightM-y)<(p.heightM+h)/2+gap-epsilon))return 'overlap';
}

export function hangingIssues(session,entries){
  const issues=new Map();
  for(const {item} of entries){
    const reason=conflict(session,item,entries);
    if(reason)issues.set(item.id,reason);
  }
  return issues;
}

// Prefer the current hanging height, then look for the closest free space.
// If nothing fits, leave an editable draft with a visible validation error.
export function place(session,entries,item,wall){
  const base={...item,wall};
  const width=wallWidth(session.room,wall),height=session.room.altezzaM;
  const xLimit=(width-item.widthM)/2-edge,yLimit=item.heightM/2+edge;
  const xs=new Set([item.offsetM,0]),ys=new Set([item.centerHeightM,1.55]);
  const borders=[...session.doors.filter(d=>d.wall===wall).map(d=>({...d,centerHeightM:d.heightM/2})),
    ...entries.map(e=>e.item).filter(p=>p.wall===wall&&p.id!==item.id)];
  for(const p of borders){
    const dx=(p.widthM+item.widthM)/2+.12,dy=(p.heightM+item.heightM)/2+.12;
    xs.add(p.offsetM-dx).add(p.offsetM+dx);
    ys.add(p.centerHeightM-dy).add(p.centerHeightM+dy);
  }
  xs.add(-xLimit).add(xLimit);
  ys.add(yLimit).add(height-yLimit);
  const nearest=(values,start)=>[...values].sort((a,b)=>Math.abs(a-start)-Math.abs(b-start));
  const candidates=nearest(xs,item.offsetM);
  for(const centerHeightM of nearest(ys,item.centerHeightM)){
    for(const offsetM of candidates){
      const candidate={...base,offsetM,centerHeightM};
      if(!conflict(session,candidate,entries))return candidate;
    }
  }
  return {...base,offsetM:0,centerHeightM:height/2};
}

export function trialEntry(session,entries,wall,picture,previous){
  const {bytes,extension,title,credit,license,widthM,heightM}=picture;
  if(previous&&!previous.sample)throw Error('Only trial images can be replaced');
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX_ASSET||!['png','jpg','jpeg','webp'].includes(extension))
    throw Error('PNG, JPEG, WebP · max 20 MB');
  if(!title?.trim()||!credit?.trim()||!license?.trim())throw Error('Title, credit and permission are required');
  const used=new Set([...allItems(session.data.preview),...entries.map(e=>e.item)].map(p=>p.id));
  const id=previous?.id??fresh('painting-',used);
  const names=new Set([...Object.keys(session.data.files),...entries.map(e=>e.item.asset)].filter(Boolean)
    .map(name=>name.toLowerCase().replace(/\.[^.]+$/,'')));
  const asset=fresh('assets/painting-',names)+'.'+extension;
  const next={id,title:title.trim(),kind:'painting',sample:true,asset,credit:credit.trim(),license:license.trim(),
    widthM,heightM,room:session.index,wall,centerHeightM:previous?.centerHeightM??1.55,offsetM:previous?.offsetM??0};
  return {item:place(session,entries,next,wall),bytes};
}

export async function finishHanging(session,entries,title){
  const {data,index,layout,id}=session;
  if(hangingIssues(session,entries).size)throw Error('Check the wall positions');
  const remaining=new Map(entries.map(entry=>[entry.item.id,entry]));
  if(remaining.size!==entries.length)throw Error('Duplicate painting');
  const items=[];
  for(const original of layout?.items??[]){
    if(!belongs(original,index)){items.push(original);continue;}
    const change=remaining.get(original.id);
    if(!change||change.bytes){
      if(!original.sample)throw Error('Existing exhibition works are protected');
      if(change)items.push(change.item);
    }else{
      // Moving an existing artwork never alters ownership, sample status or links.
      const {wall,widthM,heightM,centerHeightM,offsetM}=change.item;
      items.push({...original,wall,widthM,heightM,centerHeightM,offsetM});
    }
    remaining.delete(original.id);
  }
  for(const entry of remaining.values()){
    if(!entry.bytes)throw Error('Missing trial image');
    items.push(entry.item);
  }
  const next={id,title:title.trim(),items};
  const layouts=layout?data.preview.layouts.map(l=>l.id===id?next:l):[...data.preview.layouts,next];
  const preview={...data.preview,layouts};
  const issues=validate(data.space,preview);
  if(issues.length)throw Error(issues.join('\n'));

  // Copy only referenced assets. A replaced image may still belong to another
  // room or layout, even when both paintings use the same local filename.
  const files={'space.json':data.files['space.json'],
    'preview.json':new TextEncoder().encode(JSON.stringify(preview,null,2)+'\n')};
  if(data.files['design.md'])files['design.md']=data.files['design.md'];
  for(const {item,bytes} of entries){
    if(!bytes)continue;
    if(!belongs(item,index)||item.sample!==true||item.commerce||!item.asset||
       Object.hasOwn(data.files,item.asset)||Object.hasOwn(files,item.asset))
      throw Error('Invalid trial image');
    files[item.asset]=bytes;
  }
  const assets=new Set(allItems(preview).map(item=>item.asset).filter(Boolean));
  let total=0;
  for(const name of assets){
    files[name]??=data.files[name];
    total+=files[name].length;
  }
  if(total>MAX_TOTAL)throw Error('Assets > 80 MB');
  const bytes=await packageProject(data.manifest.slug,files);
  return {bytes,data:await inspectArchive(bytes)};
}
