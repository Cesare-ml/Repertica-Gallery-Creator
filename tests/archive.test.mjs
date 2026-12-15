import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,unzipSync} from 'fflate';
import {inspectArchive} from '../src/archive.mjs';
import {inspectPackage} from '../scripts/package-review.mjs';
import {makeStarter} from '../src/starter.mjs';

const settings = {name:'Luce e città', width:6, depth:8, wall:'#efdfef', floor:'pietra', light:'calda'};
const picture = {bytes:new Uint8Array([0,1,2]), title:'Uno', credit:'Test', license:'Fixture only',
  widthM:1, heightM:1.75, extension:'png'};

test('browser and CLI agree on the reusable template and the trial layout', async () => {
  const zip = await makeStarter({...settings,pictures:[picture,picture,picture]});
  const result = await inspectArchive(zip);
  assert.deepEqual(result,inspectPackage(zip));
  assert.equal(result.manifest.slug,'luce-e-citta');
  assert.equal(result.manifest.status,'review-required');
  assert.deepEqual(result.preview.items,[]);
  assert.deepEqual(result.preview.layouts[0].items.map(w=>w.offsetM),[-2,0,2]);
  assert.ok(result.preview.layouts[0].items.every(w=>w.sample));
  assert.deepEqual(result.files['assets/work-2.png'],picture.bytes);
  assert.deepEqual(inspectPackage(await makeStarter(settings)).preview.layouts,[]);
});

test('both readers refuse changed files, missing images or extra files', async () => {
  const zip = await makeStarter({...settings,pictures:[picture]});
  for (const change of [
    files => files['assets/work-1.png'][0]++,
    files => delete files['assets/work-1.png'],
    files => {files['assets/extra.png']=picture.bytes;}
  ]) {
    const files = unzipSync(zip);
    change(files);
    const edited = zipSync(files);
    await assert.rejects(inspectArchive(edited));
    assert.throws(()=>inspectPackage(edited));
  }
});
