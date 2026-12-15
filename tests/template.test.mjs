import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomsFromColor, readTemplate, templateHash} from '../src/palette-template.mjs';
import {validate} from '../src/contract.mjs';

test('colour studies are reversible, valid and only carry empty rooms',()=>{
  for(const count of [1,2,3]) for(const floor of ['pietra','cemento','legno-chiaro','legno-scuro']) for(const light of ['neutra','calda']) for(const strength of [.10,.63,1]) {
    const options={color:'#3a123c',count,floor,light,strength};
    assert.deepEqual(readTemplate(templateHash({...options,note:'not shared'})),options);
    const {space,preview}=roomsFromColor(options);
    assert.deepEqual(validate(space,preview),[]);
    assert.equal(space.sale.length,count);
    assert.equal(preview.doors.length,count-1);
    assert.deepEqual(preview.layouts[0].items,[]);
  }
});

test('URL options cannot supply additional data or load an outside resource',()=>{
  const valid='#atelier=143a30.68.2.legno-chiaro.calda';
  assert.equal(readTemplate(valid)?.color,'#143a30');
  for(const hash of ['',valid+'#',valid+'&x=1',valid+'\n',valid.replace('143a30','bad'),valid.replace('.2.','.4.'),valid.replace('.68.','.101.'),valid.replace('calda','https://invalid.example')]){
    assert.equal(readTemplate(hash),null);
  }
});
