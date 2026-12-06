import type { ObstacleKind } from '../config';
import { svg } from './svg';

/**
 * Obstáculos fijos del aparcamiento, vistos desde arriba. Se dibujan en un
 * rectángulo de `w` × `h` (en unidades de la escena) con esquina en 0,0.
 * Colores apagados y neutros: no se confunden con los pasajeros ni los coches.
 */
export function drawObstacle(kind: ObstacleKind, w: number, h: number): SVGGElement {
  const g = svg('g', { class: `obstacle obstacle-${kind}` });
  const pad = Math.min(w, h) * 0.08;
  // Base: una zona acordonada.
  svg('rect', { x: pad, y: pad, width: w - pad * 2, height: h - pad * 2, rx: 8, fill: 'rgba(255,255,255,.06)', stroke: 'rgba(255,255,255,.22)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, g);
  if (kind === 'obras') drawWorks(g, w, h);
  else if (kind === 'marcha') drawMarch(g, w, h);
  else drawFire(g, w, h);
  return g;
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
  for (const cx of [long * 0.18, long * 0.5, long * 0.82]) {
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

/** Marcha: gente con pancartas. */
function drawMarch(g: SVGGElement, w: number, h: number) {
  const tones = ['#C9B8A6', '#8E97A6', '#B7A99A', '#9AA3B0', '#D2C5B4', '#7F8896', '#BFB2A3'];
  const spots = [
    [0.25, 0.3], [0.5, 0.24], [0.75, 0.3], [0.2, 0.58], [0.45, 0.55], [0.7, 0.6], [0.32, 0.82], [0.6, 0.82], [0.85, 0.8],
  ];
  const s = Math.min(w, h) / 80;
  spots.forEach(([fx, fy], i) => {
    const x = w * fx;
    const y = h * fy;
    const c = tones[i % tones.length];
    const p = svg('g', { transform: `translate(${x} ${y}) scale(${s * 1.25})` }, g);
    svg('ellipse', { cx: 1, cy: 2, rx: 7, ry: 4.5, fill: 'rgba(0,0,0,.25)' }, p);
    svg('ellipse', { cx: 0, cy: 0.5, rx: 7, ry: 4.5, fill: c }, p);
    svg('circle', { cx: 0, cy: -1.5, r: 3.8, fill: c }, p);
    svg('circle', { cx: 0, cy: -1.5, r: 3.8, fill: 'rgba(0,0,0,.18)' }, p);
  });
  // Pancartas (desde arriba: rectángulos blancos con texto simulado).
  const sign = (x: number, y: number, angle: number) => {
    const sg = svg('g', { transform: `translate(${x} ${y}) rotate(${angle}) scale(${s})` }, g);
    svg('rect', { x: -15, y: -7, width: 30, height: 14, rx: 2, fill: 'rgba(0,0,0,.3)', transform: 'translate(1.5 2)' }, sg);
    svg('rect', { x: -15, y: -7, width: 30, height: 14, rx: 2, fill: '#F4F1EA' }, sg);
    svg('rect', { x: -10, y: -3, width: 20, height: 2.5, rx: 1, fill: '#EF6B6B' }, sg);
    svg('rect', { x: -8, y: 1.5, width: 16, height: 2, rx: 1, fill: '#8E97A6' }, sg);
  };
  sign(w * 0.38, h * 0.38, -8);
  sign(w * 0.68, h * 0.7, 10);
  // Megáfono.
  svg('path', { d: `M${w * 0.16} ${h * 0.82}l${8 * s} ${-4 * s}v${8 * s}z`, fill: '#F2CF4A' }, g);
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
