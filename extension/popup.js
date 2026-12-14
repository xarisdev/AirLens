import { renderDashboard } from './dashboard.js';
import { $, element, icon } from './dom.js';
import { browserLanguage, strings } from './lib/i18n.js';
import { searchCities } from './lib/iqair.js';
import { locate } from './lib/location.js';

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
let debounce;
let controller;

function translate() {
  t = strings[lang];
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-label]')) {
    const label = t[node.dataset.label];
    node.setAttribute('aria-label', label);
    node.title = label;
  }
  for (const button of languages) button.setAttribute('aria-pressed', button.lang === lang);
  query.placeholder = t.search;
}

function render() {
  $('#picker').hidden = !choosing;
  $('#refresh').hidden = choosing;
  $('#dashboard').hidden = choosing;
  $('#back').hidden = !state.city;
  if (choosing) search();
  else renderDashboard(state, lang, () => send('refresh'));
}

async function send(type, payload = {}) {
  if (type !== 'language') $('#refresh').disabled = true;
  try {
    const ok = await chrome.runtime.sendMessage({ type, ...payload });
    if (!ok) throw new Error('Worker failed');
    state = await storage.get();
    if (!choosing) render();
  } catch {
    $(choosing ? '#notice' : '#status').textContent = t.error;
  } finally {
    if (type !== 'language') $('#refresh').disabled = false;
  }
}

function stopSearch() {
  clearTimeout(debounce);
  controller?.abort();
  $('#auto').disabled = false;
  $('#auto span').textContent = t.auto;
  $('#notice').textContent = '';
}

function select(city) {
  stopSearch();
  choosing = false;
  state = { city };
  render();
  void send('select', { city, lang });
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

function search() {
  stopSearch();
  const term = query.value.trim();
  $('#clear').hidden = !query.value;
  $('#popular').hidden = Boolean(term);
  $('#picker').classList.toggle('searching', Boolean(term));
  if (!term) {
    showCities(
      popular.map(([id, path], i) => {
        const [name, country] = t.cities[i];
        return { id, path, name, country };
      }),
    );
    return;
  }
  showCities([]);
  $('#notice').textContent = t.searching;
  controller = new AbortController();
  const signal = controller.signal;
  debounce = setTimeout(async () => {
    try {
      const cities = await searchCities(
        term,
        lang,
        AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      );
      if (signal.aborted) return;
      $('#notice').textContent = cities.length ? '' : t.empty;
      showCities(cities);
    } catch {
      if (!signal.aborted) $('#notice').textContent = t.searchError;
    }
  }, 300);
}

$('#auto').onclick = async () => {
  stopSearch();
  controller = new AbortController();
  const signal = controller.signal;
  $('#auto').disabled = true;
  $('#auto span').textContent = t.locating;
  try {
    const city = await locate(lang, AbortSignal.any([signal, AbortSignal.timeout(30000)]));
    if (signal.aborted) return;
    select(city);
  } catch (error) {
    if (!signal.aborted) $('#notice').textContent = error.code === 1 ? t.denied : t.geoError;
  } finally {
    if (!signal.aborted) {
      $('#auto').disabled = false;
      $('#auto span').textContent = t.auto;
    }
  }
};

for (const button of languages)
  button.onclick = () => {
    lang = button.lang;
    translate();
    render();
    void send('language', { lang });
  };
$('#refresh').onclick = () => send('refresh');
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
  search();
  query.focus();
};
query.oninput = search;
query.onkeydown = (event) => {
  if (event.key === 'Enter' && query.value.trim() && !event.isComposing) $('.result')?.click();
};
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  state = await storage.get();
  if (!choosing && state.city) render();
});
translate();
render();
if (!choosing) void send('check');
