import { test, expect } from '@playwright/test';

test('LingBot switches manually and replays every selected animation',async ({page})=>{
  await page.goto('/');
  const card = page.locator('#lingbot');
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('.method-progress')).toHaveCount(0);
  await card.locator('.expand-project').click();
  await expect(card.locator('.method').getByRole('button')).toHaveCount(3);
  for (const [name,shape] of [['Data mix','.segment'],['Fine-tuning','.plate'],['Action chunks','.action']]) {
    const button = card.getByRole('button',{name});
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
    const graphic = card.locator(shape).first();
    await expect(graphic).toBeVisible();
    await graphic.evaluate(el=>el.getAnimations()[0].finish());
    await button.click();
    await expect.poll(()=>graphic.evaluate(el=>el.getAnimations()[0]?.playState)).toBe('running');
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await card.getByRole('button',{name:'Data mix'}).click();
  await expect(card.getByText('Balancing three tasks')).toBeVisible();
  await page.setViewportSize({width:320,height:800});
  await expect.poll(()=>card.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
