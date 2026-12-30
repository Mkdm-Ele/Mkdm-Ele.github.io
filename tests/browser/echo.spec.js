import {test,expect} from '@playwright/test';

test('motion echo works on paused recordings, seeks and clears on Stand',async({page})=>{
 test.setTimeout(60000);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/?robot=go2');
 const echo=page.locator('#motion-echo');
 const pose=name=>page.locator('[data-pose='+name+']');
 // Transparent edges can round to adjacent RGB values on successive frames.
 const same=(a,b)=>page.evaluate(async images=>{
  const pixels=await Promise.all(images.map(async url=>{
   const bitmap=await createImageBitmap(await (await fetch(url)).blob());
   const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d');
   ctx.drawImage(bitmap,0,0);
   return ctx.getImageData(0,0,bitmap.width,bitmap.height).data;
  }));
  return pixels[0].every((value,i)=>Math.abs(value-pixels[1][i])<=2);
 },[a,b].map(image=>'data:image/png;base64,'+image.toString('base64')));
 const snap=async()=>{
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  return page.locator('#robot-viewport canvas').screenshot({animations:'disabled'});
 };
 await expect(echo).toBeHidden();
 for(const [robot,motion] of [['go2','run'],['g1','walk'],['g1','vop']]){
  if(robot==='g1'&&motion==='walk')await page.locator('[data-model=g1]').click();
  await pose(motion).click();
  await page.locator('#pause-run').click();
  const seek=async value=>{
   await page.locator('#run-progress').evaluate((el,v)=>{
    el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));
   },value);
  };
  await seek('1.2');
  await expect(echo).toHaveAttribute('aria-pressed','false');
  const clean=await snap();
  await echo.click();
  const withEcho=await snap();
  expect(await same(clean,withEcho)).toBe(false);
  expect(await same(withEcho,await snap())).toBe(true);
  await seek('1.7');
  expect(await same(withEcho,await snap())).toBe(false);
  await seek('1.2');
  await echo.click();
  expect(await same(clean,await snap())).toBe(true);
  await pose('stand').click();
  await expect(echo).toBeHidden();
 }
 expect(errors).toEqual([]);
});

test('direct Go2 and G1 run links show Echo by default on mobile',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setViewportSize({width:320,height:780});
 for(const robot of ['go2','g1']){
  await page.goto('/?robot='+robot+'&motion=run');
  await expect(page.locator('#motion-echo span')).toBeVisible();
  await expect(page.locator('#motion-echo')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#model-status')).toContainText('RUNNING');
  await page.locator('[data-pose=vop]').click();
  await expect(page.locator('#vop-readout')).toBeVisible();
  expect(await page.locator('#run-progress').evaluate(input=>input.clientWidth)).toBeGreaterThan(55);
 }
});
