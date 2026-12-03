import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validate} from '../src/contract.mjs';
import {allItems,doorEnds,sceneForLayout,commerceHref} from '../src/experience.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../public/galleries/experience-demo/'+n+'.json',import.meta.url)));
test('v2 template, variants, paired doors and outdoor example',()=>{const s=read('space'),p=read('preview');assert.deepEqual(validate(s,p),[]);assert.equal(sceneForLayout(p,'empty').items.length,3);assert.equal(sceneForLayout(p,'first-exhibition').items.length,5);assert.equal(doorEnds(p,0).length,2);assert.equal(doorEnds(p,1)[0].target.room,0);assert.equal(allItems(p).length,6);});
test('rejects duplicate endpoints, disconnected rooms, executable actions and unsafe commerce',()=>{const s=read('space'),p=read('preview');p.doors.push({...p.doors[0],id:'duplicate'});assert.ok(validate(s,p).some(x=>x.includes('overlapping')));p.doors=[];assert.ok(validate(s,p).some(x=>x.includes('reachable')));assert.equal(commerceHref({kind:'purchase',url:'javascript:alert(1)'}),null);assert.equal(commerceHref({kind:'email',email:'a@example.com?bcc=x'}),null);assert.equal(commerceHref({kind:'auction',url:'https://example.com/auction'}),'https://example.com/auction');p.items[0].interaction={kind:'eval',code:'alert(1)'};assert.ok(validate(s,p).some(x=>x.includes('unsupported')));});

test('malformed layouts and space are rejected rather than crashing',()=>{const p=read('preview');p.layouts.push(null);assert.ok(validate(read('space'),p).length);assert.ok(validate({sale:'invalid'},p).length);});
