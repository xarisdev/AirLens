import { fresh, HOUR, level, levels } from './lib/aqi.js';
import { browserLanguage, cityLabel, strings } from './lib/i18n.js';
import { loadReport, reportUrl, searchCities } from './lib/iqair.js';

const storage = chrome.storage.local;
const RETRY = 5 * 60000;
const alarm = 'check-air';
let pending;
let session = new AbortController();

function requestSignal(signal) {
  return AbortSignal.any([signal, AbortSignal.timeout(15000)]);
}

async function changeLanguage(lang, signal) {
  await storage.set({ lang });
  const state = await storage.get();
  await paint(state);
  const { city, translation } = state;
  if (!city || city.lang === lang || cityLabel(city, translation, lang) !== city) return;
  // City labels are optional. Keep the selected spelling when offline.
  try {
    const matches = await searchCities(city.name, lang, requestSignal(signal));
    const match = matches.find((item) => item.id === city.id);
    if (!match || signal.aborted) return;
    await storage.set({
      translation: { id: city.id, lang, name: match.name, country: match.country },
    });
    await paint(await storage.get());
  } catch {
    // Translation never blocks reading the last report.
  }
}

function icon(size, color, ink) {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(0, 0, 24, 24, 6);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M5 8h7a2 2 0 1 0-2-2 M4 12h14a2 2 0 1 0-2-2 M6 16h8a2 2 0 1 1-2 2'));
  return ctx.getImageData(0, 0, size, size);
}

async function paint({ city, station, translation, report, lang = browserLanguage() }) {
  if (!city) return;
  const t = strings[lang];
  const index = fresh(report) ? level(report.aqi) : -1;
  const { color, ink } = levels[index] ?? { color: '#8294ab', ink: '#fff' };
  const imageData = Object.fromEntries(
    [16, 20, 24, 32, 48].map((size) => [size, icon(size, color, ink)]),
  );
  const summary = index < 0 ? t.stale : [report.aqi, t.scale, '·', t.levels[index]].join(' ');
  await Promise.all([
    chrome.action.setIcon({ imageData }),
    chrome.action.setTitle({
      title: [cityLabel(city, translation, lang).name, station?.name, summary]
        .filter(Boolean)
        .join(' · '),
    }),
  ]);
}

// A selection can supersede an in-flight refresh, even after the popup closes.
async function refresh(state) {
  const id = state.station?.id ?? state.city.id;
  if (pending?.id === id) return pending.task;
  const job = { id, signal: session.signal };
  pending = job;
  job.task = update(state, job).finally(() => {
    if (pending === job) pending = undefined;
  });
  return job.task;
}

async function update(state, job) {
  let report = state.report;
  let failed = false;
  try {
    const result = await loadReport(state.city, state.station, requestSignal(job.signal));
    if (!report || result.time >= report.time) report = result;
  } catch {
    failed = true;
  }
  if (pending !== job) return;
  const next = fresh(report) ? report.time + HOUR : Date.now() + RETRY;
  await storage.set({ report, failed, next });
  if (job.signal.aborted) return;
  await chrome.alarms.create(alarm, { when: next });
  await paint(await storage.get());
}

async function handle(message) {
  if (message.type === 'language') {
    return changeLanguage(message.lang, session.signal);
  }
  if (message.type === 'select' || message.type === 'forget') {
    session.abort();
    session = new AbortController();
    pending = undefined;
  }
  const { signal } = session;
  if (message.type === 'forget') {
    await Promise.all([
      storage.remove(['city', 'station', 'translation', 'report', 'failed', 'next']),
      chrome.alarms.clear(alarm),
      chrome.action.setTitle({ title: chrome.i18n.getMessage('extensionName') }),
      chrome.action.setIcon({ path: chrome.runtime.getManifest().icons }),
    ]);
    return;
  }
  if (message.type === 'select') {
    const { id, path, name, country } = message.city;
    const station = message.station;
    reportUrl(message.city, station);
    const { translation } = await storage.get('translation');
    if (signal.aborted) return;
    await storage.set({
      city: { id, path, name, country, lang: message.city.lang ?? message.lang },
      station: station ? { id: station.id, name: station.name, path: station.path } : null,
      translation: translation?.id === id ? translation : null,
      report: null,
      failed: false,
      next: 0,
    });
  }
  const state = await storage.get();
  if (!state.city || signal.aborted) return;
  await paint(state);
  if (signal.aborted) return;
  if (message.type === 'refresh' || !state.next || state.next <= Date.now()) {
    // Keep a recovery alarm in case the service worker stops mid-request.
    await chrome.alarms.create(alarm, { when: Date.now() + RETRY });
    if (!signal.aborted) return refresh(state);
    return;
  }
  await chrome.alarms.create(alarm, { when: state.next });
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  handle(message).then(
    () => respond(true),
    () => respond(false),
  );
  return true;
});
chrome.alarms.onAlarm.addListener(({ name }) => {
  if (name === alarm) void handle({ type: 'check' });
});
chrome.runtime.onInstalled.addListener(() => void handle({ type: 'check' }));
chrome.runtime.onStartup.addListener(() => void handle({ type: 'check' }));
