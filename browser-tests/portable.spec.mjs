import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {inspectPackage} from '../scripts/package-review.mjs';
const {version} = JSON.parse(readFileSync(new URL('../package.json',import.meta.url)));
const portable = new URL('../exports/Repertica-Gallery-Creator-'+version+'.html?lang=it',import.meta.url);

test('offline document creates a trial painting, saves it and reopens it without a server',async ({page,context}, info)=>{
  const network=[],errors=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  page.on('pageerror',err=>errors.push(err.message));
  await context.setOffline(true);
  await page.goto(portable.href);
  await expect(page.locator('#name')).toHaveText('Materia');
  await page.locator('#browse').click();
  await expect(page.locator('#project-list a')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.locator('#new-room').click();
  await page.locator('[name=name]').fill('Sala blu');
  const data = await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=100;canvas.height=120;
    const g=canvas.getContext('2d');g.fillStyle='blue';g.fillRect(0,0,100,120);
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('#pictures').setInputFiles({name:'Blu.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await page.locator('[name=credit]').fill('Fixture');
  await page.locator('[name=license]').fill('Test only');
  await page.locator('#room-form button').click();
  await expect(page.locator('#name')).toHaveText('Sala blu');
  await expect(page.locator('#warnings')).toBeEmpty();
  await expect(page.locator('#count')).toHaveText('1');
  await page.locator('#edit-room').click();
  await page.locator('[name=width]').fill('11');
  await page.locator('#room-form button').click();
  await expect(page.locator('#status')).toContainText('11 × 8');
  const download=page.waitForEvent('download');
  await page.locator('#save-zip').click();
  const zip=info.outputPath('room.zip');
  await (await download).saveAs(zip);
  const pkg=inspectPackage(readFileSync(zip));
  expect(pkg.space.sale[0].larghezzaM).toBe(11);
  expect(pkg.preview.layouts[0].items[0]).toMatchObject({heightM:1.2,sample:true});
  await page.reload();
  await expect(page.locator('#name')).toHaveText('Materia');
  await page.locator('#zip-file').setInputFiles(zip);
  await page.locator('#accept-zip').click();
  await expect(page.locator('#name')).toHaveText('Sala blu');
  await page.locator('#layout').selectOption('empty');
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#zip-file').setInputFiles({name:'invalid.zip',mimeType:'application/zip',buffer:Buffer.from('bad')});
  await expect(page.locator('#package-error')).not.toBeEmpty();
  await expect(page.locator('#accept-zip')).toBeHidden();
  await expect(page.locator('#name')).toHaveText('Sala blu');
  expect(errors).toEqual([]);
  expect(network).toEqual([]);
});

test.describe('offline touch controls',()=>{
  test.use({hasTouch:true,viewport:{width:320,height:568}});
  test('a tap and keyboard activation move the visitor, and rotation keeps the artwork in view',async({page})=>{
    await page.goto(portable.href);
    await page.locator('[data-mode=first]').tap();
    const forward=page.locator('[data-key=ArrowUp]');
    const z=async()=>Number(await page.locator('#stage').getAttribute('data-visitor-z'));
    await expect.poll(z).toBeGreaterThan(3);
    const start=await z();
    await forward.tap();
    await expect.poll(z).toBeLessThan(start-.22);
    await forward.press('Enter');
    await expect.poll(z).toBeLessThan(start-.50);
    await page.locator('#artworks summary').tap();
    await page.locator('#art-list button').first().tap();
    await page.locator('[data-mode=first]').tap();
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390]]){
      await page.setViewportSize({width,height});
      await expect.poll(()=>page.locator('canvas').evaluate(canvas=>canvas.clientHeight)).toBeGreaterThan(100);
      await expect(forward).toBeInViewport();
      await expect(page.locator('#observe')).toBeInViewport();
      expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
    }
    await page.locator('#observe').tap();
    await expect(page.locator('#art-dialog-image')).toBeVisible();
  });
});
