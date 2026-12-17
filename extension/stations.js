import { $, element, icon } from './dom.js';
import { level, levels } from './lib/aqi.js';
import { strings } from './lib/i18n.js';
import { loadDirectory } from './lib/iqair.js';
import { createStationMap } from './map/stations.js';

function normalize(text) {
  return text.toLowerCase().replaceAll('ё', 'е').normalize('NFD').replace(/\p{M}/gu, '').trim();
}

function fillRow(row, station, selected, t) {
  const label = element('span', station.name);
  if (station.area) label.append(element('small', station.area));
  const score = element('b', station.aqi ?? '—');
  if (station.aqi != null) {
    const { color, ink } = levels[level(station.aqi)];
    score.style.backgroundColor = color;
    score.style.color = ink;
    score.title = t.scale + ' ' + station.aqi;
  }
  row.className = 'station-row';
  if (selected) row.setAttribute('aria-current', 'true');
  else row.removeAttribute('aria-current');
  row.title = station.name + (selected ? ' · ' + t.currentStation : '');
  row.replaceChildren(icon(station.id ? 'tower' : 'pin'), label, score, icon('arrow'));
}

export function openStations(city, lang, selected, choose, back) {
  const t = strings[lang];
  const filter = $('#station-query');
  const list = $('#station-list');
  const message = $('#station-message');
  const mapStatus = $('#map-status');
  const session = new AbortController();
  const current = selected.city?.id === city.id;
  let directory;
  let map;
  let failed = false;
  let done = false;
  let group;
  let unavailable = false;

  let rows = [];
  function display(reset = true) {
    const term = normalize(filter.value);
    rows = Array.from(group ?? directory?.stations.values() ?? [])
      .filter((s) =>
        normalize(
          [s.name, s.area, s.path.split('/').at(-1).replaceAll('-', ' ')].join(' '),
        ).includes(term),
      )
      .sort(
        (a, b) =>
          Number(b.id === selected.station?.id) - Number(a.id === selected.station?.id) ||
          a.name.localeCompare(b.name, lang, { numeric: true }),
      );
    fillRow(
      $('#citywide'),
      { name: t.wholeCity, aqi: directory?.aqi },
      current && !selected.station,
      t,
    );
    $('#station-count').textContent = directory ? rows.length : '';
    message.replaceChildren();
    if (failed) {
      const retry = element('button', t.retry);
      retry.onclick = load;
      message.append(t.stationError, retry);
    } else if (!rows.length) {
      message.textContent = !done ? t.stationsLoading : term ? t.noMatches : t.noStations;
    }
    const focused = list.contains(document.activeElement)
      ? document.activeElement.dataset.id
      : null;
    list.replaceChildren(
      ...rows.map((station) => {
        const row = element('button');
        row.dataset.id = station.id;
        fillRow(row, station, current && selected.station?.id === station.id, t);
        row.onclick = () => choose(station);
        row.onmouseenter = row.onfocus = () => map?.highlight(station.id);
        row.onmouseleave = row.onblur = () => map?.highlight(null);
        return row;
      }),
    );
    if (focused)
      Array.from(list.children)
        .find((row) => row.dataset.id === focused)
        ?.focus({ preventScroll: true });
    updateMap(reset);
  }

  function updateMap(reset) {
    map?.update(rows, directory.center, { reset, done });
    const located = rows.filter((s) => s.coordinates).length;
    mapStatus.classList.toggle('partial', done && located > 0 && located < rows.length);
    mapStatus.textContent = unavailable
      ? t.mapError
      : !done
        ? t.stationsLoading
        : rows.length && !located
          ? t.noPoints
          : located < rows.length
            ? t.somePoints
            : '';
  }

  function show(data) {
    // Keep keyboard focus and scroll position while map results stream in.
    if (directory === data && !done && list.childElementCount) {
      updateMap(false);
      return;
    }
    directory = data;
    $('#station-city').textContent = data.cityName;
    if (!map && (data.center || data.stations.size)) {
      map = createStationMap(
        $('#map'),
        lang,
        session.signal,
        choose,
        (members) => {
          group = members;
          filter.value = '';
          display();
        },
        (error) => {
          if (error === unavailable) return;
          unavailable = error;
          mapStatus.textContent = error ? t.mapError : '';
        },
      );
    }
    display(false);
  }

  async function load() {
    failed = false;
    done = false;
    display();
    const signal = AbortSignal.any([session.signal, AbortSignal.timeout(25000)]);
    try {
      const data = await loadDirectory(city, lang, signal, (partial) => {
        if (!signal.aborted) show(partial);
      });
      if (session.signal.aborted) return;
      done = true;
      show(data);
    } catch {
      if (session.signal.aborted) return;
      failed = done = true;
      display();
    }
  }

  $('#station-city').textContent = city.name;
  $('#station-back').onclick = back;
  $('#citywide').onclick = () => choose(null);
  $('#fit').onclick = () => {
    group = undefined;
    list.scrollTop = 0;
    filter.value = '';
    display();
  };
  filter.placeholder = t.findStation;
  filter.value = '';
  filter.oninput = () => {
    list.scrollTop = 0;
    group = undefined;
    display();
  };
  filter.onkeydown = (event) => {
    if (event.key === 'Enter' && !event.isComposing) list.firstElementChild?.click();
  };
  list.scrollTop = 0;
  void load();
  return () => {
    session.abort();
    list.replaceChildren();
    filter.oninput = filter.onkeydown = null;
    $('#citywide').onclick = $('#station-back').onclick = $('#fit').onclick = null;
    message.replaceChildren();
  };
}
