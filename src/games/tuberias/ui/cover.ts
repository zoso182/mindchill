import { svg } from '../../../ui/svg';
import { bowl, bush, daisy, drawObject, el, flower, pipe, pump, R_, WATER } from './art';

/** Ilustración de Tuberías para la portada: bomba, tuberías y el plato del gato. */
export function tuberiasCover(): SVGSVGElement {
  const root = svg('svg', { viewBox: '0 0 320 168', class: 'cover', 'aria-hidden': 'true' });
  const g = el('g', {}, root);
  el('rect', { width: 320, height: 168, fill: '#6B4D49' }, g);
  for (let r = 0; r < 3; r++)
    for (let c = -1; c < 8; c++) el('rect', { x: c * 48 + (r % 2 ? 24 : 0) + 2, y: r * 20 + 2, width: 44, height: 17, rx: 4, fill: (r + c) % 3 ? '#7A5853' : '#74534E' }, g);
  el('path', { d: 'M0 56 Q30 49 60 56 T120 56 T180 56 T240 56 T300 56 T340 56 V70 H0Z', fill: '#7BA35E' }, g);
  el('rect', { y: 66, width: 320, height: 102, fill: '#7A5652' }, g);
  bush(g, 296, 44, 1.2);
  flower(g, 282, 30, 10);
  // Tablero de 6 × 2 casillas.
  const c = 38;
  const bx = 34;
  const by = 74;
  R_(g, bx - 8, by - 8, c * 6 + 16, c * 2 + 16, 16, '#5E4340');
  for (let y = 0; y < 2; y++) for (let x = 0; x < 6; x++) el('rect', { x: bx + x * c + 2, y: by + y * c + 2, width: c - 4, height: c - 4, rx: 7, fill: '#4E3836' }, g);
  const [blue] = WATER.azul;
  // Tramo desde la bomba hasta el tablero.
  el('path', { d: `M${bx + c / 2} 52 V${by + 2}`, stroke: '#B9B6C3', 'stroke-width': 12 }, g);
  el('path', { d: `M${bx + c / 2} 52 V${by + 2}`, stroke: blue, 'stroke-width': 7.5 }, g);
  pump(el('g', { transform: `translate(${bx + c / 2} 32)` }, g), 0.8, 'azul');
  const pieces: [number, number, string, boolean][] = [
    [0, 0, 'NS', true],
    [0, 1, 'NE', true],
    [1, 1, 'EW', true],
    [2, 1, 'WN', true],
    [2, 0, 'SE', true],
    [3, 0, 'WS', false],
    [3, 1, 'EW', false],
    [5, 1, 'EW', false],
    [5, 0, 'NE', false],
  ];
  for (const [x, y, l, wet] of pieces) pipe(el('g', { transform: `translate(${bx + (x + 0.5) * c} ${by + (y + 0.5) * c})` }, g), l, c / 2, wet ? 'azul' : null);
  drawObject(el('g', { transform: `translate(${bx + 4.5 * c} ${by + 0.5 * c})` }, g), 'setas', c / 60, '#7A5242');
  drawObject(el('g', { transform: `translate(${bx + 1.5 * c} ${by + 0.5 * c})` }, g), 'piedra', c / 60, '#7A5242');
  // El plato del gato espera a la derecha.
  el('path', { d: `M${bx + 6 * c - 4} ${by + 1.5 * c} H${bx + 6 * c + 22}`, stroke: '#B9B6C3', 'stroke-width': 12 }, g);
  bowl(el('g', { transform: `translate(${bx + 6 * c + 30} ${by + 1.5 * c + 4})` }, g), 0.75, false, 'azul', false);
  daisy(g, 300, 160, 6);
  daisy(g, 14, 156, 5.5);
  return root;
}
