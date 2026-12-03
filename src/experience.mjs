// SPDX-License-Identifier: MIT
// Declarative experience profile. No contributed executable code.
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const only=(v,k)=>obj(v)&&Object.keys(v).every(x=>k.includes(x));
const str=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
const num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const slug=v=>typeof v==='string'&&/^(?=.{1,63}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const color=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
export const WALLS=['back','front','left','right'];
export const CAPABILITIES=Object.freeze(['door-pairs','outdoor','artwork-layouts','light-toggle','seat','readable-book','guestbook-local','artwork-contact','free-sculpture']);
export const allItems=p=>[...(p.items??[]),...(p.layouts??[]).flatMap(l=>Array.isArray(l?.items)?l.items:[])];
export const fixedItems=p=>p.items.filter(x=>['architecture','prop'].includes(x.kind)&&!x.sample);
export function sceneForLayout(p,id){
  if(p.version===1)return p;
  const layout=id==='empty'?null:p.layouts.find(l=>l.id===id);
  if(id!=='empty'&&!layout)throw Error('Unknown layout: '+id);
  return {...p,items:[...p.items,...(layout?.items??[])],layouts:[]};
}
export function doorEnds(p,room){
  return (p.doors??[]).flatMap(d=>d.from.room===room?[{...d.from,id:d.id,widthM:d.widthM,heightM:d.heightM,target:d.to}]:d.to.room===room?[{...d.to,id:d.id,widthM:d.widthM,heightM:d.heightM,target:d.from}]:[]);
}
export function doorPoint(end,room,inset=0){
  const w=room.larghezzaM/2,d=room.profonditaM/2;
  return end.wall==='back'?[end.offsetM,-d+inset]:end.wall==='front'?[end.offsetM,d-inset]:end.wall==='left'?[-w+inset,end.offsetM]:[w-inset,end.offsetM];
}
export function commerceHref(c){
  if(!only(c,['kind','url','email'])||!['auction','purchase','email'].includes(c.kind))return null;
  if(c.kind==='email'){
    if(c.url!==undefined||typeof c.email!=='string'||c.email.length>254||!/^[a-zA-Z0-9._+%-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(c.email)||c.email.includes('%'))return null;
    return 'mailto:'+c.email;
  }
  if(c.email!==undefined||!str(c.url,1000)||/[\s\\]/.test(c.url))return null;
  try{const u=new URL(c.url);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname&&u.port===''?u.href:null;}catch{return null;}
}
export function validateExperience(space,p,validateCore){
  if(!only(p,['version','items','roomProfiles','doors','layouts','featureProposals'])||p.version!==2||!Array.isArray(p.items)||!Array.isArray(p.layouts)||p.layouts.length>8||!Array.isArray(p.doors)||p.doors.length>24)return ['Invalid experience profile v2'];
  if(p.items.length>100||p.items.some(x=>!x||!['architecture','prop'].includes(x.kind)||x.sample!==false))return ['Empty template must contain only permanent architecture and props'];
  const baseSpace=validateCore(space,{version:1,items:[]});if(baseSpace.length)return baseSpace;
  const issues=[],rooms=space.sale,ids=new Set(),doors=[];
  const profiles=p.roomProfiles??[];
  if(!Array.isArray(profiles))return ['Invalid room profiles'];
  const baseProfiles=profiles.map(q=>{
    if(!only(q,['room','ceiling','floorColor','wallColor','lightColor','lightIntensity','skylight','outdoor','skyColor'])||(q.outdoor!==undefined&&typeof q.outdoor!=='boolean')||(q.skyColor!==undefined&&!color(q.skyColor))||(q.outdoor&&(q.ceiling||q.skylight)))issues.push('Invalid outdoor profile');
    const {outdoor,skyColor,...base}=q??{};return base;
  });
  const outdoor=i=>profiles.some(q=>q?.room===i&&q.outdoor===true);
  for(const d of p.doors){
    if(!only(d,['id','from','to','widthM','heightM'])||!slug(d.id)||ids.has(d.id)||!num(d.widthM,.9,4)||!num(d.heightM,2,4.5)){issues.push('Invalid door');continue;}
    ids.add(d.id);
    let valid=true;
    for(const e of [d.from,d.to]){
      const r=rooms[e?.room];
      if(!only(e,['room','wall','offsetM'])||!Number.isInteger(e.room)||!r||!WALLS.includes(e.wall)||!num(e.offsetM,-20,20)||Math.abs(e.offsetM)+d.widthM/2>(['back','front'].includes(e.wall)?r.larghezzaM:r.profonditaM)/2-.15||d.heightM>r.altezzaM){issues.push(d.id+': invalid endpoint');valid=false;}
    }
    if(!valid)continue;
    if(d.from.room===d.to.room){issues.push(d.id+': door must connect distinct rooms');continue;}
    for(const e of [d.from,d.to]){
      if(doors.some(a=>a.room===e.room&&a.wall===e.wall&&Math.abs(a.offsetM-e.offsetM)<(a.widthM+d.widthM)/2+.15))issues.push(d.id+': overlapping doorway');
      doors.push({...e,widthM:d.widthM,heightM:d.heightM});
    }
  }
  if(rooms.length>1){const visited=new Set([0]);for(let n=0;n<rooms.length;n++)for(const d of p.doors){if(visited.has(d?.from?.room))visited.add(d?.to?.room);if(visited.has(d?.to?.room))visited.add(d?.from?.room);}if(rooms.some((_,i)=>!visited.has(i)))issues.push('Every room must be reachable from room 0');}
  const strip=x=>{
    if(!obj(x))return x;
    const {interaction,commerce,...base}=x;
    if(interaction!==undefined){
      if(!['prop','architecture'].includes(x.kind)||!obj(interaction))issues.push(x.id+': invalid interaction');
      else if(interaction.kind==='light'){
        if(!only(interaction,['kind','color','intensity','defaultOn'])||!color(interaction.color)||!num(interaction.intensity,0,20)||typeof interaction.defaultOn!=='boolean')issues.push(x.id+': invalid light');
      }else if(interaction.kind==='seat'){
        if(!only(interaction,['kind','seatHeightM'])||!num(interaction.seatHeightM,.35,.65)||interaction.seatHeightM>x.heightM||x.solid===false||x.yM>0)issues.push(x.id+': invalid seat');
      }else if(interaction.kind==='book'){
        if(!only(interaction,['kind','text','guestbook'])||!str(interaction.text,8000)||typeof interaction.guestbook!=='boolean')issues.push(x.id+': invalid book');
      }else issues.push(x.id+': unsupported interaction');
    }
    if(commerce!==undefined&&(!['painting','sculpture'].includes(x.kind)||!commerceHref(commerce)))issues.push(x.id+': invalid artwork contact');
    if(x.kind==='painting'){
      if(outdoor(x.room))issues.push(x.id+': outdoor scenes require freestanding sculptures or a future painting surface capability');
      if(doors.some(d=>d.room===x.room&&d.wall===x.wall&&Math.abs(d.offsetM-x.offsetM)<(d.widthM+x.widthM)/2+.04&&x.centerHeightM-x.heightM/2<d.heightM+.04))issues.push(x.id+': painting overlaps a door');
    }
    return base;
  };
  const layouts=new Set(),fixed=p.items.map(strip);
  issues.push(...validateCore(space,{version:1,items:fixed,roomProfiles:baseProfiles}));
  for(const l of p.layouts){
    if(!only(l,['id','title','items'])||!slug(l.id)||l.id==='empty'||layouts.has(l.id)||!str(l.title,160)||!Array.isArray(l.items)||l.items.some(x=>!x||!['painting','sculpture'].includes(x.kind))){issues.push('Invalid exhibition layout');continue;}
    layouts.add(l.id);
    issues.push(...validateCore(space,{version:1,items:[...fixed,...l.items.map(strip)],roomProfiles:baseProfiles}));
  }
  const proposals=p.featureProposals??[];
  if(!Array.isArray(proposals)||proposals.length>20)issues.push('Invalid feature proposals');
  else{const used=new Set();for(const x of proposals){if(!only(x,['id','title','description','acceptance'])||!slug(x.id)||used.has(x.id)||!str(x.title,160)||!str(x.description,4000)||!str(x.acceptance,4000))issues.push('Invalid feature proposal');else used.add(x.id);}}
  const assets=new Set(allItems(p).map(x=>x?.asset).filter(Boolean));if(assets.size>100)issues.push('Too many unique assets');
  return issues;
}
