import {test,expect} from '@playwright/test';
import {storageKey,decodeAvatar} from '../src/avatar-data.mjs';
import {readFileSync} from 'node:fs';

test('a wardrobe can move between two offline copies and malformed imports leave the wearer unchanged',async({browser},info)=>{
  const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)));
  const url=new URL('../exports/Repertica-Gallery-Creator-'+version+'.html?lang=it&avatar=1&model=etoile',import.meta.url);
  const source=await browser.newPage({offline:true});
  const destination=await browser.newPage({offline:true});
  try{
    await source.goto(url.href);
    const panel=source.locator('#rp-wardrobe');
    await expect(panel).toBeVisible();
    await panel.locator('[data-avatar="13"]').click();
    await panel.getByRole('button',{name:'Personalizza'}).click();
    for(const [field,n] of [['skin',6],['coat',9],['accent',14],['hair',3],['face',5]]){
      await panel.locator('[data-tone="'+field+'"] [data-color="'+n+'"]').click();
    }
    await panel.locator('[data-favourite]').click();
    await panel.getByRole('button',{name:'Preferiti',exact:true}).click();
    const output=info.outputPath('wardrobe.json');
    const pending=source.waitForEvent('download');
    await panel.getByRole('button',{name:'Esporta'}).click();
    await (await pending).saveAs(output);
    const data=JSON.parse(readFileSync(output,'utf8'));
    expect(decodeAvatar(data.current)).toEqual([13,6,3,9,14,5]);
    expect(data.saved).toEqual([data.current]);
    await destination.goto(url.href);
    const target=destination.locator('#rp-wardrobe');
    await target.getByRole('button',{name:'Preferiti',exact:true}).click();
    const input=target.locator('input[type=file]');
    await input.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"current":"INVALID","saved":[]}')});
    await expect(target.getByRole('status')).toContainText('non valido');
    expect(await current(destination)).toBeUndefined();
    await input.setInputFiles(output);
    await target.getByRole('button',{name:'Aggiungi e mostra'}).click();
    await expect(target.locator('[data-saved]')).toHaveAttribute('aria-pressed','true');
    await target.locator('[data-apply]').click();
    expect(await current(destination)).toBe(data.current);
    await expect(destination.locator('#stage')).toHaveAttribute('data-visitor-visual','avatar');
  }finally{await source.close();await destination.close();}
});

const position=page=>page.locator('#stage').evaluate(s=>[s.dataset.visitorX,s.dataset.visitorZ]);
const current=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.current,storageKey);
const open=async page=>{
  await page.locator('button.rp-avatar-button').click();
  const wardrobe=page.locator('#rp-wardrobe');
  await expect(wardrobe).toBeVisible();
  return wardrobe;
};
const choose=async (dialog,id)=>{
  const button=dialog.locator('button[data-avatar="'+id+'"]');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed','true');
  await dialog.locator('button[data-apply]').click();
  await expect(dialog).toBeHidden();
};

test('changing avatars preserves position, follows the visitor to other rooms and survives reload',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?gallery=heart-demo&lang=it');
  const stage=page.locator('#stage');
  await expect(stage).toHaveAttribute('data-visitor-visual','procedural');
  await page.keyboard.down('w');
  try{await expect.poll(async()=>Number((await position(page))[1])).toBeLessThan(3.55);}
  finally{await page.keyboard.up('w');}
  const before=await position(page);
  const dialog=await open(page);
  await expect(dialog.locator('button[data-avatar]')).toHaveCount(30);
  await choose(dialog,1);
  await expect(stage).toHaveAttribute('data-visitor-visual','avatar');
  expect(decodeAvatar(await current(page))[0]).toBe(1);
  expect(await position(page)).toEqual(before);
  await choose(await open(page),30);
  const code=await current(page);
  expect(decodeAvatar(code)[0]).toBe(30);
  expect(await position(page)).toEqual(before);
  await page.locator('#rooms button').last().click();
  await expect(page.locator('#name')).toHaveText('Silenzio');
  await expect(stage).toHaveAttribute('data-visitor-visual','avatar');
  await page.reload();
  await expect(stage).toHaveAttribute('data-visitor-visual','avatar');
  expect(await current(page)).toBe(code);
  await open(page);
  await expect(dialog.locator('button[data-avatar="30"]')).toHaveAttribute('aria-pressed','true');
  await dialog.locator('button[data-default]').click();
  await expect(dialog).toBeHidden();
  await expect(stage).toHaveAttribute('data-visitor-visual','procedural');
  await page.reload();
  await expect(stage).toHaveAttribute('data-visitor-visual','procedural');
  expect(errors).toEqual([]);
});

