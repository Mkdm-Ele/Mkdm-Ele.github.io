import { test, expect } from '@playwright/test';

test('profile stays fixed through project expansion and footer scrolling',async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.locator('#lingbot .expand-project').click();
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,height] of [[1440,900],[1280,720],[980,540]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    const profile=page.locator('.intro');
    const start=await profile.boundingBox();
    expect(start.y+start.height).toBeLessThanOrEqual(height);
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    await expect(page.locator('.site-footer')).toBeInViewport();
    expect(await profile.boundingBox()).toEqual(start);
    expect((await page.locator('.site-footer').boundingBox()).x).toBeGreaterThan(start.x+start.width);
  }
});

test('research scan restarts on downward, upward and repeated visits',async ({page})=>{
  await page.goto('/');
  await page.locator('.expand-project').first().click();
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  const figure = page.locator('.figure-main');
  const move = offset => figure.evaluate((el,offset)=>{
    window.scrollBy({top:el.getBoundingClientRect().top-offset,behavior:'instant'});
  },offset);
  for (const fromAbove of [false,true,false]) {
    await expect(figure).not.toHaveClass(/arrived/);
    await move(fromAbove ? -200 : 320);
    await expect(figure).toHaveClass(/arrived/);
    expect(await figure.evaluate(el=>el.classList.contains('from-above'))).toBe(fromAbove);
    await expect.poll(()=>figure.evaluate(el=>el.getAnimations({subtree:true})
      .some(a=>a.animationName==='sweep' && a.playState==='running'))).toBe(true);
    await move(fromAbove ? 900 : -700);
  }
});

test('desktop sidebar and mobile header follow section navigation',async ({page})=>{
  await page.goto('/');
  const sidebar=page.locator('.side-nav');
  await expect(sidebar).toBeVisible();
  await sidebar.locator('a[href="#research"]').click();
  await expect(sidebar.locator('[aria-current]')).toHaveText('Research');
  await expect(page.locator('.project-cover').first()).toBeInViewport();
  await page.setViewportSize({width:390,height:800});
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(sidebar).toBeHidden();
  const nav=page.locator('.site-header nav');
  for(const id of ['blog','playground']){
    await nav.locator('a[href="#'+id+'"]').click();
    await expect(nav.locator('[aria-current]')).toHaveAttribute('href','#'+id);
  }
  await expect(page.locator('.traveler')).toBeHidden();
});
