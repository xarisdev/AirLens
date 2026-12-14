import assert from 'node:assert/strict';
import test from 'node:test';
import { clock, fresh, HOUR, level } from '../extension/lib/aqi.js';
import { readFileSync } from 'node:fs';
import { findTown, nearest } from '../extension/lib/location.js';
import { cityLabel, strings } from '../extension/lib/i18n.js';
import { cityUrl, parseReport } from '../extension/lib/iqair.js';

test('US AQI boundaries, including zero and beyond the scale', () => {
  const edges = [0, 50, 51, 100, 101, 150, 151, 200, 201, 300, 301, 600];
  assert.deepEqual(edges.map(level), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});

test('the icon expires exactly one hour after the sample', () => {
  const report = { time: 1000 };
  assert.equal(fresh(null), false);
  assert.equal(fresh(report, 999), false);
  assert.equal(fresh(report, 1000), true);
  assert.equal(fresh(report, 1000 + HOUR - 1), true);
  assert.equal(fresh(report, 1000 + HOUR), false);
});

test('hours use the city timezone across midnight', () => {
  assert.equal(clock(Date.parse('2025-01-01T21:30Z'), 'Europe/Moscow', 'ru'), '00:30');
});

test('geolocation filters distant namesakes and selects the closest match', () => {
  const center = { latitude: 55.75, longitude: 37.61 };
  const far = { coordinates: { latitude: 46.73, longitude: -117 } };
  const nearby = { coordinates: { latitude: 55.64, longitude: 37.38 } };
  const match = { coordinates: center };
  assert.equal(nearest([far, nearby, {}, match], center), match);
  assert.equal(nearest([far], center), undefined);
});

test('locales cover the same controls and labels belong to the correct city', () => {
  assert.deepEqual(Object.keys(strings.en).sort(), Object.keys(strings.ru).sort());
  const city = { id: '123', name: 'London' };
  const label = { id: '123', name: 'Лондон', lang: 'ru' };
  assert.equal(cityLabel(city, label, 'en'), city);
  assert.equal(cityLabel(city, label, 'ru'), label);
  assert.equal(cityLabel(city, { ...label, id: '456' }, 'ru'), city);
});

test('city links stay on IQAir and use the chosen language', () => {
  assert.equal(
    cityUrl('/uk/england/london', 'ru'),
    'https://www.iqair.com/ru/air-quality/uk/england/london',
  );
  assert.throws(() => cityUrl('https://example.org/unknown'));
});

// Minimal indexed React Router loader data. Values are references, including
// numbers, and the outer string is escaped a second time for inline transport.
function fixture(aqi = 0, ts = '2025-01-01T00:00Z') {
  const table = [
    { _1: 2, _3: 4, _5: 6, _7: 8 },
    'id',
    'test',
    'current',
    { _9: 10, _11: 12, _13: 14 },
    'timezone',
    'UTC',
    'forecasts',
    { _15: 16 },
    'ts',
    ts,
    'aqi',
    aqi,
    'pollutants',
    [17],
    'hourly',
    [4, 18, 19],
    { _20: 21, _22: 23, _11: 12 },
    { _9: 24, _11: 25 },
    { _9: 26, _11: 27 },
    'pollutantName',
    'pm25',
    'concentration',
    0,
    '2025-01-01T01:00Z',
    60,
    '2025-01-01T02:00Z',
    null,
  ];
  return (
    'window.__reactRouterContext.streamController.enqueue(' +
    JSON.stringify(JSON.stringify(table) + '\n') +
    ');'
  );
}

test('IQAir page preserves an AQI of zero and excludes current and incomplete forecast entries', () => {
  const report = parseReport(fixture(), 'test');
  assert.equal(report.aqi, 0);
  assert.equal(report.pollutants[0].value, 0);
  assert.equal(report.pollutants[0].name, 'pm25');
  assert.deepEqual(report.forecast, [{ time: report.time + HOUR, aqi: 60 }]);
  assert.equal(report.temperature, undefined);
});

test('changed markup, wrong cities, missing AQI and impossible timestamps are rejected', () => {
  assert.throws(() => parseReport('<html></html>', 'test'));
  assert.throws(() => parseReport(fixture(), 'wrong'));
  for (const invalid of [
    fixture(-1),
    fixture(null),
    fixture(42, 'bad'),
    fixture(42, '2099-01-01T00:00Z'),
  ]) {
    assert.throws(() => parseReport(invalid, 'test'));
  }
});

test('offline index returns public town centres only and handles remote locations', () => {
  const index = readFileSync(new URL('../extension/assets/cities.tsv', import.meta.url), 'utf8');
  const moscow = findTown(index, { latitude: 55.75, longitude: 37.62 });
  assert.equal(moscow.name, 'Moscow');
  assert.equal(moscow.country, 'RU');
  assert.notEqual(moscow.coordinates.latitude, 55.75);
  assert.equal(findTown(index, { latitude: 35.6895, longitude: 139.6917 }).name, 'Tokyo');
  assert.equal(findTown(index, { latitude: 0, longitude: 0 }), undefined);
});
test('the manifest only grants access to IQAir', () => {
  const manifest = JSON.parse(readFileSync(new URL('../extension/manifest.json', import.meta.url)));
  assert.deepEqual(manifest.host_permissions, [
    'https://website-api.airvisual.com/*',
    'https://www.iqair.com/*',
  ]);
});
