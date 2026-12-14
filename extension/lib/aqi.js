export const HOUR = 3_600_000;
export const levels = [
  { max: 50, color: '#9cd55b', ink: '#244b0c' },
  { max: 100, color: '#ffda56', ink: '#604700' },
  { max: 150, color: '#ff9a52', ink: '#642600' },
  { max: 200, color: '#f66870', ink: '#520912' },
  { max: 300, color: '#9760bb', ink: '#ffffff' },
  { max: Infinity, color: '#922944', ink: '#ffffff' },
];

export function level(aqi) {
  return levels.findIndex(({ max }) => aqi <= max);
}

export function fresh(report, now = Date.now()) {
  return Boolean(report && report.time <= now && now - report.time < HOUR);
}

export function clock(time, timezone, language) {
  return new Intl.DateTimeFormat(language, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: timezone,
  }).format(time);
}
