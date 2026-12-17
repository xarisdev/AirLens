import { openStations } from './stations.js';
import { renderDashboard } from './dashboard.js';
import { $, element, icon } from './dom.js';
import { browserLanguage, strings } from './lib/i18n.js';
import { searchCities } from './lib/iqair.js';
import { locate, nearest } from './lib/location.js';

const popular = [
  ['7McFS9nFSf5TQmwva', '/uk/england/london'],
  ['gXTDkEBCX9BBKe5wc', '/usa/new-york/new-york'],
  ['DN4mWpnyhqqjZvDzS', '/russia/moscow/moscow'],
];
const query = $('#query');
const storage = chrome.storage.local;
const languages = document.querySelectorAll('.languages button');
let state = await storage.get();
let lang = state.lang ?? browserLanguage();
let t = strings[lang];
let choosing = !state.city;
let stationCity;
let closeStations;
let candidate;
let controller;

function translate() {
  t = strings[lang];
  document.documentElement.lang = lang;
  document.title = t.extensionName;
  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-label]')) {
    const label = t[node.dataset.label];
    node.setAttribute('aria-label', label);
    if (node.id !== 'map') node.title = label;
  }
  for (const button of languages) button.setAttribute('aria-pressed', button.lang === lang);
  query.placeholder = t.search;
}

function render(keepResults = false) {
  closeStations?.();
  closeStations = undefined;
  $('#stations').hidden = !stationCity;
  $('#picker').hidden = !choosing || Boolean(stationCity);
  $('#refresh').hidden = choosing || Boolean(stationCity);
  $('#dashboard').hidden = choosing || Boolean(stationCity);
  if (stationCity) {
    closeStations = openStations(stationCity, lang, state, selectStation, () => {
      stationCity = undefined;
      render(Boolean($('#results').childElementCount));
    });
    return;
  }
  $('#back').hidden = !state.city;
  $('#forget').hidden = !state.city;
  if (choosing) {
    if (!keepResults) showPicker();
  } else renderDashboard(state, lang, () => send('refresh'));
}

async function send(type, payload = {}) {
  if (type !== 'language') $('#refresh').disabled = true;
  try {
    const ok = await chrome.runtime.sendMessage({ type, ...payload });
    if (!ok) throw new Error('Worker failed');
    state = await storage.get();
    if (!choosing && !stationCity) render();
  } catch {
    $(choosing ? '#notice' : '#status').textContent = t.error;
  } finally {
    if (type !== 'language') $('#refresh').disabled = false;
  }
}

function stopSearch() {
  candidate = undefined;
  controller?.abort();
  $('#auto').disabled = false;
  $('#auto span').textContent = t.auto;
  $('#notice').textContent = '';
}

function select(city) {
  stopSearch();
  stationCity = { ...city, lang: city.lang ?? lang };
  render();
}

function selectStation(station) {
  const city = stationCity;
  stationCity = undefined;
  choosing = false;
  state = { city, station, translation: state.translation };
  render();
  void send('select', { city, station, lang });
}

function showCities(cities) {
  const results = $('#results');
  results.replaceChildren(
    ...cities.map((city) => {
      const row = element('button');
      row.className = 'result';
      const name = element('span', city.name);
      const label = [city.state !== city.name && city.state, city.country]
        .filter(Boolean)
        .join(', ');
      name.append(element('small', label));
      row.title = city.name + ', ' + label;
      row.append(icon('pin'), name, icon('arrow'));
      row.onclick = () => select(city);
      return row;
    }),
  );
  results.scrollTop = 0;
}

function showPicker() {
  stopSearch();
  $('#clear').hidden = !query.value;
  $('#submit').disabled = !query.value.trim();
  $('#popular').hidden = false;
  $('#picker').classList.remove('searching');
  showCities(
    popular.map(([id, path], i) => {
      const [name, country] = t.cities[i];
      return { id, path, name, country };
    }),
  );
}

// A search starts only after the user submits a name or confirms a local match.
async function search(town) {
  const term = town?.name ?? query.value.trim();
  if (!term) return;
  stopSearch();
  $('#popular').hidden = true;
  $('#picker').classList.add('searching');
  showCities([]);
  $('#notice').textContent = t.searching;
  controller = new AbortController();
  const signal = controller.signal;
  try {
    const cities = await searchCities(
      term,
      lang,
      AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    );
    if (signal.aborted) return;
    if (town) {
      const match = nearest(cities, town.coordinates);
      if (match) select(match);
      else $('#notice').textContent = t.geoError;
      return;
    }
    $('#notice').textContent = cities.length ? '' : t.empty;
    showCities(cities);
  } catch {
    if (!signal.aborted) $('#notice').textContent = t.searchError;
  }
}

$('.search').onsubmit = (event) => {
  event.preventDefault();
  void search();
};

$('#auto').onclick = async () => {
  stopSearch();
  controller = new AbortController();
  const signal = controller.signal;
  $('#auto').disabled = true;
  $('#auto span').textContent = t.locating;
  try {
    const town = await locate(signal);
    if (signal.aborted) return;
    candidate = town;
    const country = new Intl.DisplayNames([lang], { type: 'region' }).of(town.country);
    $('#town').textContent = town.name + ', ' + country;
    $('#nearby').showModal();
  } catch (error) {
    if (!signal.aborted) $('#notice').textContent = error.code === 1 ? t.denied : t.geoError;
  } finally {
    if (!signal.aborted) {
      $('#auto').disabled = false;
      $('#auto span').textContent = t.auto;
    }
  }
};

$('#confirm').onclick = () => {
  $('#nearby').close();
  if (candidate) void search(candidate);
};
$('#cancel').onclick = () => $('#nearby').close();
$('#nearby').onclose = () => {
  candidate = undefined;
};
$('#forget').onclick = async () => {
  stopSearch();
  query.value = '';
  await send('forget');
  render();
};

for (const button of languages)
  button.onclick = () => {
    lang = button.lang;
    translate();
    render();
    void send('language', { lang });
  };
$('#refresh').onclick = () => send('refresh');
$('#change-station').onclick = () => select(state.city);
$('#city').onclick = () => {
  choosing = true;
  query.value = '';
  render();
  query.focus();
};
$('#back').onclick = () => {
  stopSearch();
  choosing = false;
  render();
};
$('#clear').onclick = () => {
  query.value = '';
  showPicker();
  query.focus();
};
query.oninput = showPicker;
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  state = await storage.get();
  if (!choosing && !stationCity && state.city) render();
});
translate();
render();
if (!choosing) void send('check');
