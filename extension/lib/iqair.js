const SITE = 'https://www.iqair.com';
const SEARCH = 'https://website-api.airvisual.com/v1/search';

export function cityUrl(path, lang = 'en') {
  if (!validPath(path, 3)) throw new Error('Invalid city path');
  return SITE + (lang === 'ru' ? '/ru' : '') + '/air-quality' + path;
}

function validPath(path, depth) {
  if (typeof path !== 'string' || !path.startsWith('/')) return false;
  const parts = path.slice(1).split('/');
  return (
    parts.length === depth &&
    parts.every((part) => {
      try {
        const decoded = decodeURIComponent(part);
        return decoded && !/[\\/?#]/.test(decoded) && decoded !== '.' && decoded !== '..';
      } catch {
        return false;
      }
    })
  );
}

export function belongsToCity(path, cityPath) {
  return (
    validPath(cityPath, 3) &&
    validPath(path, 4) &&
    decodeURIComponent(path.slice(0, path.lastIndexOf('/'))).normalize() ===
      decodeURIComponent(cityPath).normalize()
  );
}

export function reportUrl(city, station, lang = 'en') {
  const base = cityUrl(city.path, lang);
  if (!station) return base;
  if (!belongsToCity(station.path, city.path)) throw new Error('Invalid station path');
  return base + station.path.slice(station.path.lastIndexOf('/'));
}

export async function request(url, signal = AbortSignal.timeout(15000)) {
  const response = await fetch(url, { credentials: 'omit', cache: 'no-store', signal });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response;
}

export async function searchCities(query, language, signal) {
  const url = new URL(SEARCH);
  url.search = new URLSearchParams({ q: query, language });
  const { cities } = await (await request(url, signal)).json();
  return cities
    .filter((city) => city.name && city.id && validPath(city.url, 3) && city.country)
    .map(({ id, name, state, country, url, coordinates }) => ({
      id,
      name,
      state,
      country,
      path: url,
      coordinates,
    }));
}

// IQAir embeds React Router loader data as an indexed JSON table. Read only
// the city record and the fields we display. Never evaluate page scripts.
function pageRecord(html, id, includeDirectory = false) {
  const chunks = html.matchAll(/streamController\.enqueue\(("(?:[^"\\]|\\.)*")\)/gu);
  const chunk = chunks.next().value;
  if (!chunk) throw new Error('Missing IQAir page data');
  const table = JSON.parse(JSON.parse(chunk[1]));
  // Deferred rankings reference the original table and preceding chunks.
  if (includeDirectory) {
    for (const [, encoded] of chunks) {
      const data = JSON.parse(encoded);
      const prefix = /^P\d+:/.exec(data);
      if (!prefix) continue;
      const extra = JSON.parse(data.slice(prefix[0].length));
      if (Array.isArray(extra)) for (const entry of extra) table.push(entry);
    }
  }
  const keys = new Map();
  function field(record, name) {
    if (!keys.has(name)) keys.set(name, '_' + table.indexOf(name));
    return table[record?.[keys.get(name)]];
  }
  const city = table.find((row) => field(row, 'id') === id && field(row, 'current'));
  if (!city) throw new Error('Missing city');
  const list = (record, key) => {
    const items = field(record, key);
    return Array.isArray(items) ? items.map((i) => table[i]) : [];
  };
  return { city, field, list, table };
}

const validAqi = (value) => Number.isInteger(value) && value >= 0;

export function parseReport(html, id) {
  const { city, field, list } = pageRecord(html, id);
  const current = field(city, 'current');
  const time = Date.parse(field(current, 'ts'));
  const aqi = field(current, 'aqi');
  if (!Number.isFinite(time) || time > Date.now() || !validAqi(aqi))
    throw new Error('Invalid reading');

  const pollutants = list(current, 'pollutants')
    .map((item) => ({
      name: field(item, 'pollutantName'),
      value: field(item, 'concentration'),
      unit: field(item, 'unit'),
      aqi: field(item, 'aqi'),
    }))
    .filter((item) => typeof item.name === 'string' && Number.isFinite(item.value));
  const forecast = list(field(city, 'forecasts'), 'hourly')
    .map((item) => ({
      time: Date.parse(field(item, 'ts')),
      aqi: field(item, 'aqi'),
    }))
    .filter((item) => item.time > time && validAqi(item.aqi))
    .slice(0, 6);

  const timezone = field(city, 'timezone') || 'UTC';
  new Intl.DateTimeFormat('en', { timeZone: timezone }); // Validate before caching.
  return {
    time,
    timezone,
    aqi,
    pollutants,
    forecast,
    estimated: field(current, 'estimated') === true,
    main: field(current, 'mainPollutant'),
    temperature: field(current, 'temperature'),
    humidity: field(current, 'humidity'),
    wind: field(field(current, 'wind'), 'speed'),
  };
}

export async function loadReport(city, station, signal) {
  const response = await request(reportUrl(city, station), signal);
  return parseReport(await response.text(), station?.id ?? city.id);
}

function validCoordinates(point) {
  return (
    Number.isFinite(point?.latitude) &&
    Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.longitude) <= 180
  );
}

// The city rankings provide the full list, including stations without a map point.
export function parseDirectory(html, city) {
  const { city: record, field, table } = pageRecord(html, city.id, true);
  const point = field(record, 'coordinates');
  const center = { latitude: field(point, 'latitude'), longitude: field(point, 'longitude') };
  const stations = new Map();
  for (const row of table) {
    const path = field(row, 'url');
    if (!path || !belongsToCity(path, city.path)) continue;
    const id = field(row, 'id');
    const name = field(row, 'name');
    const aqi = field(row, 'aqi');
    if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim()) continue;
    stations.set(id, {
      id,
      name,
      path,
      aqi: validAqi(aqi) ? aqi : null,
      area: field(row, 'neighborhood'),
    });
  }
  const aqi = field(field(record, 'current'), 'aqi');
  return {
    cityName: field(record, 'name') || city.name,
    center: validCoordinates(center) ? center : null,
    aqi: validAqi(aqi) ? aqi : null,
    expected: field(record, 'activeStationsCount'),
    stations,
  };
}

