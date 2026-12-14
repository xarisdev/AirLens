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

// Compare the position to bundled town centres, never to a remote service.
// Return only a public index entry. The device coordinates stay in this call.
export function findTown(index, position) {
  let best;
  let radius = 50;
  for (const line of index.split('\n')) {
    const latitude = parseFloat(line);
    // Half a degree of latitude spans over 55 km. Rows are ordered south to north.
    if (latitude < position.latitude - 0.5) continue;
    if (latitude > position.latitude + 0.5) break;
    const [, lon, country, name] = line.split('\t');
    if (!name) continue;
    const coordinates = { latitude, longitude: Number(lon) };
    const km = distance(coordinates, position);
    if (km <= radius) {
      best = { name, country, coordinates };
      radius = km;
    }
  }
  return best;
}

export async function locate(signal) {
  const { coords } = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: 12000,
      maximumAge: 300000,
    });
  });
  signal.throwIfAborted();
  const index = await fetch(chrome.runtime.getURL('assets/cities.tsv'), { signal });
  const town = findTown(await index.text(), coords);
  if (!town) throw new Error('No nearby town');
  return town;
}
