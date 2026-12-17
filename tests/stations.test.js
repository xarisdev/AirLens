import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { strings } from '../extension/lib/i18n.js';
import { addMapPoints, parseDirectory, reportUrl } from '../extension/lib/iqair.js';

const city = { id: 'city', name: 'London', path: '/uk/england/london' };
const station = { id: 'station', name: 'Tower', path: city.path + '/tower' };

test('the manifest and popup use the requested localized titles', () => {
  const read = (path) => JSON.parse(readFileSync(new URL('../extension/' + path, import.meta.url)));
  const manifest = read('manifest.json');
  assert.equal(manifest.name, '__MSG_extensionName__');
  assert.equal(manifest.action.default_title, manifest.name);
  for (const [lang, name] of Object.entries({
    en: 'AirLens — Air Quality & AQI Monitor',
    ru: 'AirLens — Индекс качества воздуха и AQI',
  })) {
    const messages = read('_locales/' + lang + '/messages.json');
    assert.equal(messages.extensionName.message, name);
    assert.equal(strings[lang].extensionName, name);
    assert.ok(messages.description.message.length <= 132);
  }
});

test('station links are scoped to the selected city', () => {
  assert.equal(
    reportUrl(city, station, 'ru'),
    'https://www.iqair.com/ru/air-quality' + station.path,
  );
  assert.equal(reportUrl(city, null), 'https://www.iqair.com/air-quality' + city.path);
  for (const path of [
    '/uk/england/londoner/tower',
    '/uk/england/oxford/tower',
    city.path,
    city.path + '/%2E%2E',
    city.path + '/a%2fb',
    city.path + '/a?b',
    'https://example.org/test',
  ]) {
    assert.throws(() => reportUrl(city, { path }));
  }
});

function chunk(prefix, data) {
  return 'streamController.enqueue(' + JSON.stringify(prefix + JSON.stringify(data) + '\n') + ')';
}
const initial = chunk('', [
  { _1: 2, _3: 4, _7: 8 },
  'id',
  'city',
  'current',
  { _5: 6 },
  'aqi',
  42,
  'name',
  'London',
]);

test('deferred station rankings reuse city keys and exclude neighboring cities', () => {
  assert.equal(parseDirectory(initial, city).stations.size, 0);
  const html =
    initial +
    chunk('P1:', ['url', station.path, station.id, station.name, 0]) +
    chunk('P2:', [
      { _1: 11, _7: 12, _5: 13, _9: 10 },
      { _1: 11, _7: 12, _5: 13, _9: 10 },
      { _1: 17, _7: 12, _5: 13, _9: 18 },
      'other',
      '/uk/england/oxford/tower',
    ]);
  const directory = parseDirectory(html, city);
  assert.equal(directory.aqi, 42);
  assert.equal(directory.stations.size, 1);
  assert.deepEqual(directory.stations.get(station.id), { ...station, aqi: 0, area: undefined });
});

test('only valid matching map points augment the ranked list', () => {
  const directory = { expected: 1, stations: new Map([[station.id, { ...station }]]) };
  const coordinates = { latitude: 51.5, longitude: -0.1 };
  const item = { ...station, name: 'Alternate', type: 'station', url: station.path, coordinates };
  addMapPoints(directory, city, [
    null,
    { ...item, type: 'city' },
    { ...item, id: 'inactive' },
    { ...item, url: '/uk/england/oxford/tower' },
    { ...item, coordinates: { ...coordinates, latitude: 91 } },
  ]);
  assert.deepEqual([...directory.stations.values()], [station]);
  addMapPoints(directory, city, [item]);
  assert.deepEqual([...directory.stations.values()], [{ ...station, coordinates }]);
});
