const SITE = 'https://www.iqair.com';
const SEARCH = 'https://website-api.airvisual.com/v1/search';

export function cityUrl(path, lang = 'en') {
  if (!/^\/[^/?#]+\/[^/?#]+\/[^/?#]+$/u.test(path)) throw new Error('Invalid city path');
  return SITE + (lang === 'ru' ? '/ru' : '') + '/air-quality' + path;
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
    .filter((city) => city.name && city.id && city.url && city.country)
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
function cityRecord(html, id) {
  const chunk = html.match(/streamController\.enqueue\(("(?:[^"\\]|\\.)*")\)/u);
  if (!chunk) throw new Error('Missing IQAir page data');
  const table = JSON.parse(JSON.parse(chunk[1]));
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
  return { city, field, list };
}

const validAqi = (value) => Number.isInteger(value) && value >= 0;

export function parseReport(html, id) {
  const { city, field, list } = cityRecord(html, id);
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

export async function loadReport(city, signal) {
  const response = await request(cityUrl(city.path), signal);
  return parseReport(await response.text(), city.id);
}
