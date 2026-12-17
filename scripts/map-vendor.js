// The popup only loads bundled code. Regenerate after updating dependencies.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const dir = 'extension/vendor';
await mkdir(dir, { recursive: true });
await build({
  stdin: {
    contents: `export {map, GridLayer, layerGroup, divIcon, marker, latLngBounds, control} from "leaflet";
      export {VectorTile} from "@mapbox/vector-tile";
      export {PbfReader} from "pbf";`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  outfile: dir + '/map.js',
  minify: true,
  legalComments: 'inline',
});
await build({
  entryPoints: ['node_modules/leaflet/dist/leaflet.css'],
  bundle: true,
  outfile: dir + '/leaflet.css',
  loader: { '.png': 'dataurl' },
  minify: true,
});
const notices = [];
for (const pkg of ['leaflet', '@mapbox/vector-tile', '@mapbox/point-geometry', 'pbf']) {
  const license = pkg === '@mapbox/vector-tile' ? 'LICENSE.txt' : 'LICENSE';
  notices.push(pkg + '\n' + (await readFile('node_modules/' + pkg + '/' + license, 'utf8')).trim());
}
await writeFile(dir + '/LICENSES.txt', notices.join('\n\n').replace(/[ \t\r]+$/gm, '') + '\n');
