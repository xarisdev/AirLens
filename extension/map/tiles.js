import { GridLayer, VectorTile, PbfReader } from '../vendor/map.js';

const provider = 'https://tiles.openfreemap.org';
const loadOptions = { credentials: 'omit', referrerPolicy: 'no-referrer' };

async function tileSource(signal) {
  const response = await fetch(provider + '/planet', { ...loadOptions, signal });
  if (!response.ok) throw new Error('Map metadata unavailable');
  const { tiles } = await response.json();
  const template = tiles?.[0];
  if (!template || new URL(template).origin !== provider) throw new Error('Invalid map source');
  return template;
}

// Render OpenMapTiles geometry locally. No external scripts, style sheets or fonts.
function draw(canvas, bytes, lang) {
  const { layers } = new VectorTile(new PbfReader(new Uint8Array(bytes)));
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 256, canvas.width / 256);
  ctx.fillStyle = '#f1f3f1';
  ctx.fillRect(0, 0, 256, 256);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const roads = {
    motorway: 2.6,
    trunk: 2.3,
    primary: 2,
    secondary: 1.6,
    tertiary: 1.25,
    minor: 0.8,
    service: 0.6,
  };
  const green = new Set([
    'wood',
    'forest',
    'grass',
    'park',
    'meadow',
    'recreation_ground',
    'cemetery',
    'national_park',
  ]);

  function each(layer, visit) {
    if (!layer) return;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      visit(feature, feature.properties.class, 256 / feature.extent);
    }
  }
  function path(feature, scale) {
    ctx.beginPath();
    for (const line of feature.loadGeometry()) {
      line.forEach(({ x, y }, index) => {
        if (index === 0) ctx.moveTo(x * scale, y * scale);
        else ctx.lineTo(x * scale, y * scale);
      });
    }
  }
  for (const key of ['landuse', 'landcover', 'park', 'water']) {
    each(layers[key], (feature, kind, scale) => {
      if (key !== 'water' && key !== 'park' && !green.has(kind)) return;
      path(feature, scale);
      ctx.fillStyle = key === 'water' ? '#a5d9f5' : '#cce8cf';
      ctx.fill('evenodd');
    });
  }
  each(layers.waterway, (feature, kind, scale) => {
    if (kind !== 'river' && kind !== 'canal') return;
    path(feature, scale);
    ctx.strokeStyle = '#95d1f1';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  });
  each(layers.transportation, (feature, kind, scale) => {
    const width = roads[kind];
    if (!width || feature.type !== 2) return;
    path(feature, scale);
    ctx.strokeStyle = width >= 2 ? '#dfca94' : '#d6dfe2';
    ctx.lineWidth = width + 0.9;
    ctx.stroke();
    ctx.strokeStyle = width >= 2 ? '#ffedb6' : '#fff';
    ctx.lineWidth = width;
    ctx.stroke();
  });

  const labels = [];
  each(layers.place, (feature, kind, scale) => {
    const { properties } = feature;
    const name = properties['name:' + lang] || properties.name;
    if (!name || feature.type !== 1) return;
    const p = feature.loadGeometry()[0][0];
    const x = p.x * scale,
      y = p.y * scale;
    const city = kind === 'city';
    ctx.font = city ? 'bold 13px sans-serif' : '11px sans-serif';
    const half = ctx.measureText(name).width / 2;
    if (x < half || x > 256 - half || y < 8 || y > 248) return;
    if (labels.some((l) => Math.abs(l.x - x) < l.half + half + 6 && Math.abs(l.y - y) < 17)) return;
    labels.push({ x, y, half });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffffee';
    ctx.strokeText(name, x, y);
    ctx.fillStyle = city ? '#475e70' : '#718391';
    ctx.fillText(name, x, y);
  });
}

export async function addBasemap(map, lang, signal, unavailable) {
  const template = await tileSource(AbortSignal.any([signal, AbortSignal.timeout(8000)]));
  if (signal.aborted) return;
  const layer = new GridLayer({ maxNativeZoom: 14, keepBuffer: 1, updateWhenIdle: true });
  const pending = new WeakMap();
  layer.createTile = ({ x, y, z }, done) => {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 512;
    const controller = new AbortController();
    pending.set(tile, controller);
    const url = template.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    const timeout = AbortSignal.any([controller.signal, signal, AbortSignal.timeout(10000)]);
    fetch(url, { ...loadOptions, signal: timeout })
      .then(async (response) => {
        if (!response.ok) throw new Error('Map tile unavailable');
        const bytes = await response.arrayBuffer();
        timeout.throwIfAborted();
        draw(tile, bytes, lang);
      })
      .then(() => done(null, tile))
      .catch((error) => {
        if (!controller.signal.aborted && !signal.aborted) done(error, tile);
      });
    return tile;
  };
  layer.on('tileunload', ({ tile }) => pending.get(tile)?.abort());
  layer.on('tileerror', () => unavailable(true));
  layer.on('tileload', () => unavailable(false));
  layer.addTo(map);
}
