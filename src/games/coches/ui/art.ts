import type { VehicleKind } from '../config';
import { svg } from './svg';

/** Tamaño de dibujo de cada vehículo (apunta hacia arriba, centrado en 0,0). */
export const ART_SIZE: Record<VehicleKind, { w: number; l: number }> = {
  auto: { w: 28, l: 52 },
  van: { w: 32, l: 66 },
  bus: { w: 32, l: 94 },
  ambulancia: { w: 30, l: 62 },
  bomberos: { w: 32, l: 94 },
};

const DARK = 'rgba(28,32,48,';
const LIGHT = 'rgba(255,255,255,';
const ARROW = 'M12 20V5M5.5 11.5L12 5l6.5 6.5';

/**
 * Dibuja un vehículo visto desde arriba: auto descapotable, van ancha
 * o bus con espejos. Devuelve el grupo con el dibujo y su halo de pista.
 */
export const MYSTERY = '#A3A9B4';

export function drawVehicle(kind: VehicleKind, color: string, mystery = false): { art: SVGGElement; halo: SVGRectElement } {
  if (mystery) color = MYSTERY;
  const { w, l } = ART_SIZE[kind];
  const art = svg('g', { class: 'art' });
  const x0 = -w / 2;
  const y0 = -l / 2;
  const r = kind === 'auto' ? 10 : kind === 'van' || kind === 'ambulancia' ? 9 : 7;
  const halo = svg('rect', { class: 'halo', x: x0 - 6, y: y0 - 6, width: w + 12, height: l + 12, rx: r + 6 }, art);
  svg('rect', { x: x0 + 2, y: y0 + 3, width: w, height: l, rx: r, fill: 'rgba(0,0,0,.16)' }, art);
  if (kind === 'bus' || kind === 'bomberos') {
    // Espejos del color del bus (con borde claro): se ven también de noche.
    for (const mx of [x0 - 5, -x0 - 1]) {
      svg('rect', { x: mx, y: y0 + 6, width: 6, height: 10, rx: 3, fill: color, stroke: `${LIGHT}.7)`, 'stroke-width': 1.2 }, art);
    }
  }
  svg('rect', { x: x0, y: y0, width: w, height: l, rx: r, fill: color }, art);

  if (kind === 'ambulancia') {
    // Parabrisas, franja roja a los lados, cruz roja en el techo y luces.
    svg('rect', { x: x0 + 3, y: y0 + 6, width: w - 6, height: 9, rx: 4, fill: `${DARK}.5)` }, art);
    svg('rect', { x: x0, y: y0 + 18, width: 3.5, height: l - 24, fill: '#E5484D' }, art);
    svg('rect', { x: -x0 - 3.5, y: y0 + 18, width: 3.5, height: l - 24, fill: '#E5484D' }, art);
    svg('rect', { x: -3, y: 2, width: 6, height: 18, rx: 1, fill: '#E5484D' }, art);
    svg('rect', { x: -9, y: 8, width: 18, height: 6, rx: 1, fill: '#E5484D' }, art);
    svg('rect', { x: x0 + 5, y: y0 + 16, width: 9, height: 4, rx: 2, fill: '#E5484D', class: 'siren' }, art);
    svg('rect', { x: -x0 - 14, y: y0 + 16, width: 9, height: 4, rx: 2, fill: '#4D7BE0', class: 'siren alt' }, art);
  } else if (kind === 'bomberos') {
    // Cabina, luces y escalera sobre el techo.
    svg('rect', { x: x0 + 3, y: y0 + 4, width: w - 6, height: 10, rx: 3, fill: `${DARK}.5)` }, art);
    svg('rect', { x: x0 + 4, y: y0 + 16, width: w - 8, height: 4, rx: 2, fill: '#F2CF4A', class: 'siren' }, art);
    const top = y0 + 26;
    const bottom = l / 2 - 22;
    for (const sx of [-7, 7]) svg('line', { x1: sx, y1: top, x2: sx, y2: bottom, stroke: '#E3E6EC', 'stroke-width': 2.4 }, art);
    for (let y = top + 4; y < bottom; y += 7) svg('line', { x1: -7, y1: y, x2: 7, y2: y, stroke: '#E3E6EC', 'stroke-width': 1.6 }, art);
    svg('rect', { x: x0, y: y0 + 24, width: w, height: 2, fill: `${LIGHT}.5)` }, art);
  } else if (kind === 'auto') {
    svg('rect', { x: x0 + 4, y: y0 + 16, width: w - 8, height: 5, rx: 2.5, fill: `${DARK}.45)` }, art);
    svg('rect', { x: x0 + 4, y: y0 + 22, width: w - 8, height: l - 30, rx: 5, fill: `${DARK}.22)` }, art);
    svg('rect', { x: x0 + 6, y: y0 + 24, width: 7, height: 8, rx: 3, fill: `${LIGHT}.6)` }, art);
    svg('rect', { x: -x0 - 13, y: y0 + 24, width: 7, height: 8, rx: 3, fill: `${LIGHT}.6)` }, art);
    svg('rect', { x: x0 + 6, y: y0 + 35, width: w - 12, height: 7, rx: 3, fill: `${LIGHT}.45)` }, art);
  } else if (kind === 'van') {
    svg('rect', { x: x0 + 3, y: y0 + 7, width: w - 6, height: 10, rx: 4, fill: `${DARK}.42)` }, art);
    svg('rect', { x: x0 + 3, y: y0 + 20, width: w - 6, height: l - 24, rx: 4, fill: `${LIGHT}.2)` }, art);
    svg('rect', { x: x0 + 7, y: y0 + 23, width: 2, height: l - 30, fill: `${DARK}.16)` }, art);
    svg('rect', { x: -x0 - 9, y: y0 + 23, width: 2, height: l - 30, fill: `${DARK}.16)` }, art);
  } else {
    svg('rect', { x: x0 + 3, y: y0 + 4, width: w - 6, height: 8, rx: 3, fill: `${DARK}.45)` }, art);
    for (const sx of [x0 + 5, -x0 - 5]) {
      svg('line', { x1: sx, y1: y0 + 16, x2: sx, y2: l / 2 - 6, stroke: `${DARK}.35)`, 'stroke-width': 4, 'stroke-dasharray': '9 3' }, art);
    }
    svg('rect', { x: x0 + 10, y: y0 + 20, width: w - 20, height: 12, rx: 3, fill: `${LIGHT}.3)` }, art);
  }

  if (kind === 'ambulancia' || kind === 'bomberos') {
    // Flecha pequeña donde no tapa el dibujo.
    const ay = kind === "ambulancia" ? y0 + 21 : l / 2 - 19;
    svg('path', { d: ARROW, fill: 'none', stroke: kind === 'ambulancia' ? '#E5484D' : '#fff', 'stroke-width': 3.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(-6 ${ay}) scale(${12 / 24})` }, art);
    return { art, halo };
  }
  const size = kind === 'auto' ? 12 : 16;
  const top = kind === 'auto' ? 2 : kind === 'van' ? 34 : 52;
  svg(
    'path',
    {
      d: ARROW,
      fill: 'none',
      stroke: '#fff',
      'stroke-width': 3.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      transform: `translate(${-size / 2} ${y0 + top}) scale(${size / 24})`,
    },
    art,
  );
  if (mystery) {
    // Oculto: interrogación en el centro, el color se descubre al quedar libre.
    const q = svg('text', { x: 0, y: kind === 'auto' ? 12 : 8, 'text-anchor': 'middle', class: 'mystery', fill: '#fff' }, art);
    q.textContent = '?';
  }
  return { art, halo };
}

/** Persona vista desde arriba (hombros, cabeza y manos), mirando hacia arriba. */
export function drawPerson(color: string): SVGGElement {
  const g = svg('g', { class: 'art' });
  svg('circle', { cx: -4.5, cy: -3.5, r: 2, fill: color }, g);
  svg('circle', { cx: 4.5, cy: -3.5, r: 2, fill: color }, g);
  svg('circle', { cx: -4.5, cy: -3.5, r: 2, fill: 'rgba(0,0,0,.22)' }, g);
  svg('circle', { cx: 4.5, cy: -3.5, r: 2, fill: 'rgba(0,0,0,.22)' }, g);
  svg('ellipse', { cx: 1, cy: 2, rx: 6.5, ry: 4, fill: 'rgba(0,0,0,.16)' }, g);
  svg('ellipse', { cx: 0, cy: 0.5, rx: 6.5, ry: 4, fill: color }, g);
  svg('circle', { cx: 0, cy: -1.5, r: 3.5, fill: color }, g);
  svg('circle', { cx: 0, cy: -1.5, r: 3.5, fill: 'rgba(0,0,0,.2)' }, g);
  return g;
}
