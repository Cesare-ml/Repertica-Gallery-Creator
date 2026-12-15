import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)));
const portable=new URL('../exports/Repertica-Gallery-Creator-'+version+'.html?view=first&lang=it',import.meta.url);
const position=page=>page.locator('#stage').evaluate(s=>({x:Number(s.dataset.visitorX),z:Number(s.dataset.visitorZ)}));
async function expectStopped(page){
  const before=await position(page);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
  expect(await position(page)).toEqual(before);
}

test.describe('first-person touch navigation',()=>{
  test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  test('expanded first-person view fills a phone in both orientations and restores the controls',async({page})=>{
    await page.goto(portable.href);
    const expand=page.locator('#expand-view');
    await expand.tap();
    await expect(page.locator('#panel')).toBeHidden();
    for(const [width,height] of [[390,844],[568,320]]){
      await page.setViewportSize({width,height});
      await expect.poll(async()=>Math.round((await page.locator('#stage').boundingBox()).height)).toBe(height);
      await expect(page.locator('#thumbstick')).toBeInViewport();
      await expect(expand).toBeInViewport();
      await expect(page.locator('#name')).toBeInViewport();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#panel')).toBeVisible();
    await expand.tap();
    await expand.tap();
    await expect(page.locator('#panel')).toBeVisible();
    await page.locator('[data-mode=third]').tap();
    await expect(expand).toBeHidden();
  });
  test('two thumbs walk and turn independently, cancellation and rotation stop the visitor',async({page,context})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(portable.href);
    const stick=page.locator('#thumbstick');
    await expect(stick).toBeVisible();
    await expect.poll(async()=>(await position(page)).z).toBe(3.85);
    const cdp=await context.newCDPSession(page);
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const {x,y,width}=await stick.boundingBox();
    const centre={id:1,x:x+width/2,y:y+width/2};
    const walk={...centre,y:centre.y-42};
    const turn={id:2,x:215,y:centre.y-65};
    await touch('touchStart',centre);
    await expect(stick).toHaveAttribute('data-held','');
    await expectStopped(page);
    await touch('touchMove',walk);
    await expect.poll(async()=>(await position(page)).z).toBeLessThan(3.65);
    await touch('touchStart',walk,turn);
    await touch('touchMove',walk,{...turn,x:turn.x+120});
    await expect(page.locator('#look-hint')).toBeHidden();
    await expect.poll(async()=>(await position(page)).x).toBeGreaterThan(.15);
    await touch('touchEnd');
    await expect(stick).not.toHaveAttribute('data-held','');
    await expectStopped(page);
    await expect(page.locator('#stage')).toHaveAttribute('data-route','idle');

    for(const action of ['cancel','blur','resize']){
      await touch('touchStart',walk);
      await expect(stick).toHaveAttribute('data-held','');
      if(action==='cancel')await touch('touchCancel');
      if(action==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      if(action==='resize')await page.setViewportSize({width:568,height:320});
      await expect(stick).not.toHaveAttribute('data-held','');
      await expectStopped(page);
      if(action!=='cancel')await touch('touchEnd');
    }
    await expect(stick).toBeInViewport();
    await page.locator('[data-mode=third]').tap();
    await expect(stick).toBeHidden();
    await expect(page.locator('#touch .turn').first()).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('tap a work to inspect it without leaving first person, or tap a door to walk through',async({page})=>{
    await page.goto(portable.href);
    const canvas=page.locator('canvas');
    await expect(page.locator('#name')).toHaveText('Materia');
    const {width,height}=await canvas.boundingBox();
    const focal=height/2/Math.tan(65*Math.PI/360);
    await canvas.tap({position:{x:width/2-3*focal/8.3,y:height/2+.1*focal/8.3}});
    await expect(page.locator('#art-dialog-image')).toBeVisible();
    await page.locator('#art-dialog button').tap();
    await expect(page.locator('body')).toHaveAttribute('data-view','first');
    await expectStopped(page);
    const rect=await canvas.boundingBox();
    await canvas.tap({position:{x:rect.width/2,y:rect.height/2}});
    await expect(page.locator('#stage')).toHaveAttribute('data-route','moving');
    await expect(page.locator('#name')).toHaveText('Silenzio',{timeout:25000});
    await expect(page.locator('body')).toHaveAttribute('data-view','first');
    await expect(page.locator('#thumbstick')).toBeVisible();
  });

  test('a packaged template accepts view=first and supports turning without dragging',async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.goto(portable.href+'#atelier=143a30.68.2.legno-chiaro.calda');
    await expect(page.locator('#project-id')).toContainText('atelier-143a30-2');
    await expect(page.locator('#thumbstick')).toBeVisible();
    const left=page.getByRole('button',{name:'Ruota a sinistra'});
    await expect(left).toBeInViewport();
    await left.tap();
    await page.locator('[data-key=ArrowUp]').tap();
    // Let the full .12s button step complete before reversing the heading.
    await expect.poll(async()=>(await position(page)).x).toBeLessThan(-.152);
    for(let i=0;i<8;i++)await page.keyboard.press('Shift+ArrowRight');
    const start=await position(page);
    await page.locator('[data-key=ArrowUp]').press('Enter');
    await expect.poll(async()=>(await position(page)).x).toBeGreaterThan(start.x+.10);
  });
});

test('desktop click-to-walk works in first person, dragging and returning to the origin never walks',async({page})=>{
  await page.goto('/?gallery=heart-demo&view=first');
  await expect(page.locator('#name')).toHaveText('Matter');
  await expect(page.locator('#thumbstick')).toBeHidden();
  const rect=await page.locator('canvas').boundingBox();
  const x=rect.x+rect.width/2,y=rect.y+.84*rect.height;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+72,y);
  await page.mouse.move(x,y);
  await page.mouse.up();
  await expect(page.locator('#stage')).toHaveAttribute('data-route','idle');
  await page.mouse.click(x,y);
  await expect(page.locator('#stage')).toHaveAttribute('data-route','moving');
  await expect.poll(async()=>(await position(page)).z).toBeLessThan(3.60);
});
