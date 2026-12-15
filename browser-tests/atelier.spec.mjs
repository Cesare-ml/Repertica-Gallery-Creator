import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {inspectPackage} from '../scripts/package-review.mjs';
import {roomsFromColor,readTemplate} from '../src/palette-template.mjs';

const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)));
const portable=new URL('../exports/Repertica-Gallery-Creator-'+version+'.html',import.meta.url);
const body=readFileSync(portable);
const fragment='#atelier=3A6255.77.3.pietra.neutra';
const origin='https://gallery.example.test';

test('a fragment creates a fully editable offline ZIP without any network requests',async({page,context},info)=>{
  const requests=[],prompts=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url());});
  page.on('dialog',dialog=>{prompts.push(dialog.type());return dialog.accept();});
  await context.setOffline(true);
  await page.goto(portable.href+'?lang=it'+fragment);
  await expect(page.locator('#rooms button')).toHaveCount(3);
  await expect(page.locator('#project-name')).toHaveText('Atelier #3a6255');
  await expect(page.locator('#browse')).toBeVisible();
  await expect(page.locator('#layout')).toHaveValue('salon');
  await expect(page.locator('#gallery-link')).toHaveCount(0);
  await page.locator('#rooms button').last().click();
  await page.locator('#hang-open').click();
  await expect(page.locator('#hang-location')).toContainText('Luce');
  await page.locator('#hang-cancel').click();
  await page.locator('#edit-room').click();
  await page.locator('#room-form [name=name]').fill('Prova');
  await page.locator('#room-form button').click();
  await expect(page.locator('#name')).toHaveText('Prova');
  const pending=page.waitForEvent('download');
  await page.locator('#save-zip').click();
  const file=await pending;
  expect(file.suggestedFilename()).toBe('atelier-3a6255-3.zip');
  const path=info.outputPath('atelier.zip');
  await file.saveAs(path);
  const pkg=inspectPackage(readFileSync(path));
  const expected=roomsFromColor(readTemplate(fragment));
  expected.space.sale[2].nome.it='Prova';
  expect(pkg.space).toEqual(expected.space);
  expect(pkg.preview).toEqual(expected.preview);
  expect(requests).toEqual([]);
  expect(prompts).toEqual([]);
});

test('hosted Creator opens the template directly, never a demo or external URL',async({page})=>{
  const requests=[],prompts=[];
  page.on('dialog',dialog=>{prompts.push(dialog.type());return dialog.accept();});
  await page.route(/^https?:/,route=>{
    const req=route.request();
    requests.push(req.url());
    if(req.url().startsWith(origin+'/creator/')&&req.isNavigationRequest())
      return route.fulfill({status:200,body,contentType:'text/html; charset=utf-8'});
    return route.abort();
  });
  const targets=[
    ['/creator/?lang=it','143a30',2,'/'],
    ['/creator/index.html?lang=en&gallery=heart-demo','143a30',2,'/en/'],
    ['/creator/?lang=it#atelier=https://other.example/file.zip','143a30',2,'/'],
    ['/creator/index.html?lang=en'+fragment,'3a6255',3,'/en/']
  ];
  for(const [path,color,count,back] of targets){
    await page.goto(origin+path);
    await expect(page.locator('#save-zip')).toBeVisible();
    await expect(page.locator('#gallery-link')).toHaveAttribute('href',back);
    await expect(page.locator('#project-name')).toHaveText('Atelier #'+color);
    await expect(page.locator('#rooms button')).toHaveCount(count);
    await expect(page.locator('#count')).toHaveText('0');
    await expect(page.locator('#browse')).toBeHidden();
    await expect(page.locator('#hang-open')).toBeVisible();
    await expect(page.locator('#language')).toBeVisible();
    expect(page.url()).toEqual(origin+path);
    await page.locator('#rooms button').last().click();
  }
  expect(requests).toEqual(targets.map(([path])=>origin+path.split('#')[0]));
  expect(prompts).toEqual([]);
});
