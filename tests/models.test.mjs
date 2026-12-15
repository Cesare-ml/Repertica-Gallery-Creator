import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {inspectArchive} from '../src/archive.mjs';
import {sceneForLayout} from '../src/experience.mjs';

const models=JSON.parse(readFileSync(new URL('../src/models.json',import.meta.url)));
const root=new URL('../public/models/',import.meta.url);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const released=[
  'etoile','luce-nordica','pozzolana','corte-di-kyoto','riad-di-zellige','serra-delle-felci','officina-27','cobalto','palazzo-delle-muse','spazio-prisma',
  'peristilio-d-attica','orbita-di-travertino','vele-del-porto','sala-dell-organo','faglia','laguna-di-vetro','labirinto-di-siepi','chiostro-gotico','linea-d-ombra','isole-sospese',
  'casa-del-larice','basalto','stazione-aurora','massa-critica','grotta-polare','casa-sol','sipario','biblioteca-di-noce','giardino-di-sabbia','cetacea'
];

test('the 30 published model links resolve to distinct local ZIPs and three verified room previews each',()=>{
  assert.deepEqual(models.map(m=>m.slug),released);
  const files=new Set();
  for(const [index,m] of models.entries()){
    assert.equal(m.number,index+1);
    assert.equal(m.rooms.length,3);
    assert.equal(m.area,Math.round(m.rooms.reduce((area,r)=>area+r.w*r.d,0)));
    for(const text of [m.title,m.style,m.description,...m.rooms.map(r=>r.name)]){
      for(const lang of ['it','en'])assert.ok(text[lang]?.trim(),m.slug+' · '+lang);
    }
    assert.equal(m.zip,m.slug+'-'+m.sha.slice(0,12)+'.zip');
    files.add(m.zip);
    for(const [i,room] of m.rooms.entries()){
      assert.match(room.thumb,/^[a-z0-9-]+\.webp$/);
      const bytes=readFileSync(new URL(room.thumb,root));
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
      assert.equal(room.thumb,m.slug+'-'+i+'-'+sha(bytes).slice(0,8)+'.webp');
      files.add(room.thumb);
    }
  }
  assert.equal(files.size,120);
  assert.deepEqual(readdirSync(root).sort(),[...files].sort());
});

test('every template matches its SHA-256, archive manifest, bilingual rooms and sample layout',async()=>{
  for(const m of models){
    const bytes=readFileSync(new URL(m.zip,root));
    assert.equal(bytes.length,m.bytes,m.slug);
    assert.equal(sha(bytes),m.sha,m.slug);
    const {manifest,space,preview}=await inspectArchive(bytes);
    assert.equal(manifest.slug,m.slug);
    assert.deepEqual(space.nome,m.title,m.slug);
    assert.equal(space.sale.length,3);
    assert.equal(preview.version,2);
    const connected=new Set(preview.doors.flatMap(d=>[d.from.room,d.to.room]));
    assert.deepEqual(connected,new Set([0,1,2]),m.slug);
    const empty=sceneForLayout(preview,'empty').items;
    const furnished=sceneForLayout(preview,'studi').items;
    assert.ok(!empty.some(p=>p.kind==='painting'));
    const works=furnished.filter(p=>p.kind==='painting');
    assert.equal(works.length,m.works,m.slug);
    assert.ok(works.every(p=>p.sample===true),m.slug);
    for(const [index,r] of m.rooms.entries()){
      const room=space.sale[index];
      assert.deepEqual(room.nome,r.name,m.slug);
      assert.deepEqual([room.larghezzaM,room.profonditaM,room.altezzaM],[r.w,r.d,r.h],m.slug);
      assert.equal(works.filter(p=>p.room===index).length,r.works,m.slug);
    }
  }
});
