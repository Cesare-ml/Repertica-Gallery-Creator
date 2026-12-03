import {test,expect} from '@playwright/test';
test('HEART demo renders and navigates; screenshot is downloadable',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?gallery=heart-demo');
  await expect(page.locator('#status')).toContainText('Room 1 / 2',{timeout:30000});
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-view','third');
  await page.getByRole('button',{name:'First person'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-view','first');
  await page.getByRole('button',{name:'Overview'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-view','overview');
  await page.getByRole('button',{name:'Third person'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-view','third');
  await page.getByRole('button',{name:'Silence'}).click();
  await expect(page.locator('#status')).toContainText('Room 2 / 2');
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'Screenshot'}).click();
  expect((await download).suggestedFilename()).toBe('heart-demo-room-2.png');
  await page.screenshot({path:'test-results/heart-demo.png'});
  expect(errors).toEqual([]);
});

test('walk through the opening from one room to the next',async({page})=>{
  await page.goto('/?gallery=heart-demo');
  await expect(page.locator('#status')).toContainText('Room 1 / 2',{timeout:30000});
  await page.keyboard.down('w');
  try{await expect(page.locator('#status')).toContainText('Room 2 / 2',{timeout:25000});}
  finally{await page.keyboard.up('w');}
});
