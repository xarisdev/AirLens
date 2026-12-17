import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const extension = resolve(process.env.AIRLENS_DIR ?? 'extension');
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
  const requests = [];
  browser.on('request', (r) => {
    if (r.url().startsWith('https:')) requests.push(r.url());
  });
  await page.goto(worker.url().replace('worker.js', 'popup.html'));
  await page.click('button[lang="ru"]');
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.body.offsetHeight <= 600));
  await browser.setOffline(true);
  await page.click('#auto');
  await page.waitForSelector('#nearby[open]');
  assert.match(await page.textContent('#town'), /Moscow/);
  await page.click('#cancel');
  await browser.setOffline(false);
  await page.fill('#query', 'Лондон');
  assert.deepEqual(requests, []);
  await page.press('#query', 'Enter');
  await page.locator('.result').filter({ hasText: 'Лондон' }).first().click();
  await page.waitForSelector('#station-list button');
  assert.equal(await page.textContent('#station-city'), 'Лондон');
  assert.equal((await worker.evaluate(() => chrome.storage.local.get())).city, undefined);
  await page.click('#citywide');
  await page.waitForSelector('.score b');
  assert.equal(await page.textContent('#change-station span'), 'Весь город');
  assert.match(
    await page.getAttribute('#details', 'href'),
    /\/ru\/air-quality\/uk\/england\/london$/,
  );
  await page.click('#city');
  const before = requests.length;
  await page.click('#auto');
  await page.waitForSelector('#nearby[open]');
  assert.equal(requests.length, before);
  await page.click('#confirm');
  await page.waitForSelector('#station-list button');
  assert.equal(await page.textContent('#station-city'), 'Москва');
  assert.ok(await page.evaluate(() => document.body.offsetHeight <= 600));
  await page.fill('#station-query', 'шАбо');
  await page.waitForSelector('#map .aq-pin:not(.cluster)');
  assert.equal(await page.locator('#station-list button').count(), 1);
  await page.click('#map .aq-pin:not(.cluster)');
  await page.waitForSelector('article:visible');
  assert.match(await page.getAttribute('#details', 'href'), /moscow\/shabolovka$/);
  const first = await worker.evaluate(() => chrome.storage.local.get());
  assert.equal(first.station.name, 'Шаболовка');
  assert.equal(await page.textContent('#city b'), 'Москва');
  assert.equal(await page.textContent('#change-station span'), first.station.name);
  assert.equal(await page.textContent('.score b'), String(first.report.aqi));
  await page.waitForFunction(async () => (await chrome.action.getTitle({})).includes('Шаболовка'));
  await page.click('#change-station');
  await page.click('#station-back');
  assert.equal(await page.textContent('#change-station span'), first.station.name);
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  await page.click('#change-station');
  await page.waitForFunction(() =>
    document.querySelector('#map-status').textContent.includes('недоступна'),
  );
  const other = page.locator('#station-list button:not([aria-current])').first();
  const nextId = await other.getAttribute('data-id');
  await other.click();
  await page.waitForFunction(async (id) => {
    const { station, report } = await chrome.storage.local.get();
    return station?.id === id && report;
  }, nextId);
  await page.waitForSelector('article:not([hidden])');
  await page.click('button[lang="en"]');
  await page.waitForFunction(() => document.querySelector('#city b').textContent === 'Moscow');
  await page.reload();
  await page.waitForSelector('article:not([hidden])');
  const state = await worker.evaluate(() => chrome.storage.local.get());
  assert.equal(state.lang, 'en');
  assert.equal(state.city.name, 'Москва');
  assert.equal(state.city.coordinates, undefined);
  assert.equal(state.station.id, nextId);
  assert.deepEqual(Object.keys(state.station).sort(), ['id', 'name', 'path']);
  assert.equal(await page.textContent('#change-station span'), state.station.name);
  assert.equal(
    await page.getAttribute('#details', 'href'),
    'https://www.iqair.com/air-quality' + state.station.path,
  );
  assert.ok((await worker.evaluate(() => chrome.action.getTitle({}))).includes(state.station.name));
  assert.equal(await page.textContent('.score b'), String(state.report.aqi));
  assert.ok(state.report.pollutants.length > 0);
  assert.ok(await worker.evaluate(() => chrome.alarms.get('check-air')));
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.body.offsetHeight <= 600));
  console.log(
    'Manual and automatic city selection, map, search, list fallback, station persistence, languages and alarm passed.',
  );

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
  await page.click('#city');
  await page.click('#forget');
  await page.waitForSelector('#forget', { state: 'hidden' });
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get()), { lang: 'en' });
  assert.equal(await worker.evaluate(() => chrome.alarms.get('check-air')), undefined);
  assert.equal(
    await worker.evaluate(() => chrome.action.getTitle({})),
    await worker.evaluate(() => chrome.i18n.getMessage('extensionName')),
  );
  assert.ok(requests.some((url) => url.includes('q=Moscow')));
  for (const url of requests) {
    assert.ok(
      ['website-api.airvisual.com', 'www.iqair.com', 'tiles.openfreemap.org'].includes(
        new URL(url).hostname,
      ),
    );
    assert.doesNotMatch(url, /latitude|longitude|55\.75|37\.62/);
  }
  console.log('Offline lookup, consent, network checks and erasure passed.');
  assert.deepEqual(errors, []);
  console.log('Offline alarm and expired cache passed.');
} finally {
  await browser.close();
}
