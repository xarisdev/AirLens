import { clock, fresh, level, levels } from './lib/aqi.js';
import { cityLabel, strings } from './lib/i18n.js';
import { reportUrl } from './lib/iqair.js';
import { $, element, icon } from './dom.js';

const formulas = { pm25: 'PM2.5', pm10: 'PM10', o3: 'O₃', no2: 'NO₂', so2: 'SO₂', co: 'CO' };

function colorize(node, aqi) {
  const { color, ink } = levels[level(aqi)];
  node.style.setProperty('--color', color);
  node.style.setProperty('--ink', ink);
}

function renderReading({ aqi, main }, t) {
  const category = level(aqi);
  colorize($('#hero'), aqi);
  $('.score b').textContent = aqi;
  const heading = $('.summary h1');
  heading.textContent = t.levels[category];
  heading.classList.toggle('long', heading.textContent.length > 15);
  const label = $('.summary p');
  label.replaceChildren();
  if (main) label.append(t.main, element('b', formulas[main] ?? main));
  $('#mouth').setAttribute(
    'd',
    ['M19 39Q32 55 45 39', 'M21 42H43', 'M20 46Q32 32 44 46'][Math.min(category, 2)],
  );
  $('#scale').replaceChildren(
    ...levels.map(({ color }, i) => {
      const step = element('div');
      step.style.setProperty('--shade', color);
      step.classList.toggle('active', i === category);
      return step;
    }),
  );
}

function weather(report, t) {
  const values = [
    ['temp', t.temperature, report.temperature, '°C'],
    ['drop', t.humidity, report.humidity, '%'],
    ['wind', t.wind, report.wind, ' ' + t.speed],
  ];
  return values
    .filter(([, , value]) => Number.isFinite(value))
    .map(([symbol, title, value, unit]) => {
      const item = element('span');
      item.append(icon(symbol), value + unit);
      item.title = title;
      return item;
    });
}

function pollutant({ name, value, unit, aqi }, lang) {
  const item = element('div', formulas[name] ?? name);
  item.className = 'pollutant';
  if (Number.isFinite(aqi)) {
    item.style.setProperty('--shade', levels[level(aqi)].color);
    item.title = 'AQI ' + aqi;
  }
  const concentration = element('p');
  const units = lang === 'ru' && unit === 'µg/m³' ? 'мкг/м³' : unit;
  concentration.append(element('b', value.toLocaleString(lang)), units ?? '');
  item.append(concentration);
  return item;
}

export function renderDashboard({ city, station, translation, report, failed }, lang, retry) {
  const t = strings[lang];
  const { name, country } = cityLabel(city, translation, lang);
  $('#city b').textContent = name;
  $('#city').title = [name, country].join(', ');
  $('#city').setAttribute('aria-label', t.switchCity + ', ' + name);
  const source = station?.name ?? t.wholeCity;
  $('#change-station span').textContent = source;
  $('#change-station').title = t.changeStation + ' · ' + source;
  $('#change-station').setAttribute('aria-label', t.changeStation + ', ' + source);
  $('#details').href = reportUrl(city, station, lang);
  const status = $('#status');
  const warning = report && !fresh(report) ? t.stale : failed ? t.error : '';
  status.textContent = warning || (report ? '' : t.loading);
  if (warning) {
    const button = element('button', t.retry);
    button.onclick = retry;
    status.append(button);
  }
  $('article').hidden = !report;
  $('time').textContent = '';
  if (!report) return;
  const localTime = (time) => clock(time, report.timezone, lang);
  const date = new Date(report.time);
  const stamp = fresh(report)
    ? localTime(report.time)
    : date.toLocaleString(lang, {
        timeZone: report.timezone,
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });
  $('time').textContent = (report.estimated ? t.estimate : t.last) + ' · ' + stamp;
  $('time').dateTime = date.toISOString();
  $('time').title = report.timezone;
  renderReading(report, t);
  $('#weather').replaceChildren(...weather(report, t));
  $('#chemistry').hidden = report.pollutants.length === 0;
  $('#pollutants').replaceChildren(...report.pollutants.map((item) => pollutant(item, lang)));
  const forecast = report.forecast.filter((item) => item.time > Date.now());
  $('#prediction').hidden = !forecast.length;
  $('#forecast').replaceChildren(
    ...forecast.map(({ time, aqi }) => {
      const item = element('div', localTime(time));
      colorize(item, aqi);
      item.append(element('b', aqi));
      return item;
    }),
  );
}
