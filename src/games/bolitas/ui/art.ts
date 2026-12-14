import { svg } from '../../../ui/svg';
import { BALLS } from '../config';

export const ballHex = (color: number): string => BALLS[color]?.hex ?? '#B4BCCE';
export const ballName = (color: number): string => BALLS[color]?.name ?? 'Bolita';

/** Mezcla un color hacia blanco o hacia negro. */
export function mix(hex: string, t: number, to: 'w' | 'k'): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const target = to === 'w' ? 255 : 0;
  const channel = (shift: number) => {
    const value = (n >> shift) & 255;
    return Math.round(value + (target - value) * t);
  };
  return `#${[channel(16), channel(8), channel(0)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function sparkle(parent: SVGElement, cx: number, cy: number, s: number, opacity: number): void {
  svg(
    'path',
    {
      d: `M${cx} ${cy - s} Q${cx} ${cy} ${cx + s} ${cy} Q${cx} ${cy} ${cx} ${cy + s} Q${cx} ${cy} ${cx - s} ${cy} Q${cx} ${cy} ${cx} ${cy - s}Z`,
      fill: '#fff',
      'fill-opacity': opacity,
      class: 'bol-spark',
    },
    parent,
  );
}

/** Bolita. Si `hidden`, es el «?» gris de un tubo tapado. */
export function drawBall(parent: SVGElement, cx: number, cy: number, r: number, color: number, hidden = false): SVGGElement {
  const g = svg('g', { class: 'bol-ball' }, parent);
  svg('circle', { cx: cx + 1.4, cy: cy + 2.2, r, fill: '#000', 'fill-opacity': hidden ? 0.18 : 0.25 }, g);
  if (hidden) {
    svg('circle', { cx, cy, r, fill: '#8E97A6', stroke: '#F2F5F8', 'stroke-width': 1.6 }, g);
    const text = svg('text', {
      x: cx,
      y: cy + r * 0.38,
      'text-anchor': 'middle',
      'font-family': 'DM Sans Variable, sans-serif',
      'font-weight': 800,
      'font-size': r * 1.15,
      fill: '#fff',
      'fill-opacity': 0.9,
    }, g);
    text.textContent = '?';
    return g;
  }
  const hex = ballHex(color);
  // El grafito claro lleva borde blanco: si no, se confunde con la pared.
  const pale = hex === '#B4BCCE';
  svg('circle', {
    cx, cy, r, fill: hex,
    stroke: pale ? '#F7F8FB' : mix(hex, 0.28, 'k'),
    'stroke-width': pale ? 2 : 1.5,
  }, g);
  svg('path', {
    d: `M${cx - r * 0.62} ${cy - r * 0.12} A${r * 0.66} ${r * 0.66} 0 0 1 ${cx - r * 0.1} ${cy - r * 0.62}`,
    fill: 'none', stroke: '#fff', 'stroke-opacity': 0.55,
    'stroke-width': Math.max(2, r * 0.16), 'stroke-linecap': 'round',
  }, g);
  svg('circle', { cx: cx + r * 0.36, cy: cy + r * 0.4, r: r * 0.2, fill: mix(hex, 0.22, 'k'), 'fill-opacity': 0.35 }, g);
  return g;
}

export function drawLock(parent: SVGElement, cx: number, cy: number, key: number): void {
  const hex = ballHex(key);
  svg('path', {
    d: `M${cx - 4.2} ${cy - 1} v-2.8 a4.2 4.2 0 0 1 8.4 0 v2.8`,
    fill: 'none', stroke: '#E9EDF3', 'stroke-width': 2.4, 'stroke-linecap': 'round',
  }, parent);
  svg('rect', { x: cx - 7, y: cy - 1, width: 14, height: 11, rx: 3.2, fill: hex, stroke: mix(hex, 0.35, 'k'), 'stroke-width': 1.3 }, parent);
  svg('circle', { cx, cy: cy + 4.5, r: 1.7, fill: mix(hex, 0.55, 'k') }, parent);
}
