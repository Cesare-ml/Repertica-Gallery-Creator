import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectArchive,packageProject} from '../src/archive.mjs';
import {makeStarter} from '../src/starter.mjs';
import {inspectPackage} from '../scripts/package-review.mjs';
import {beginHanging,finishHanging,trialEntry,hangingIssues,place,fromLeft} from '../src/hanging.mjs';

const settings={name:'Study',width:10,depth:8,wall:'#e8dcba',floor:'pietra',light:'calda'};
const picture={title:'Painting',widthM:1,heightM:1.5,bytes:new Uint8Array([0,1,2]),credit:'Artist',license:'Test only',extension:'png'};
const encode=v=>new TextEncoder().encode(JSON.stringify(v));
const start=async(pictures=[])=>inspectArchive(await makeStarter({...settings,pictures}));

test('a first trial layout leaves the template empty and can be reopened in both readers',async()=>{
  const data=await start();
  const session=beginHanging(data,0,'empty');
  const work=trialEntry(session,[],'front',picture);
  const {bytes,data:result}=await finishHanging(session,[work],'Blue');
  assert.deepEqual(result,inspectPackage(bytes));
  assert.equal(result.preview.layouts[0].title,'Blue');
  assert.deepEqual(result.preview.items,[]);
  assert.deepEqual(data.preview.layouts,[]);
  const [painting]=result.preview.layouts[0].items;
  assert.equal(painting.sample,true);
  assert.equal(painting.wall,'front');
  assert.deepEqual(result.files[painting.asset],picture.bytes);
  assert.throws(()=>trialEntry(session,[],'back',{...picture,credit:' '}),/credit/);
  assert.throws(()=>trialEntry(session,[],'back',{...picture,license:''}),/permission/);
});

test('inside elevations mirror front/left offsets and keep frames away from doors and neighbours',async()=>{
  const data=await start();
  data.space.sale.push({...data.space.sale[0]});
  data.preview.doors=[{id:'door',widthM:2,heightM:3,from:{room:0,wall:'back',offsetM:0},to:{room:1,wall:'front',offsetM:0}}];
  const session=beginHanging(data,0,'empty');
  const a=trialEntry(session,[],'back',picture),b=trialEntry(session,[a],'back',picture);
  assert.equal(hangingIssues(session,[a,b]).size,0);
  assert.ok(a.item.offsetM<0&&b.item.offsetM>0);
  for(const [wall,expected] of [['back',6],['front',4],['left',3],['right',5]]){
    assert.equal(fromLeft(session.room,{wall,offsetM:1}),expected);
  }
  for(const [change,reason] of [[{offsetM:0},'door'],[{offsetM:b.item.offsetM},'overlap'],
    [{offsetM:4.49},'edge'],[{centerHeightM:.75},'edge'],[{heightM:NaN},'size']]){
    const entries=[{...a,item:{...a.item,...change}},b];
    assert.equal(hangingIssues(session,entries).get(a.item.id),reason);
    await assert.rejects(finishHanging(session,entries,'Blocked'),/wall/);
  }
  const moved=place(session,[a,b],b.item,'right');
  assert.equal(moved.wall,'right');
  assert.equal(hangingIssues(session,[a,{item:moved}]).size,0);
  data.preview.roomProfiles=[{room:1,outdoor:true}];
  assert.throws(()=>beginHanging(data,1,'empty'),/indoor/);
});

test('replacement never overwrites a shared image, including a protected work in another layout',async()=>{
  const source=await start([picture]);
  const {preview,manifest}=source;
  const shared={...preview.layouts[0].items[0],sample:false,commerce:{kind:'email',email:'qa@example.com'}};
  preview.layouts.push({id:'second',title:'Second',items:[shared]});
  const data=await inspectArchive(await packageProject(manifest.slug,{
    'space.json':source.files['space.json'],'preview.json':encode(preview),
    'design.md':encode('Preserve me'),[shared.asset]:picture.bytes
  }));
  const session=beginHanging(data,0,'salon');
  const trial=trialEntry(session,session.entries,'back',{...picture,bytes:new Uint8Array([3,4])},session.entries[0].item);
  const result=await finishHanging(session,[trial],'Study');
  assert.notEqual(trial.item.asset,shared.asset);
  assert.deepEqual(result.data.files[shared.asset],picture.bytes);
  assert.deepEqual(result.data.files['design.md'],data.files['design.md']);
  assert.deepEqual(result.data.preview.layouts[1],preview.layouts[1]);
  const removed=await finishHanging(beginHanging(result.data,0,'salon'),[],'Study');
  assert.ok(!removed.data.files[trial.item.asset]);
  assert.deepEqual(removed.data.files[shared.asset],picture.bytes);

  const locked=beginHanging(data,0,'second');
  assert.throws(()=>trialEntry(locked,locked.entries,'back',picture,shared),/trial/);
  await assert.rejects(finishHanging(locked,[],'Second'),/protected/);
  const moved=await finishHanging(locked,[{item:{...shared,offsetM:.8,sample:true,credit:'changed'}}],'Second');
  assert.deepEqual(moved.data.preview.layouts[1].items,[{...shared,offsetM:.8}]);
});
