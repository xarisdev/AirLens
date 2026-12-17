# AirLens — Air Quality & AQI Monitor

[Русский](README.md) · **English**

[![MIT license](https://img.shields.io/badge/license-MIT-1769c2)](LICENSE)
[![Microsoft Edge](https://img.shields.io/badge/Microsoft_Edge-Manifest_V3-087e83)](extension/manifest.json)

AirLens shows air quality in your chosen city or at a specific monitoring station on the Microsoft Edge toolbar. The icon color reflects the US AQI category. Hover over it for the exact reading or click it to see the forecast for the next six hours.

[Download AirLens 1.1.0](https://raw.githubusercontent.com/xarisdev/AirLens/main/dist/AirLens-1.1.0.zip) · [Privacy](PRIVACY.md) · [Report an issue](https://github.com/xarisdev/AirLens/issues)

<p>
  <img src="docs/city-en.png" width="31%" alt="Choose a city manually or use your location in AirLens">
  <img src="docs/stations-en.png" width="31%" alt="Station map and searchable list in London">
  <img src="docs/report-en.png" width="31%" alt="Air quality index, pollutants and hourly forecast for a London station">
</p>

## Install in Microsoft Edge

1. Download [AirLens-1.1.0.zip](https://raw.githubusercontent.com/xarisdev/AirLens/main/dist/AirLens-1.1.0.zip) and extract it to a folder you plan to keep.
2. Open `edge://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`. If you downloaded the repository source code, select the [`extension/`](extension/) folder.
4. Pin AirLens to the toolbar. Click the icon, enter a city name and click **Search**, or select **Use my location** and confirm the suggested city.
5. Pick a station on the map or from the list. Search by station name or district. A blue circle shows the number of nearby stations. Click it to zoom in. Choose **Citywide** for the city report.

To switch stations later, click the station name or **Citywide** under the city name. Stations without coordinates are available in the list. If the map fails to load, the list still works. If IQAir has no stations in your city, choose **Citywide**.

No build, account or API key is required. You need an internet connection to retrieve readings. Click the city name to switch cities. The **RU / EN** switch saves your language preference.

## What the icon color means

| US AQI        | Color     | Air quality                    |
| ------------- | --------- | ------------------------------ |
| 0–50          | 🟢 Green  | Good                           |
| 51–100        | 🟡 Yellow | Moderate                       |
| 101–150       | 🟠 Orange | Unhealthy for sensitive groups |
| 151–200       | 🔴 Red    | Unhealthy                      |
| 201–300       | 🟣 Purple | Very unhealthy                 |
| 301 and above | Maroon    | Hazardous                      |

A **gray icon** means there is no reading from the last hour. AirLens measures that hour from the IQAir reading's timestamp, keeps the last available report with a warning and retries after five minutes. Monitoring resumes when Edge starts. Click the refresh arrow to request an update manually.

The popup shows the main pollutant, available pollutant concentrations, temperature, humidity, wind speed and an hourly forecast. Times are local to your chosen city. Available readings depend on IQAir coverage. **View on IQAir** opens the page for the selected city or station.

## Permissions and privacy

- **Location** (`geolocation`). Only when you press the location button does AirLens search the bundled GeoNames index for the nearest town within 50 km. AirLens never saves or transmits your device coordinates. It sends the suggested town name to IQAir after you confirm it.
- **Local storage** (`storage`). Your Edge profile stores the city, optional station, language, latest report and refresh state.
- **Background updates** (`alarms`). While Edge is running, the extension retrieves readings even when the popup is closed.
- **Network requests**. AirLens uses `website-api.airvisual.com` for city searches and translated names, and `www.iqair.com` for station lists and air quality reports. While the station picker is open, `tiles.openfreemap.org` provides the map of the area in view. Both providers receive the connection's IP address.

To stop monitoring and clear the report, click the city name and select **Forget city and stop updates**. Your language preference is preserved. [Privacy policy](PRIVACY.md).

## Development

AirLens uses Manifest V3, JavaScript modules, HTML and CSS. To run the checks, install Node.js 22 or later and npm, then run these commands from the repository root.

```sh
npm ci
npm run check
npm run test:edge
```

`npm run check` checks formatting and runs offline tests. `npm run test:edge` requires Microsoft Edge and internet access. It uses a temporary browser profile, simulated coordinates in Moscow and live IQAir pages. Set `EDGE_PATH` to the browser executable if you installed Edge in a custom location.

The extension reads embedded JSON from IQAir's public city and station pages without running their scripts. Changes to the page format or access rules may require an update to the [data module](extension/lib/iqair.js).

Run `npm run build:map` to rebuild the bundled map libraries from the locked dependencies.

To refresh the city index, download [cities1000.zip](https://download.geonames.org/export/dump/cities1000.zip), run `python3 scripts/build-cities.py /path/to/cities1000.zip` and update the retrieval date in [GeoNames.txt](extension/assets/GeoNames.txt).

To build a Partner Center ZIP from the latest commit with `manifest.json` at the archive root, run the following command.

```sh
git archive --format=zip -o AirLens.zip HEAD:extension
```

## License and attributions

The original AirLens code and documentation are available under the [MIT License](LICENSE). Include the copyright and license notices in copies or substantial portions of the software.

- [GeoNames](https://www.geonames.org/) city data is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [source and modifications](extension/assets/GeoNames.txt).
- Maps by [OpenFreeMap](https://openfreemap.org/) with [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). See [bundled library licenses](extension/vendor/LICENSES.txt).
- Manrope is distributed under the [SIL Open Font License 1.1](extension/assets/Manrope-LICENSE.txt).
- AirLens is an independent project. The MIT License does not cover IQAir data or trademarks. Before reusing data or distributing the integration, review the [IQAir terms of use](https://www.iqair.com/legal/terms-conditions), including restrictions on automated access.
