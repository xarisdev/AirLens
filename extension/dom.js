export const $ = (selector) => document.querySelector(selector);
export function element(tag, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
export function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}
