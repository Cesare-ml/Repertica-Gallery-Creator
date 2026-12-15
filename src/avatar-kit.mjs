// SPDX-License-Identifier: MIT
// Original articulated figurines. One vertex-coloured mesh per moving part.
// Local +Z faces the viewer, the ground is Y=0, world scale is in metres.
import * as T from 'three';
import {describeAvatar} from './avatar-data.mjs';

const pi=Math.PI;
const shapes=new Map();
function shape(key,make){
  if(!shapes.has(key))shapes.set(key,make());
  return shapes.get(key);
}
const ink='#201d29',ivory='#fff4dc',gold='#e6ac50',shoe='#302c34';
const tint=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
function sculpt(parent,material,fn){
  const pos=[],norm=[],col=[],tri=[];
  const point=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4(),rotation=new T.Quaternion(),size=new T.Vector3(),nm=new T.Matrix3();
  function add(g,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const c=new T.Color(color);
    if(rx?.isQuaternion)rotation.copy(rx);
    else rotation.setFromEuler(new T.Euler(rx,ry,rz));
    matrix.compose(point.set(x,y,z),rotation,size.set(w,h,d));
    nm.getNormalMatrix(matrix);
    const start=pos.length/3,attr=g.attributes;
    for(let i=0;i<attr.position.count;i++){
      point.fromBufferAttribute(attr.position,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(attr.normal,i).applyMatrix3(nm).normalize();
      pos.push(point.x,point.y,point.z);
      norm.push(normal.x,normal.y,normal.z);
      col.push(c.r,c.g,c.b);
    }
    if(g.index){for(const i of g.index.array)tri.push(start+i);}
    else for(let i=0;i<attr.position.count;i++)tri.push(start+i);
  }
  const ball=(c,x,y,z,w,h=w,d=w,...r)=>add(shape(w>.16?'head':'orb',()=>new T.SphereGeometry(1,w>.16?24:12,w>.16?16:9)),c,x,y,z,w,h,d,...r);
  const box=(...args)=>add(shape('box',()=>new T.BoxGeometry()),...args);
  const cone=(c,x,y,z,w,h,d,ratio=1,...r)=>add(shape('tube'+ratio,()=>new T.CylinderGeometry(ratio,1,1,20)),c,x,y,z,w,h,d,...r);
  const ring=(c,x,y,z,w,h,t,...r)=>add(shape('rim'+t,()=>new T.TorusGeometry(1,t,6,24)),c,x,y,z,w,h,w,...r);
  const rod=(c,x,y,z,u,v,q,w)=>{
    const dir=new T.Vector3(u-x,v-y,q-z);
    const len=dir.length();
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    cone(c,(x+u)/2,(y+v)/2,(z+q)/2,w,len,w,1,rot);
  };
  const flower=(x,y,z,c,r=.018)=>{
    for(let i=0;i<5;i++){
      const a=i*pi*.4;
      ball(c,x+Math.cos(a)*r,y+Math.sin(a)*r,z,r*.8,r*.8,r*.64);
    }
    ball(gold,x,y,z+r*.56,r*.67);
  };
  fn({ball,box,cone,rod,ring,flower});
  const geo=new T.BufferGeometry();
  for(const [key,values] of [['position',pos],['normal',norm],['color',col]])geo.setAttribute(key,new T.Float32BufferAttribute(values,3));
  geo.setIndex(tri);
  geo.computeBoundingBox();
  const mesh=new T.Mesh(geo,material);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
}

function portrait(p,{ball,box,cone,rod,ring,flower}){
  const {skin:s,hair:h,coat:c,accent:a,detail,hat,cut}=p;
  const dark=tint(h,ink,.25),blush=tint(s,'#c24b42',.24);
  // All coordinates are relative to the neck pivot.
  ball(s,0,.196,0,.208,.228,.2);
  ball(s,0,.119,.024,.185,.146,.172);
  for(const i of [-1,1]){
    ball(s,.203*i,.154,0,.04,.055,.036);
    ball(blush,.218*i,.15,.024,.015,.029,.01);
    ball(ink,.079*i,.164,.186,.018,.026,.014);
    ball(ivory,.079*i-.004,.174,.198,.0055);
    ball(dark,.078*i,.216,.188,.04,.009,.009,0,i*.34,i*.09);
    ball(blush,.122*i,.118,.159,.03,.013,.008,0,i*.67);
    if(detail===4){ball(gold,i*.217,.105,.032,.014);ball(a,i*.217,.077,.032,.017,.025,.017);}
    if(detail===5)for(let k=0;k<3;k++)ball(tint(s,'#612d26',.49),i*(.1+k*.015),.122+(k%2)*.012,.179-.009*k,.0045);
  }
  ball(tint(s,'#c75943',.12),0,.127,.201,.023,.02,.018);
  for(const i of [-1,1]){
    rod('#873b36',0,.069,.189,i*.028,.075,.187,.005);
    if(detail===6)ball(h,i*.028,.091,.198,.037,.014,.014,0,0,-.28*i);
  }
  if(detail>=1&&detail<=3){
    const frames=detail===1?'#564039':ink;
    for(const i of [-1,1]){
      const x=.081*i;
      if(detail===1)ring(frames,x,.165,.211,.059,.059,.097,0,i*.18);
      if(detail===2){
        for(const j of [-1,1]){
          box(frames,x,.165+j*.043,.212,.133,.013,.015,0,i*.18);
          box(frames,x+j*.061,.165,.211-j*i*.011,.012,.09,.015);
        }
      }
      if(detail===3){
        ball(ink,x,.165,.21,.068,.054,.014,0,i*.18);
        rod('#82909a',x-.028,.169,.225,x-.005,.197,.225,.004);
      }
      rod(frames,i*.14,.174,.198,i*.208,.184,.023,.007);
    }
    rod(frames,-.028,.168,.215,.028,.168,.215,.007);
  }
  const wrap=['wrap'].includes(cut),base=wrap?a:h;
  ball(base,0,.316,-.035,.223,.149,.209);
  ball(base,0,.229,-.103,.21,.201,.127);
  for(const i of [-1,1])ball(base,i*.181,.25,.034,.038,.086,.081);
  if(!wrap){
    if(cut==='part'||cut==='bun'||cut==='long'||cut==='braid'||cut==='braids'||cut==='twins'){
      for(const i of [-1,1])ball(h,i*.112,.324,.09,.114,.069,.088,0,.2*i,-.44*i);
    }else if(cut==='bob'){
      ball(h,0,.341,.079,.211,.095,.134);
      for(const i of [-1,1])ball(h,i*.177,.16,-.059,.069,.228,.136,0,0,.11*i);
    }else if(cut==='wave'||cut==='short'){
      ball(h,-.04,.337,.104,.175,.091,.102,.18,0,.21);
      ball(h,.137,.315,.081,.073,.06,.073);
    }
    if(cut==='bun'||cut==='twins'){
      for(const i of (cut==='twins'?[-1,1]:[0])){
        ball(a,.17*i,.394,-.106,.084,.063,.071);
        ball(h,.194*i,.433,-.11,.107,.099,.098);
      }
    }
    if(cut==='long'||cut==='braid')ball(h,0,.077,-.16,.208,.277,.088);
    if(cut==='braids'||cut==='braid'){
      for(const i of (cut==='braids'?[-1,1]:[0]))for(let k=0;k<6;k++){
        const z=i===0?-.239:.085;
        ball(k===4?a:h,i*(.188+(k%2)*.013),.161-.051*k,z,.05-k*.003,.056,.043);
      }
    }
    if(cut==='puff'||cut==='curls'){
      const puff=cut==='puff';
      for(let j=0;j<12;j++){
        const angle=j*pi/6;
        ball(h,Math.sin(angle)*.184,.327+Math.cos(angle*2)*.015,Math.cos(angle)*.157-.025,.083,.086,.08);
      }
      if(puff){
        ball(h,0,.43,-.124,.225,.157,.18);
        for(let j=0;j<10;j++)ball(h,Math.cos(j*pi*.2)*.176,.471+Math.sin(3*j)*.038,-.121+Math.sin(j*pi*.2)*.14,.085);
      }else for(let j=-2;j<3;j++)ball(h,j*.059,.422-Math.abs(j)*.016,.01,.078);
    }
    if(cut==='locks')for(let j=0;j<13;j++){
      const angle=(j-6)*.337;
      ball(h,.212*Math.sin(angle),.19+.022*(j%3),-.188*Math.cos(angle)-.016,.043,.249,.048,.12*Math.cos(angle),0,.1*Math.sin(angle));
    }
    if(cut==='spikes'||cut==='crest')for(let j=-3;j<=3;j++){
      if(cut==='crest')ball(h,0,.392-Math.abs(j)*.013,j*.057,.062,.157,.065,j*.21);
      else cone(h,j*.05,.443-Math.abs(j)*.014,.033,.059,.211,.073,.02,0,0,-.21*j);
    }
  }
  if(hat==='beret'){
    ball(a,-.042,.435,.008,.263,.102,.237,0,0,.176);
    ball(a,-.036,.533,0,.023,.024,.023);
    ball(gold,.125,.402,.18,.018);
  }
  if(hat==='band'||hat==='flowers'){
    cone(a,0,.313,-.01,.245,.052,.245,1,0,0,-.04);
    if(hat==='flowers')for(let i=-3;i<=3;i++)flower(Math.sin(i*.395)*.256,.317,Math.cos(i*.395)*.245,i%2?ivory:a,.026);
    else for(const i of [-1,1])ball(a,.158+i*.026,.392,.172,.028,.069,.029,0,0,-.76*i);
  }
  if(['bucket','fedora','straw','top','cap','cycle'].includes(hat)){
    const fabric=hat==='straw'?'#edbd73':hat==='top'?ink:c;
    const high=hat==='top',cap=hat==='cap'||hat==='cycle';
    if(cap)ball(fabric,0,.355,0,.238,.16,.235);
    else cone(fabric,0,high?.473:.412,0,.228,high?.287:.183,.216,high?1.06:.83);
    cone(a,0,.363,0,.236,.052,.226,.985);
    if(cap)ball(a,0,.327,.197,.181,.019,.167,.09);
    else cone(fabric,0,hat==='bucket'?.298:.321,0,hat==='straw'?.354:.296,hat==='bucket'?.11:.026,hat==='straw'?.35:.289,hat==='bucket'?.73:1);
    if(hat==='top')box(gold,.129,.367,.195,.04,.04,.021,0,.38,pi/4);
  }
  if(['pom','beanie','watch'].includes(hat)){
    ball(c,0,.375,0,.241,.179,.235);
    cone(a,0,.339,0,.249,.085,.244,.983);
    if(hat==='pom')ball(ivory,0,.559,0,.076);
    if(hat==='beanie')box(ivory,-.056,.341,.238,.052,.04,.012,0,-.19);
  }
  if(hat==='phones'){
    ring(ink,0,.219,-.012,.246,.264,.098);
    for(const i of [-1,1]){
      ball(c,.244*i,.17,-.012,.055,.096,.082);
      cone(a,.293*i,.17,-.012,.059,.028,.059,1,0,0,pi/2);
    }
  }
  if(hat==='turban'||hat==='veil'){
    ball(a,0,.38,-.005,.246,.159,.231);
    for(const i of [-1,1])ball(a,i*.115,.33,.111,.14,.08,.105,0,0,-.55*i);
    if(hat==='veil'){
      ball(a,0,.107,-.133,.239,.278,.154);
      for(const i of [-1,1])ball(a,i*.196,.129,.019,.058,.222,.1,0,0,-.04*i);
      ball(a,0,-.02,.089,.224,.077,.118);
    }else ball(gold,0,.307,.215,.031);
  }
  if(hat==='pin')flower(.195,.29,.118,gold,.032);
  if(hat==='moon'){
    for(let j=0;j<11;j++){
      const a=j*.395-.42;
      ball(gold,.173-Math.sin(a)*.066,.432+Math.cos(a)*.071,.102,.01+Math.sin(j*pi/10)*.016);
    }
  }
  if(hat==='goggles'||hat==='gear'){
    cone('#613729',0,.334,-.005,.237,.06,.232);
    for(const i of [-1,1]){
      ring(gold,i*.093,.338,.211,.069,.069,.22,0,i*.25);
      ball('#345969',i*.093,.338,.209,.069,.065,.016,0,i*.25);
      ball(ivory,i*.093-.018,.359,.23,.012);
    }
  }
  if(hat==='fin'||hat==='sprout'){
    for(const i of [-1,1]){
      ball(a,.061*i,.487,0,.043,.104,.043,0,0,-i*.78);
      if(hat==='fin')ball(a,.107*i,.435,0,.03,.094,.035,0,0,-i*1.12);
    }
    if(hat==='sprout')flower(.159,.345,.16,ivory,.034);
  }
}

function outfit(p,{ball,box,cone,rod,ring,flower}){
  const {suit,skin,coat:c,accent:a,sign}=p;
  const dark=tint(c,ink,.45);
  cone(skin,0,1.306,0,.088,.178,.085);
  ball(c,0,1.16,0,.205,.135,.142);
  cone(c,0,.963,0,.193,.475,.145,1.03);
  ball(c,0,.743,0,.193,.073,.144);
  ball(dark,0,1.27,0,.143,.044,.116);
  if(['dress','cape','cloak','petal','poncho'].includes(suit)){
    const radius=suit==='poncho'?.316:.249;
    cone(c,0,1.078,0,radius,.403,.199,.52);
    cone(a,0,.88,0,radius+.005,.037,.204,.96);
    if(suit==='cape'||suit==='cloak')ball(c,0,.967,-.153,.294,.396,.103);
    if(suit==='petal')for(let j=-2;j<=2;j++)ball(a,j*.081,1.194,.126-j*j*.012,.051,.105,.039,0,0,.34*j);
  }
  if(suit==='stripe'||suit==='puffer'){
    for(let i=0;i<5;i++){
      const y=.786+.096*i;
      if(suit==='stripe')cone(a,0,y,0,.202,.036,.152);
      else ball(i===4?a:c,0,y,0,.225,.079,.166);
    }
  }
  if(['bomber','coat','pilot','hood','sweater','cargo','puffer'].includes(suit)){
    cone(suit==='pilot'?ivory:a,0,1.268,0,.168,.075,.15,.93);
    cone(dark,0,.757,0,.204,.072,.155);
    if(suit!=='sweater')box(ivory,0,1.016,suit==='puffer'?.17:.151,.012,.495,.012);
    if(suit==='hood'){
      ball(c,0,1.208,-.139,.249,.182,.129);
      for(const i of [-1,1])rod(ivory,i*.063,1.238,.146,i*.078,1.096,.152,.007);
    }
  }
  if(['bib','apron'].includes(suit)){
    for(const i of [-1,1]){
      rod(a,.132*i,1.25,.085,.107*i,1.026,.144,.024);
      ball(gold,.111*i,1.078,.157,.015);
      rod(a,.128*i,1.25,-.086,-.072*i,.881,-.155,.017);
    }
    box(a,0,.951,.133,.261,.266,.045);
    cone(a,0,.806,0,.21,.172,.158,.958);
    box(tint(a,ink,.14),0,.882,.159,.178,.113,.016);
    ball(a,0,.735,0,.2,.092,.146);
  }
  if(['lab','suit','vest','tails','cardigan'].includes(suit)){
    box(ivory,0,1.054,.138,.153,.379,.038);
    for(const i of [-1,1]){
      box(c,i*.105,.983,.116,.103,.477,.059,0,.32*i);
      box(suit==='tails'?dark:a,i*.091,1.111,.163,.059,.272,.024,0,.26*i,-.37*i);
      box(dark,.131*i,.881,.128,.088,.061,.021,0,.57*i);
    }
    for(let j=0;j<3;j++)ball(gold,0,.824+j*.062,.149,.013);
    if(suit==='tails')for(const i of [-1,1])ball(c,i*.095,.69,-.143,.106,.284,.041,0,0,.16*i);
  }
  const strap=(reverse=1)=>rod(dark,-.156*reverse,1.248,.146,.176*reverse,.786,.17,.025);
  const lens=(x,y,r)=>{
    cone(ink,x,y,.245,r,.081,r,1,pi/2);
    cone('#526f7e',x,y,.287,r*.72,.018,r*.72,1,pi/2);
    ball(ivory,x-.016,y+.014,.299,r*.18);
  };
  if(sign==='camera'||sign==='binoculars'){
    for(const i of [-1,1])rod(ink,i*.138,1.234,.137,i*.066,.982,.195,.013);
    box(ink,0,.964,.178,.246,.144,.092);
    box(a,0,1.001,.226,.237,.019,.012);
    if(sign==='camera'){box(ink,-.054,1.04,.178,.064,.037,.067);lens(0,.962,.064);}
    else for(const i of [-1,1])lens(.063*i,.962,.052);
  }
  if(sign==='scarf'){
    ball('#b52b30',0,1.26,0,.189,.067,.165);
    box('#b52b30',.095,1.124,.16,.084,.257,.038,0,0,.16);
    box(ivory,.113,1.03,.185,.084,.019,.01,0,0,.16);
  }
  if(sign==='tie')box(a,0,1.097,.168,.044,.278,.021);
  if(sign==='bow'||sign==='diamond'){
    for(const i of [-1,1])cone(sign==='bow'?'#862333':a,i*.037,1.211,.163,.045,.067,.024,.33,0,0,i*pi/2);
    if(sign==='diamond')box(ivory,.135,1.139,.162,.042,.042,.018,0,.25,pi/4);
  }
  if(sign==='messenger'||sign==='satchel'||sign==='book'||sign==='folio'){
    strap(sign==='book'?-1:1);
    const x=sign==='book'?-.116:.115;
    box(a,x,.83,.217,.235,.179,.076,0,.14*Math.sign(x),-.076);
    box(dark,x,.872,.255,.233,.084,.024,0,.14*Math.sign(x),-.076);
    ball(gold,x,.833,.273,.017);
    if(sign==='book'||sign==='folio')box(ivory,x,.913,.215,.208,.026,.072,0,.14*Math.sign(x),-.076);
  }
  if(['pack','plans','wings','pencils','pencil'].includes(sign)){
    const pack=sign==='pack';
    if(pack){
      for(const i of [-1,1])rod(ink,.132*i,1.259,.114,.138*i,.879,.126,.024);
      box(dark,0,.998,-.179,.369,.482,.19);
      ball(a,0,1.197,-.18,.208,.108,.107);
      box(a,0,.932,-.273,.274,.204,.072);
    }
    if(sign==='plans')for(const i of [-1,1])cone(ivory,.112*i,1.03,-.163,.044,.644,.044,1,0,0,.136);
    if(sign==='pencils'||sign==='pencil')for(let j=0;j<3;j++){
      const x=(sign==='pencils'?-.087:-.13)+j*.023;
      box([a,'#c74437',ivory][j],x,1.067,.151,.019,.099+j*.025,.017);
      cone('#e6ad73',x,1.126+j*.013,.011+.141,.012,.023,.012,.06);
      box(dark,sign==='pencils'?-.065:-.1,.988,.162,.11,.123,.019);
    }
    if(sign==='wings')for(const i of [-1,1])for(let j=0;j<3;j++)box(gold,.092*i,1.103-.02*j,.156,.109-j*.03,.013,.012);
  }
  if(sign==='equalizer'||sign==='keys')for(let j=-3;j<=3;j++)box(sign==='keys'?(j%2?ink:ivory):a,j*.031,1.062,.156,.024,sign==='keys'?.132:.056+.1*Math.abs(Math.sin(j*2.18)),.018);
  if(sign==='bolt')for(const i of [-1,1])box(a,i*.016,1.052+.05*i,.161,.06,.139,.017,0,0,-.52);
  if(sign==='note'){
    rod(gold,.102,1.204,.168,.102,1.095,.182,.008);
    ball(gold,.083,1.1,.182,.027,.02,.012);
  }
  if(sign==='bouquet'||sign==='bloom'||sign==='leaf'){
    for(let i=-1;i<=1;i++){
      ball('#558353',.074+i*.037,1.027,.179,.024,.056,.019,0,0,-.55*i);
      if(sign!=='leaf')flower(.077+i*.046,1.087-Math.abs(i)*.027,.198,i?ivory:a,.024);
    }
  }
  if(sign==='chain'||sign==='anchor'||sign==='stars'||sign==='shell'){
    for(const i of [-1,1])rod(gold,.126*i,1.21,.156,0,1.053,.189,.008);
    if(sign==='stars')for(let j=-2;j<=2;j++)box(gold,.066*j,1.009+Math.abs(j)*.051,.192,.031,.031,.011,0,0,pi/4);
    if(sign==='shell')for(let j=-2;j<=2;j++)ball(ivory,.019*j,1.048,.203,.016,.047,.013,0,0,-j*.28);
    if(sign==='anchor'){rod(gold,0,1.088,.188,0,.979,.19,.01);rod(gold,-.046,1.036,.19,.046,1.036,.19,.009);}
    if(sign!=='shell')ring(gold,0,1.02,.198,.046,.046,.175);
  }
  if(sign==='rhythm')for(let i=-3;i<=3;i++)box(a,.062*i,1.026,.185-i*i*.006,.044,.044,.019,0,.21*i,pi/4);
  if(sign==='clay'||sign==='badge'||sign==='cog'){
    if(sign==='cog'){ring(gold,0,1.032,.174,.064,.064,.31);for(let i=0;i<8;i++)box(gold,.078*Math.cos(.785*i),1.032+.078*Math.sin(.785*i),.171,.034,.034,.034,0,0,.785*i);}
    else box(ivory,.091,1.017,.172,.074,.081,.013);
  }
}

export function createAvatar(code){
  const p=describeAvatar(code),c=p.coat,a=p.accent;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
  const group=(parent,name,x=0,y=0,z=0)=>{
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent?.add(g);return g;
  };
  const root=group(null,'creator-visitor'),body=group(root,'body'),chest=group(body,'torso'),head=group(chest,'head',0,1.31);
  root.userData.visual='avatar';root.userData.avatar=code;
  sculpt(chest,material,tools=>outfit(p,tools));
  sculpt(head,material,tools=>portrait(p,tools));
  const legs=[],arms=[],shins=[];
  const flare=['dress','cloak','petal','apron','coat','lab'].includes(p.suit);
  const pants=p.suit==='bib'?a:p.suit==='cargo'?tint(c,ink,.47):['tails','suit'].includes(p.suit)?c:ink;
  const long=['dress','cloak','petal'].includes(p.suit);
  for(const i of [-1,1]){
    const leg=group(body,'hip',i*.102,.726),shin=group(leg,'knee',0,-.339);
    const arm=group(chest,'arm',i*.229,1.185);
    legs.push(leg);arms.push(arm);shins.push(shin);
    sculpt(leg,material,({ball,cone,box})=>{
      cone(pants,0,-.17,0,.084,.34,.093,1.15);
      ball(pants,0,-.335,0,.084,.078,.093);
      if(flare){
        const fabric=p.suit==='apron'?a:c;
        cone(fabric,0,-.064,0,.119,long?.365:.233,.163,.98);
        if(long)cone(a,0,-.226,0,.121,.023,.165);
      }
      if(p.suit==='cargo')box(c,.072*i,-.229,0,.067,.141,.129);
    });
    sculpt(shin,material,({ball,cone,box})=>{
      cone(pants,0,-.139,0,.069,.29,.074,1.19);
      cone(long?c:a,0,-.243,0,.075,.047,.083);
      ball(shoe,0,-.301,.036,.087,.071,.138);
      box(ivory,0,-.356,.033,.162,.04,.235);
      ball(ivory,0,-.349,.119,.081,.027,.059);
    });
    sculpt(arm,material,({ball,cone})=>{
      ball(c,0,0,0,.079,.086,.093);
      cone(c,0,-.122,0,.069,.256,.078,1.13);
      ball(c,0,-.25,0,.069,.067,.078);
      cone(c,0,-.336,.023,.059,.19,.068,1.142,-.239);
      cone(a,0,-.429,.043,.065,.044,.073,1,-.239);
      ball(p.skin,0,-.495,.056,.059,.079,.065);
      ball(p.skin,-.038*i,-.484,.102,.026,.043,.027);
    });
  }
  const b=new T.Box3().setFromObject(body,true),scale=1.75/(b.max.y-b.min.y),ground=-b.min.y*scale;
  body.scale.setScalar(scale);body.position.y=ground;
  const shadow=new T.Mesh(new T.CircleGeometry(.282,26),new T.MeshBasicMaterial({color:0x261c24,transparent:true,opacity:.16,depthWrite:false}));
  shadow.rotation.x=-pi/2;shadow.position.y=.006;root.add(shadow);
  let seated=false,phase=0,speed=0,disposed=false;
  function setSeated(value,height=.48){
    seated=!!value;speed=0;
    body.position.y=seated?height-.631*scale:ground;
    head.rotation.set(0,0,0);chest.rotation.set(0,0,0);
    for(let i=0;i<2;i++){
      legs[i].rotation.x=seated?-pi/2:0;
      shins[i].rotation.x=seated?pi/2:0;
      arms[i].rotation.x=seated?-.65:0;
    }
  }
  function update(dx=0,dz=0,dt=0){
    if(seated||disposed)return;
    const moving=Math.hypot(dx,dz)>1e-5;
    if(moving)root.rotation.y=Math.atan2(dx,dz);
    const step=Math.min(.09,Math.max(0,dt));
    speed=T.MathUtils.damp(speed,moving?1:0,17,step);
    if(speed<.001&&!moving)speed=0;
    phase+=step*9.4*speed;
    const swing=Math.sin(phase)*speed;
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      const bend=Math.max(0,-side*Math.cos(phase))*speed*.52;
      legs[i].rotation.x=swing*.51*side-bend*.41;
      shins[i].rotation.x=bend;
      arms[i].rotation.x=-swing*side*.433;
    }
    chest.rotation.y=-swing*.11;
    head.rotation.y=swing*.075;
    body.position.y=ground+(1-Math.abs(Math.cos(phase)))*.026*speed;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;root.removeFromParent();
    root.traverse(o=>o.geometry?.dispose());
    shadow.material.dispose();material.dispose();
  }
  return {root,update,setSeated,dispose};
}