export function addMapPoints(directory, city, items) {
  for (const item of items) {
    if (
      item?.type !== 'station' ||
      !belongsToCity(item.url, city.path) ||
      typeof item.id !== 'string' ||
      !item.id ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      !validCoordinates(item.coordinates)
    )
      continue;
    const previous = directory.stations.get(item.id);
    if (previous) {
      previous.coordinates = item.coordinates;
      continue;
    }
    if (directory.stations.size >= directory.expected) continue;
    const value = item.current?.aqi;
    directory.stations.set(item.id, {
      id: item.id,
      name: item.name,
      path: item.url,
      aqi: validAqi(value) ? value : null,
      coordinates: item.coordinates,
    });
  }
}

const pageSize = 10;
async function stationPage(name, lang, from, signal) {
  const url = new URL((lang === 'ru' ? '/ru' : '') + '/api/search-category', SITE);
  url.search = new URLSearchParams({ q: name, category: 'stations', from, count: pageSize });
  const { items } = await (await request(url, signal)).json();
  if (!Array.isArray(items)) throw new Error('Missing stations');
  return items;
}

// Only query public station locations while the chooser is open. Keep the list
// usable as soon as the city page arrives and if a later request fails.
export async function loadDirectory(city, lang, signal, show) {
  const response = await request(cityUrl(city.path, lang), signal);
  const directory = parseDirectory(await response.text(), city);
  show(directory);
  if (directory.expected === 0 && !directory.stations.size) return directory;
  for (let from = 0; from < 200; from += pageSize) {
    let items;
    try {
      items = await stationPage(directory.cityName, lang, from, signal);
    } catch (error) {
      // Station pages may be unavailable even when city rankings loaded.
      if (directory.stations.size) break;
      throw error;
    }
    addMapPoints(directory, city, items);
    const allLocated =
      directory.stations.size >= directory.expected &&
      Array.from(directory.stations.values()).every((s) => s.coordinates);
    if (allLocated || items.length < pageSize) break;
    show(directory);
  }
  return directory;
}
