import {test, expect} from '@playwright/test';

test('G1 switches gaits, reaches the recorded goal and restores Go2',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?robot=g1&motion=walk');
 const pose=name=>page.locator('[data-pose="'+name+'"]');
 const seek=t=>page.locator('#run-progress').evaluate((el,time)=>{
  el.value=time;
  el.dispatchEvent(new Event('input',{bubbles:true}));
 },t);
 await expect(pose('walk')).toHaveAttribute('aria-pressed','true');
 for(const name of ['walk','run']){
  if(name==='run')await pose(name).click();
  await expect.poll(()=>page.locator('#run-progress').inputValue().then(Number)).toBeGreaterThan(0);
  await page.locator('#pause-run').click();
  await seek(1.4);
  const canvas=page.locator('#robot-viewport canvas');
  const first=await canvas.screenshot();
  await seek(1.6);
  expect(first.equals(await canvas.screenshot())).toBe(false);
 }
 await pose('vop').click();
 await expect(page.locator('#vop-readout')).toBeVisible();
 await expect(page.locator('#vop-perception')).toBeHidden();
 await page.locator('#pause-run').click();
 await seek(4);
 await expect(page.locator('#vop-dynamic-count')).toHaveText('8');
 await expect(page.locator('#vop-static-count')).toHaveText('6');
 for(const view of ['side','rear','top','overview'])await page.locator('[data-vop-view="'+view+'"]').click();
 await page.setViewportSize({width:360,height:780});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await seek(8.2);
 await page.locator('#pause-run').click();
 await expect(page.locator('#model-status')).toContainText('GOAL REACHED');
 await expect(page.locator('#vop-distance')).toHaveText('0.72 m');
 await expect(page.locator('#vop-travelled')).toHaveText('11.28 m');
 await page.locator('[data-model=go2]').click();
 await expect(pose('crouch')).toBeVisible();
 await pose('vop').click();
 await expect(page.locator('#vop-perception')).toBeVisible();
 await page.locator('[data-model=g1]').click();
 await pose('vop').click();
 await expect(page.locator('#run-progress')).toHaveAttribute('max','8.56');
 expect(errors).toEqual([]);
});

test('Go2 loads only the compact mesh until zoom, and reuses it across model changes',async({page})=>{
 const requests=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(path.startsWith('/models/'))requests.push(path);
 });
 await page.goto('/?robot=go2');
 await expect(page.locator('#model-status')).toContainText('READY');
 expect(requests.filter(path=>!path.endsWith('.webp'))).toEqual(['/models/go2/preview.bin.gz']);
 const detail=page.waitForResponse(response=>response.url().includes('/go2/detail.bin.gz'));
 await page.locator('#zoom-in').click();
 expect((await detail).ok()).toBe(true);
 await page.locator('[data-model=g1]').click();
 await expect(page.locator('[data-pose=walk]')).toBeEnabled();
 await page.locator('[data-model=go2]').click();
 await expect(page.locator('[data-pose=crouch]')).toBeEnabled();
 expect(requests.filter(path=>path.endsWith('.bin.gz'))).toEqual([
  '/models/go2/preview.bin.gz','/models/go2/detail.bin.gz','/models/g1/mesh.bin.gz'
 ]);
});

test('homepage plays G1 Run from zero at normal speed and preserves explicit Go2 links',async({page})=>{
 const assets=[];
 page.on('request',request=>{if(request.url().includes('/models/'))assets.push(request.url())});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/');
 await expect(page.locator('#model-status')).toContainText('RUNNING');
 await expect(page.locator('[data-model=g1]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('[data-pose=run]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#run-speed')).toHaveValue('1');
 await expect.poll(()=>page.locator('#run-progress').inputValue().then(Number)).toBeGreaterThan(0);
 expect(assets.some(url=>url.includes('/go2/'))).toBe(false);
 expect(assets.some(url=>url.includes('/g1/run.webp'))).toBe(true);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.reload();
 await expect(page.locator('#model-status')).toContainText('RUN PAUSED');
 await expect(page.locator('#run-progress')).toHaveValue('0');
 await page.locator('[data-model=go2]').click();
 await expect(page.locator('.console-heading')).toContainText('Meet Go2');
});