test('outfit colours and favourites survive reload while a cancelled preview leaves the active avatar alone',async({page})=>{
  await page.goto('/?gallery=heart-demo&lang=en');
  await expect(page.locator('#name')).toHaveText('Matter');
  const dialog=await open(page);
  await dialog.locator('button[data-avatar="30"]').click();
  await dialog.getByRole('button',{name:'Customise',exact:true}).click();
  const orange=dialog.locator('[data-tone="coat"] [data-color="3"]');
  await orange.click();
  await expect(orange).toHaveAttribute('aria-pressed','true');
  await dialog.getByRole('button',{name:'Original colours and face'}).click();
  await expect(orange).toHaveAttribute('aria-pressed','false');
  await orange.click();
  await dialog.locator('button[data-favourite]').click();
  await dialog.locator('button[data-apply]').click();
  await expect(dialog).toBeHidden();
  const code=await current(page);
  const fields=decodeAvatar(code);
  expect([fields[0],fields[3]]).toEqual([30,3]);
  await page.reload();
  await expect(page.locator('#stage')).toHaveAttribute('data-visitor-visual','avatar');
  await open(page);
  await dialog.getByRole('button',{name:'Favourites',exact:true}).click();
  await expect(dialog.locator('button[data-saved="'+code+'"]')).toHaveAttribute('aria-pressed','true');
  await dialog.getByRole('button',{name:'Characters',exact:true}).click();
  await dialog.locator('button[data-avatar="1"]').click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await current(page)).toBe(code);
});

test('changing a seated visitor preserves the bench and first-person camera controls',async({page})=>{
  await page.goto('/?gallery=experience-demo&room=3&lang=en');
  await expect(page.locator('#name')).toHaveText('Reading room');
  await page.locator('#interactions summary').click();
  await page.getByRole('button',{name:'Reading bench',exact:true}).click();
  const stand=page.locator('#stand');
  await expect(stand).toBeVisible({timeout:15000});
  const seated=await position(page);
  await choose(await open(page),1);
  await expect(stand).toBeVisible();
  expect(await position(page)).toEqual(seated);
  await stand.click();
  await expect(stand).toBeHidden();
  await page.locator('[data-mode=first]').click();
  await choose(await open(page),30);
  await expect(page.locator('body')).toHaveAttribute('data-view','first');
  await expect(page.locator('#stage')).toHaveAttribute('data-visitor-visual','avatar');
  await page.locator('[data-key=ArrowUp]').click();
  await expect.poll(()=>position(page)).not.toEqual(seated);
});

test.describe('avatar controls on phones',()=>{
  test.use({hasTouch:true,isMobile:true,viewport:{width:320,height:568}});
  test('the public model visitor can open the wardrobe beside the language link by touch',async({page})=>{
    await page.goto('/?lang=it&model=etoile&visit=1&room=2&view=first');
    await expect(page.locator('#name')).toHaveText('Galleria dei ventagli',{timeout:15000});
    await expect(page.locator('body')).toHaveAttribute('data-visit','true');
    await expect(page.locator('#edit-room')).toBeHidden();
    const button=page.locator('header .rp-avatar-button');
    await expect(button).toHaveAccessibleName(/\S/);
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390]]){
      await page.setViewportSize({width,height});
      await expect(button).toBeInViewport({ratio:1});
      const avatar=await button.boundingBox(),language=await page.locator('#language').boundingBox();
      expect(avatar.width).toBeGreaterThanOrEqual(36);
      expect(avatar.x).toBeGreaterThanOrEqual(language.x+language.width-1);
      expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
    }
    await page.setViewportSize({width:320,height:568});
    await button.tap();
    const dialog=page.locator('#rp-wardrobe');
    await expect(dialog).toBeVisible();
    await dialog.locator('button[data-avatar="30"]').tap();
    await dialog.locator('button[data-apply]').tap();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#stage')).toHaveAttribute('data-visitor-visual','avatar');
    await page.locator('[data-mode=third]').tap();
    await expect(page.locator('body')).toHaveAttribute('data-view','third');
    await expect(page.locator('#name')).toHaveText('Galleria dei ventagli');
  });
});
