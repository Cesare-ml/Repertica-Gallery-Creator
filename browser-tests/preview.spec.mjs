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

test('third-person floor click moves the avatar and the opening changes rooms',async({page})=>{
  const {PerspectiveCamera,Vector3}=await import('three');
  const {roomCamera}=await import('../src/navigation.mjs');
  await page.goto('/?gallery=heart-demo');
  await expect(page.locator('#status')).toContainText('Room 1 / 2',{timeout:30000});
  await expect(page.locator('body')).toHaveAttribute('data-view','third');
  const stage=page.locator('#stage'),rect=await page.locator('canvas').boundingBox();
  const view=roomCamera(12,9,4.5,rect.width/rect.height);
  const camera=new PerspectiveCamera(view.fov,rect.width/rect.height,.05,200);
  camera.position.set(...view.position);camera.lookAt(...view.target);camera.updateMatrixWorld(true);
  const click=async(x,y,z)=>{
    const q=new Vector3(x,y,z).project(camera);
    await page.mouse.click(rect.x+(q.x+1)*rect.width/2,rect.y+(1-q.y)*rect.height/2);
  };
  await click(-1,0,0);
  await expect(stage).toHaveAttribute('data-route','moving');
  await expect.poll(async()=>Math.abs(Number(await stage.getAttribute('data-visitor-x'))+1),{timeout:15000}).toBeLessThan(.08);
  await expect.poll(async()=>Math.abs(Number(await stage.getAttribute('data-visitor-z'))),{timeout:15000}).toBeLessThan(.08);
  await expect(stage).toHaveAttribute('data-route','idle');
  await click(-3,1.55,-4.45);
  await expect(page.locator('#selection')).toHaveText('Study I (sample)');
  await page.getByRole('button',{name:'Observe artwork'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#art-dialog-meta')).toContainText('140 × 110 cm');
  await expect(page.locator('#art-dialog-image')).toBeVisible();
  await expect.poll(()=>page.locator('#art-dialog-image').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button',{name:'Close artwork'}).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect.poll(async()=>Math.abs(Number(await stage.getAttribute('data-visitor-x'))+3),{timeout:15000}).toBeLessThan(.08);
  await click(0,1.15,-4.5);
  await expect(page.locator('#status')).toContainText('Room 2 / 2',{timeout:15000});
  await expect(page.locator('body')).toHaveAttribute('data-view','third');
});

test('room artwork list supports keyboard selection and inspection',async({page})=>{
  await page.goto('/?gallery=heart-demo');
  await expect(page.locator('#status')).toContainText('Room 1 / 2',{timeout:30000});
  await page.locator('#artworks summary').click();
  await page.getByRole('button',{name:'Study II (sample)',exact:true}).click();
  await expect(page.locator('#selection')).toHaveText('Study II (sample)');
  await page.getByRole('button',{name:'Observe artwork'}).click();
  await expect(page.locator('#art-dialog-meta')).toContainText('110 × 150 cm');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('button',{name:'Silence'}).click();
  await expect(page.locator('#status')).toContainText('Room 2 / 2');
  await expect(page.getByRole('button',{name:'Observe artwork'})).toBeHidden();
});
