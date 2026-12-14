import { request, searchCities } from './iqair.js';

function distance(a, b) {
  const rad = Math.PI / 180;
  const lat = (a.latitude - b.latitude) * rad;
  const lon = (a.longitude - b.longitude) * rad;
  const halfChord =
    Math.sin(lat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(lon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(halfChord));
}

export function nearest(cities, position) {
  const matches = cities
    .filter((city) => city.coordinates)
    .map((city) => ({ city, km: distance(city.coordinates, position) }))
    .filter((match) => match.km <= 50);
  return matches.sort((a, b) => a.km - b.km)[0]?.city;
}

export async function locate(lang, signal) {
  const { coords } = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: 12000,
      maximumAge: 300000,
    });
  });
  const url = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');
  url.search = new URLSearchParams({
    latitude: coords.latitude.toFixed(2),
    longitude: coords.longitude.toFixed(2),
    localityLanguage: lang,
  });
  const place = await (await request(url, signal)).json();
  for (const name of new Set([place.city, place.locality])) {
    if (!name) continue;
    const city = nearest(await searchCities(name, lang, signal), coords);
    if (city) return city;
  }
  throw new Error('No nearby city');
}
