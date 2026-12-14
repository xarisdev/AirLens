import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const extension = resolve('extension');
const browser = await chromium.launchPersistentContext('', {
  ...(process.env.EDGE_PATH ? { executablePath: process.env.EDGE_PATH } : { channel: 'msedge' }),
  headless: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  geolocation: { latitude: 55.75, longitude: 37.62 },
  viewport: { width: 390, height: 600 },
});

try {
  const worker = browser.serviceWorkers()[0] ?? (await browser.waitForEvent('serviceworker'));
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(worker.url().replace('worker.js', 'popup.html'));
  await page.click('button[lang="ru"]');
  await page.fill('#query', 'Лондон');
  await page.locator('.result').filter({ hasText: 'Лондон' }).first().click();
  await page.waitForSelector('.score b');
  assert.match(
    await page.getAttribute('#details', 'href'),
    /\/ru\/air-quality\/uk\/england\/london$/,
  );
  await page.click('#city');
  await page.click('#auto');
  await page.waitForFunction(() => document.querySelector('#city b').textContent === 'Москва');
  await page.waitForSelector('article:not([hidden])');
  await page.click('button[lang="en"]');
  await page.waitForFunction(() => document.querySelector('#city b').textContent === 'Moscow');
  await page.reload();
  await page.waitForSelector('article:not([hidden])');
  const state = await worker.evaluate(() => chrome.storage.local.get());
  assert.equal(state.lang, 'en');
  assert.equal(state.city.name, 'Москва');
  assert.equal(state.city.coordinates, undefined);
  assert.equal(await page.textContent('.score b'), String(state.report.aqi));
  assert.ok(state.report.pollutants.length > 0);
  assert.ok(await worker.evaluate(() => chrome.alarms.get('check-air')));
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.body.offsetHeight <= 600));
  console.log('Live search, location, languages, layout, persistence and alarm passed.');

  await browser.setOffline(true);
  await worker.evaluate(async () => {
    const { report } = await chrome.storage.local.get();
    await chrome.storage.local.set({ report: { ...report, time: Date.now() - 3600001 }, next: 0 });
    await chrome.alarms.create('check-air', { when: Date.now() + 300 });
  });
  await page.waitForFunction(async () => (await chrome.storage.local.get('failed')).failed);
  await page.waitForFunction(async () => (await chrome.action.getTitle({})).includes('No reading'));
  assert.equal(await page.textContent('.score b'), String(state.report.aqi));
  assert.match(await page.textContent('#status'), /last hour/);
  assert.deepEqual(errors, []);
  console.log('Offline alarm and expired cache passed.');
} finally {
  await browser.close();
}
