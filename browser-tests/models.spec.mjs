import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {inspectArchive} from '../src/archive.mjs';

const readJson=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const {version}=readJson('../package.json');
const models=readJson('../src/models.json');
const portable=new URL('../exports/Repertica-Gallery-Creator-'+version+'.html',import.meta.url);
const etoile=models.find(m=>m.slug==='etoile'),cetacea=models.find(m=>m.slug==='cetacea');

test('offline catalogue embeds all 30 models, filters by size and accent, and saves an edited copy',async({page,context},info)=>{
  const network=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await context.setOffline(true);
  await page.setViewportSize({width:390,height:844});
  await page.goto(portable.href+'?lang=it&models=1');
  const dialog=page.locator('#model-dialog'),cards=dialog.locator('.model-card');
  await expect(dialog).toBeVisible();
  await expect(cards).toHaveCount(30);
  await expect(dialog.locator('h3')).toHaveText(models.map(m=>m.title.it));
  const embedded=await page.evaluate(async()=>{
    const files=globalThis.__CREATOR_MODELS__;
    const hashes={};
    for(const name of Object.keys(files).filter(name=>name.endsWith('.zip'))){
      const zip=Uint8Array.from(atob(files[name]),c=>c.charCodeAt(0));
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',zip));
      hashes[name]=Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('');
    }
    return {names:Object.keys(files).sort(),hashes};
  });
  expect(embedded.names).toEqual(models.flatMap(m=>[m.zip,...m.rooms.map(r=>r.thumb)]).sort());
  expect(embedded.hashes).toEqual(Object.fromEntries(models.map(m=>[m.zip,m.sha])));
  const size=dialog.getByRole('combobox'),search=dialog.getByRole('searchbox');
  await size.selectOption('large');
  await expect(cards).toHaveCount(models.filter(m=>m.area>500).length);
  await search.fill('etoile');
  await expect(cards).toHaveCount(0);
  await expect(dialog.getByRole('status')).toHaveText('Nessun risultato');
  await size.selectOption('small');
  await expect(cards).toHaveCount(1);
  await expect.poll(()=>cards.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await dialog.getByRole('button',{name:'Allestito · Étoile'}).click();
  await expect(dialog).toBeHidden({timeout:15000});
  await expect(page.locator('#name')).toHaveText(etoile.rooms[0].name.it);
  await expect(page.locator('#layout')).toHaveValue('studi');
  await expect(page.locator('#count')).toHaveText(String(etoile.rooms[0].works));
  await expect(page.locator('#warnings')).toBeEmpty();
  await page.locator('#edit-room').click();
  await expect(page.locator('#room-form [name=width]')).not.toBeEditable();
  await page.locator('#room-form [name=name]').fill('Atrio personale');
  await page.locator('#room-form button').click();
  await expect(page.locator('#name')).toHaveText('Atrio personale',{timeout:15000});
  const pending=page.waitForEvent('download');
  await page.locator('#save-zip').click();
  const file=await pending;
  expect(file.suggestedFilename()).toBe('etoile.zip');
  const path=info.outputPath('edited.zip');
  await file.saveAs(path);
  const saved=await inspectArchive(readFileSync(path));
  expect(saved.space.sale[0].nome).toEqual({...etoile.rooms[0].name,it:'Atrio personale'});
  expect(saved.preview.layouts.find(l=>l.id==='studi').items).toHaveLength(etoile.works);
  await page.locator('#models').click();
  await page.getByRole('button',{name:'Vuoto · Étoile'}).click();
  await expect(page.locator('#name')).toHaveText(etoile.rooms[0].name.it,{timeout:15000});
  await expect(page.locator('#count')).toHaveText('0');
  await page.locator('#zip-file').setInputFiles(path);
  await page.locator('#accept-zip').click();
  await expect(page.locator('#name')).toHaveText('Atrio personale',{timeout:15000});
  expect(network).toEqual([]);
});

test('hosted model opens the requested furnished room for a visit and switches to an editable empty copy',async({page})=>{
  const origin='https://gallery.example.test',requests=[];
  await page.route(/^https?:/,route=>{
    const req=route.request();
    if(req.url().startsWith(origin+'/creator/')&&req.isNavigationRequest())
      return route.fulfill({path:fileURLToPath(portable),contentType:'text/html; charset=utf-8'});
    requests.push(req.url());
    return route.abort();
  });
  await page.goto(origin+'/creator/?lang=en&model=cetacea&visit=1&room=3&view=first');
  await expect(page.locator('body')).toHaveAttribute('data-visit','true');
  await expect(page.locator('#name')).toHaveText(cetacea.rooms[2].name.en,{timeout:15000});
  await expect(page.locator('body')).toHaveAttribute('data-view','first');
  await expect(page.locator('#gallery-link')).toHaveAttribute('href','/en/spaces/cetacea/');
  await expect(page.locator('#rooms button')).toHaveCount(3);
  await expect(page.locator('#layout')).toHaveValue('studi');
  await expect(page.locator('#count')).toHaveText(String(cetacea.rooms[2].works));
  await expect(page.locator('#warnings')).toBeEmpty();
  for(const id of ['edit-room','new-room','save-zip','read-zip','hang-open'])await expect(page.locator('#'+id)).toBeHidden();
  await page.getByRole('link',{name:/Use this template/}).click();
  await expect(page.locator('#edit-room')).toBeVisible({timeout:15000});
  await expect(page.locator('body')).not.toHaveAttribute('data-visit','true');
  await expect(page.locator('#project-name')).toHaveText(cetacea.title.en);
  await expect(page.locator('#layout')).toHaveValue('empty');
  await expect(page.locator('#count')).toHaveText('0');
  await expect(page.locator('#hang-open')).toBeVisible();
  await expect(page.locator('#save-zip')).toBeVisible();
  expect(requests).toEqual([]);
});

test('server preview rejects a same-size ZIP with the wrong SHA before displaying a model and can retry',async({page})=>{
  const bytes=readFileSync(new URL('../public/models/'+etoile.zip,import.meta.url));
  bytes[bytes.length-1]^=1;
  await page.route('**/models/'+etoile.zip,route=>route.fulfill({body:bytes,contentType:'application/zip'}),{times:1});
  await page.goto('/?lang=en&model=etoile&layout=studi&room=2');
  await expect(page.locator('#problem')).toBeVisible();
  await expect(page.locator('#save-zip')).toBeHidden();
  await page.locator('#retry').click();
  await expect(page.locator('#name')).toHaveText(etoile.rooms[1].name.en,{timeout:15000});
  await expect(page.locator('#layout')).toHaveValue('studi');
  await expect(page.locator('#warnings')).toBeEmpty();
  await expect(page.locator('#save-zip')).toBeVisible();
});
