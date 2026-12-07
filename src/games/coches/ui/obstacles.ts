import type { ObstacleKind } from '../config';
import type { Dir } from '../logic/types';
import { svg } from '../../../ui/svg';

const TURN: Record<string, number> = { N: 0, E: 90, S: 180, W: 270 };

/**
 * Obstáculos fijos del aparcamiento, vistos desde arriba. Se dibujan en un
 * rectángulo de `w` × `h` (en unidades de la escena) con esquina en 0,0.
 * Colores apagados y neutros: no se confunden con los pasajeros ni los coches.
 */
export function drawObstacle(kind: ObstacleKind, w: number, h: number, arrow: Dir, cell: number): SVGGElement {
  const g = svg('g', { class: `obstacle obstacle-${kind}` });
  const pad = Math.min(w, h) * 0.08;
  // Base: una zona acordonada.
  svg('rect', { x: pad, y: pad, width: w - pad * 2, height: h - pad * 2, rx: 8, fill: 'rgba(255,255,255,.06)', stroke: 'rgba(255,255,255,.22)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, g);
  if (kind === 'obras' || kind === 'obra-larga') drawWorks(g, w, h);
  else if (kind === 'marcha') drawMarch(g, w, h);
  else if (kind === 'gran-marcha') drawBigMarch(g, w, h);
  else drawFire(g, w, h);
  detour(g, w, h, arrow, cell);
  return g;
}

/** Cartel de desvío: flecha blanca sobre fondo naranja, hacia donde se va. Pequeño: manda el obstáculo. */
function detour(g: SVGGElement, w: number, h: number, arrow: Dir, cell: number) {
  const size = Math.max(13, cell * 0.36);
  // En el borde del lado hacia el que desvía.
  const off = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[arrow as 'N'] ?? [0, 0];
  const cx = w / 2 + off[0] * (w / 2 - size * 0.45);
  const cy = h / 2 + off[1] * (h / 2 - size * 0.45);
  const s = svg('g', { class: 'detour', transform: `translate(${cx} ${cy}) rotate(${TURN[arrow] ?? 0})` }, g);
  const r = size / 2;
  svg('rect', { x: -r + 1.5, y: -r + 2, width: size, height: size, rx: size * 0.22, fill: 'rgba(0,0,0,.35)' }, s);
  svg('rect', { x: -r, y: -r, width: size, height: size, rx: size * 0.22, fill: '#F39A4A', stroke: '#FFF4E6', 'stroke-width': 1.5 }, s);
  const k = size / 24;
  svg('path', { d: 'M12 19V6M6.5 11.5L12 6l5.5 5.5', transform: `translate(${-12 * k} ${-12 * k}) scale(${k})`, fill: 'none', stroke: '#fff', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
}

/** Obras: valla a rayas y conos. */
function drawWorks(g: SVGGElement, w: number, h: number) {
  const vertical = h > w;
  const long = vertical ? h : w;
  const short = vertical ? w : h;
  const inner = svg('g', { transform: vertical ? `translate(${w} 0) rotate(90)` : '' }, g);
  // Valla con rayas naranja y blanco.
  const bx = long * 0.12;
  const bw = long * 0.76;
  const by = short * 0.4;
  const bh = short * 0.2;
  const defsId = `stripes-${Math.round(long)}-${Math.round(short)}`;
  const defs = svg('defs', {}, inner);
  const pat = svg('pattern', { id: defsId, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svg('rect', { width: 8, height: 8, fill: '#F39A4A' }, pat);
  svg('rect', { width: 4, height: 8, fill: '#F4F1EA' }, pat);
  svg('rect', { x: bx + 1, y: by + 2, width: bw, height: bh, rx: 2, fill: 'rgba(0,0,0,.3)' }, inner);
  svg('rect', { x: bx, y: by, width: bw, height: bh, rx: 2, fill: `url(#${defsId})` }, inner);
  // Conos a los lados (vistos desde arriba: círculos concéntricos).
  const cones = Math.max(3, Math.round(long / short) + 1);
  for (let c = 0; c < cones; c++) {
    const cx = long * (0.18 + (0.64 * c) / (cones - 1));
    const cy = short * 0.78;
    const r = short * 0.13;
    svg('rect', { x: cx - r * 1.2, y: cy - r * 1.2, width: r * 2.4, height: r * 2.4, rx: 2, fill: '#3A3F48' }, inner);
    svg('circle', { cx, cy, r, fill: '#F39A4A' }, inner);
    svg('circle', { cx, cy, r: r * 0.55, fill: '#F4F1EA' }, inner);
    svg('circle', { cx, cy, r: r * 0.25, fill: '#F39A4A' }, inner);
  }
  // Luz de aviso.
  svg('circle', { cx: long * 0.5, cy: short * 0.2, r: short * 0.14, fill: 'rgba(242,207,74,.25)' }, inner);
  svg('circle', { cx: long * 0.5, cy: short * 0.2, r: short * 0.06, fill: '#F2CF4A', class: 'blink' }, inner);
}

/** Marcha: una persona con el puño en alto y un cartel de protesta. */
function drawMarch(g: SVGGElement, w: number, h: number) {
  const s = Math.min(w, h) / 80;
  protester(g, w * 0.27, h * 0.58, s, '#8E97A6');
  sign(g, w * 0.66, h * 0.42, s, 6, '¡#$%&!');
}

/**
 * Gran marcha (3×2): tres personas, dos con el puño en alto, y dos carteles.
 * Siempre de pie (sin girar el dibujo), a lo largo del lado largo.
 */
function drawBigMarch(g: SVGGElement, w: number, h: number) {
  const s = Math.min(w, h) / 112;
  const across = w >= h;
  const at = (t: number, side: number): [number, number] => (across ? [w * t, h * side] : [w * side, h * t]);
  const shirts = ['#8E97A6', '#7F8B9C', '#9AA2AE'];
  [1 / 6, 1 / 2, 5 / 6].forEach((t, i) => {
    const [x, y] = at(t, across ? 0.68 : 0.3);
    protester(g, x, y, s, shirts[i], i !== 1);
  });
  [[1 / 4, '¡#$%&!', -5], [3 / 4, '¡¡@#!!', 7]].forEach(([t, text, rot]) => {
    const [x, y] = at(t as number, across ? 0.3 : 0.72);
    sign(g, x, y, s, rot as number, text as string);
  });
}

/** Persona de frente (pictograma); con `fist`, el puño en alto. */
function protester(g: SVGGElement, x: number, y: number, s: number, shirt: string, fist = true) {
  const p = svg('g', { transform: `translate(${x} ${y}) scale(${s})` }, g);
  const skin = '#C9B8A6';
  svg('ellipse', { cx: 2, cy: 25, rx: 13, ry: 4, fill: 'rgba(0,0,0,.25)' }, p);
  svg('rect', { x: -8, y: 0, width: 16, height: 22, rx: 7, fill: shirt }, p);
  svg('circle', { cx: 0, cy: -8, r: 7, fill: skin }, p);
  if (fist) {
    svg('path', { d: 'M6 4L13 -12', stroke: shirt, 'stroke-width': 6, 'stroke-linecap': 'round' }, p);
    svg('circle', { cx: 14, cy: -15, r: 4.6, fill: skin }, p);
  } else {
    svg('path', { d: 'M6 5L12 16', stroke: shirt, 'stroke-width': 6, 'stroke-linecap': 'round' }, p);
  }
  svg('path', { d: 'M-6 5L-12 16', stroke: shirt, 'stroke-width': 6, 'stroke-linecap': 'round' }, p);
}

/** Cartel de protesta en un palo. */
function sign(g: SVGGElement, x: number, y: number, s: number, rot: number, text: string) {
  const c = svg('g', { transform: `translate(${x} ${y}) rotate(${rot}) scale(${s})` }, g);
  svg('rect', { x: -1.5, y: 8, width: 3, height: 26, fill: '#A8774E' }, c);
  svg('rect', { x: -23, y: -14, width: 48, height: 26, rx: 3, fill: 'rgba(0,0,0,.3)', transform: 'translate(2 2)' }, c);
  svg('rect', { x: -24, y: -15, width: 48, height: 26, rx: 3, fill: '#F4F1EA' }, c);
  const t = svg('text', { x: 0, y: 3, 'text-anchor': 'middle', fill: '#E5484D', class: 'protest' }, c);
  t.textContent = text;
}

/** Incendio: fuego en un contenedor, con un extintor y cinta de aviso. */
function drawFire(g: SVGGElement, w: number, h: number) {
  const s = Math.min(w, h) / 80;
  const cx = w / 2;
  const cy = h / 2;
  // Resplandor.
  svg('circle', { cx, cy, r: 30 * s, fill: 'rgba(255,122,69,.18)', class: 'glow-pulse' }, g);
  // Contenedor quemado.
  svg('rect', { x: cx - 18 * s, y: cy - 12 * s, width: 36 * s, height: 24 * s, rx: 4 * s, fill: '#2A2D33', stroke: '#4A4F5C', 'stroke-width': 2 }, g);
  // Llamas.
  const flame = (x: number, y: number, r: number, color: string) =>
    svg('path', { d: `M${x} ${y - r * 1.4}C${x + r} ${y - r * 0.4} ${x + r * 0.9} ${y + r * 0.8} ${x} ${y + r}C${x - r * 0.9} ${y + r * 0.8} ${x - r} ${y - r * 0.4} ${x} ${y - r * 1.4}z`, fill: color, class: 'flicker' }, g);
  flame(cx - 7 * s, cy + 1 * s, 9 * s, '#FF7A45');
  flame(cx + 6 * s, cy, 11 * s, '#FF7A45');
  flame(cx + 6 * s, cy + 2 * s, 6.5 * s, '#F2CF4A');
  flame(cx - 7 * s, cy + 3 * s, 5 * s, '#F2CF4A');
  // Humo.
  for (const [dx, dy, r] of [[-14, -24, 7], [2, -28, 9], [16, -22, 6]]) {
    svg('circle', { cx: cx + dx * s, cy: cy + dy * s, r: r * s, fill: 'rgba(200,205,215,.22)' }, g);
  }
  // Extintor rojo.
  svg('rect', { x: w * 0.12, y: h * 0.7, width: 7 * s, height: 14 * s, rx: 3 * s, fill: '#E8564E' }, g);
  svg('rect', { x: w * 0.12 + 1.5 * s, y: h * 0.7 - 3 * s, width: 4 * s, height: 4 * s, rx: 1, fill: '#3A3F48' }, g);
  // Cinta de aviso.
  svg('path', { d: `M${w * 0.1} ${h * 0.12}L${w * 0.9} ${h * 0.12}`, stroke: '#F2CF4A', 'stroke-width': 3 * s, 'stroke-dasharray': `${6 * s} ${4 * s}` }, g);
  svg('path', { d: `M${w * 0.1} ${h * 0.9}L${w * 0.9} ${h * 0.9}`, stroke: '#F2CF4A', 'stroke-width': 3 * s, 'stroke-dasharray': `${6 * s} ${4 * s}` }, g);
}
