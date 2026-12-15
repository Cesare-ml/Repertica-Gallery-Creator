import {test,expect} from '@playwright/test';

test('local project list, alternate layout and camera survive language changes and reloads',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?gallery=heart-demo&lang=it');
  await expect(page.locator('#name')).toHaveText('Materia');
  await page.locator('#browse').click();
  await page.locator('#project-list a[href*="experience-demo"]').click();
  await expect(page.locator('#status')).toContainText('Sala 1 / 3');
  await page.locator('#layout').selectOption('sculpture-study');
  await page.locator('[data-mode=overview]').click();
  await page.locator('#rooms button').nth(1).click();
  await page.locator('#language').click();
  await expect(page.locator('#status')).toContainText('Room 2 / 3');
  await expect(page.locator('#layout')).toHaveValue('sculpture-study');
  await expect(page.locator('[data-mode=overview]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#empty')).toBeVisible();
  expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
  const scene=await page.locator('canvas').boundingBox();
  const panel=await page.locator('#panel').boundingBox();
  expect(scene.y+scene.height).toBeLessThanOrEqual(panel.y);
});

test('missing gallery has a working project picker and slug validation',async({page})=>{
  await page.goto('/?gallery=not-a-local-project');
  await expect(page.locator('#problem')).toBeVisible();
  await page.locator('#recover').click();
  await page.locator('#slug').fill('bad--slug');
  expect(await page.locator('#slug').evaluate(input=>input.checkValidity())).toBe(false);
  await page.locator('#slug').fill('heart-demo');
  await page.locator('#open button').click();
  await expect(page.locator('#status')).toContainText('Room 1 / 2');
});

test('keyboard crossing works with paired doors in v2',async({page})=>{
  await page.goto('/?gallery=experience-demo&layout=empty');
  await expect(page.locator('#status')).toContainText('Room 1 / 3');
  await page.keyboard.down('w');
  try{await expect(page.locator('#status')).toContainText('Room 2 / 3',{timeout:25000});}
  finally{await page.keyboard.up('w');}
});
