import {
  map as createMap,
  layerGroup,
  marker,
  divIcon,
  latLngBounds,
  control,
} from '../vendor/map.js';
import { addBasemap } from './tiles.js';
import { strings } from '../lib/i18n.js';
import { element } from '../dom.js';
import { level, levels } from '../lib/aqi.js';

function point(station) {
  return [station.coordinates.latitude, station.coordinates.longitude];
}

function groupByDistance(map, stations) {
  const groups = [];
  for (const station of stations) {
    const pixel = map.project(point(station));
    const group = groups.find((item) => item.pixel.distanceTo(pixel) < 32);
    if (group) group.members.push(station);
    else groups.push({ pixel, members: [station] });
  }
  return groups;
}

export function createStationMap(container, lang, signal, onChoose, onGroup, onError) {
  const t = strings[lang];
  const map = createMap(container, {
    attributionControl: false,
    zoomControl: false,
    minZoom: 2,
    zoomSnap: 0.25,
    maxZoom: 16,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
  });
  control.zoom({ position: 'topright', zoomInTitle: t.zoomIn, zoomOutTitle: t.zoomOut }).addTo(map);
  const layer = layerGroup().addTo(map);
  let visible = [];
  let center;
  const markers = new Map();
  let active;
  let moved = false;
  let fitting = false;
  map.on('movestart', () => {
    if (!fitting) moved = true;
  });
  function render() {
    layer.clearLayers();
    markers.clear();
    for (const { members } of groupByDistance(map, visible)) {
      const first = members[0];
      const grouped = members.length > 1;
      const title = grouped
        ? t.group + ' · ' + members.length
        : first.name + ' · AQI ' + (first.aqi ?? '—');
      const badge = element('span', grouped ? members.length : (first.aqi ?? '–'));
      if (!grouped && first.aqi != null) {
        const { ink, color } = levels[level(first.aqi)];
        badge.style.backgroundColor = color;
        badge.style.color = ink;
      }
      const pin = marker(point(first), {
        title,
        keyboard: true,
        icon: divIcon({
          className: 'aq-pin' + (grouped ? ' cluster' : ''),
          html: badge,
          iconSize: [30, 30],
        }),
      }).addTo(layer);
      pin.getElement().setAttribute('aria-label', title);
      pin.bindTooltip(element('span', title), { direction: 'top', offset: [0, -14] });
      pin.on('click', () => {
        if (!grouped) onChoose(first);
        else if (map.getZoom() === map.getMaxZoom()) onGroup(members);
        else
          map.setView(point(first), Math.min(map.getZoom() + 2, map.getMaxZoom()), {
            animate: false,
          });
      });
      for (const member of members) markers.set(member.id, pin);
    }
  }
  function fit() {
    if (visible.length) {
      map.fitBounds(latLngBounds(visible.map(point)), {
        paddingTopLeft: [22, 22],
        paddingBottomRight: [54, 37],
        maxZoom: 13,
        animate: false,
      });
    } else if (center) map.setView([center.latitude, center.longitude], 10, { animate: false });
  }
  map.on('zoomend', render);
  signal.addEventListener('abort', () => map.remove(), { once: true });
  addBasemap(map, lang, signal, onError).catch(() => {
    if (!signal.aborted) onError(true);
  });
  return {
    update(stations, cityCenter, { reset, done }) {
      if (reset) moved = false;
      const hadPoints = visible.length > 0;
      center = cityCenter;
      visible = stations.filter((s) => s.coordinates);
      if (!moved && (reset || !hadPoints || done)) {
        fitting = true;
        fit();
        fitting = false;
      }
      render();
    },
    highlight(id) {
      active?.getElement()?.classList.remove('hover');
      active = markers.get(id);
      active?.getElement()?.classList.add('hover');
    },
  };
}
