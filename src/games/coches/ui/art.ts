import type { VehicleKind } from '../config';
import { svg } from '../../../ui/svg';

/** Tamaño de dibujo de cada vehículo (apunta hacia arriba, centrado en 0,0). */
export const ART_SIZE: Record<VehicleKind, { w: number; l: number }> = {
  auto: { w: 28, l: 52 },
  van: { w: 32, l: 66 },
  bus: { w: 32, l: 94 },
  ambulancia: { w: 30, l: 62 },
  bomberos: { w: 32, l: 94 },
};

const LIGHT = 'rgba(255,255,255,';
const ARROW = 'M12 20V5M5.5 11.5L12 5l6.5 6.5';

export const MYSTERY = '#A3A9B4';

/** Asientos de cada vehículo: columnas × filas (igual a su capacidad). */
const SEATS: Record<VehicleKind, [number, number]> = {
  auto: [2, 2],
  van: [2, 4],
  bus: [2, 6],
  ambulancia: [2, 2],
  bomberos: [2, 4],
};

/** Un asiento, en coordenadas del dibujo del vehículo. */
export interface Seat {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Aclara (k > 0) u oscurece (k < 0) un color `#rrggbb`. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/**
 * Dibuja un vehículo descapotable visto desde arriba: capó con la flecha,
 * parabrisas y el interior abierto con sus asientos (vacíos). Devuelve el
 * dibujo, su halo de pista y dónde está cada asiento.
 */
export function drawVehicle(kind: VehicleKind, color: string, mystery = false): { art: SVGGElement; halo: SVGRectElement; seats: Seat[] } {
  if (mystery) color = MYSTERY;
  const { w, l } = ART_SIZE[kind];
  const [cols, rows] = SEATS[kind];
  const art = svg('g', { class: 'art' });
  const x0 = -w / 2;
  const y0 = -l / 2;
  const r = kind === 'auto' ? 10 : kind === 'van' || kind === 'ambulancia' ? 9 : 7;
  const big = kind === 'bus' || kind === 'bomberos';
  const halo = svg('rect', { class: 'halo', x: x0 - 6, y: y0 - 6, width: w + 12, height: l + 12, rx: r + 6 }, art);
  svg('rect', { x: x0 + 2, y: y0 + 3, width: w, height: l, rx: r, fill: 'rgba(0,0,0,.2)' }, art);
  if (big) {
    // Espejos del color del vehículo (con borde claro): se ven también de noche.
    for (const mx of [x0 - 5, -x0 - 1]) {
      svg('rect', { x: mx, y: y0 + 6, width: 6, height: 10, rx: 3, fill: color, stroke: `${LIGHT}.7)`, 'stroke-width': 1.2 }, art);
    }
  }
  svg('rect', { x: x0, y: y0, width: w, height: l, rx: r, fill: color }, art);

  // Capó y parabrisas.
  const hood = kind === 'auto' || kind === 'ambulancia' ? 14 : big ? 10 : 12;
  const front = y0 + hood;
  svg('rect', { x: x0 + 3, y: front, width: w - 6, height: 3.2, rx: 1.6, fill: `${LIGHT}.75)` }, art);
  // Interior abierto, con los asientos.
  const rear = kind === 'bomberos' ? 30 : kind === 'ambulancia' ? 10 : 5;
  const iy = front + 5;
  const ih = l / 2 - rear - iy;
  svg('rect', { x: x0 + 3, y: iy, width: w - 6, height: ih, rx: 5, fill: shade(color, -0.55) }, art);
  const gx = (w - 6) / cols;
  const gy = ih / rows;
  const seats: Seat[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const cx = x0 + 3 + gx * (i + 0.5);
      const cy = iy + gy * (j + 0.5);
      const sw = gx * 0.72;
      const sh = Math.min(gy * 0.82, sw * 1.15);
      const rr = Math.min(sw, sh) * 0.3;
      svg('rect', { x: cx - sw / 2, y: cy - sh / 2, width: sw, height: sh, rx: rr, fill: shade(color, -0.35) }, art);
      svg('rect', { x: cx - sw / 2, y: cy + sh / 2 - sh * 0.28, width: sw, height: sh * 0.28, rx: rr / 2, fill: shade(color, -0.2) }, art);
      seats.push({ x: cx, y: cy, w: sw, h: sh });
    }
  }

  if (kind === 'ambulancia') {
    // Franjas rojas, sirenas adelante y la cruz roja atrás.
    svg('rect', { x: x0, y: iy, width: 2.5, height: ih, fill: '#E5484D' }, art);
    svg('rect', { x: -x0 - 2.5, y: iy, width: 2.5, height: ih, fill: '#E5484D' }, art);
    siren(art, x0 + 9, y0 + 5, '#E5484D', '');
    siren(art, -x0 - 9, y0 + 5, '#4D7BE0', ' alt');
    const ry = l / 2 - rear / 2 - 1;
    svg('rect', { x: -2, y: ry - 5, width: 4, height: 10, rx: 1, fill: '#E5484D' }, art);
    svg('rect', { x: -5, y: ry - 2, width: 10, height: 4, rx: 1, fill: '#E5484D' }, art);
  } else if (kind === 'bomberos') {
    // Barra de luces y escalera en la parte de atrás.
    siren(art, x0 + 9, y0 + 5, '#F2CF4A', '');
    siren(art, -x0 - 9, y0 + 5, '#F2CF4A', ' alt');
    const top = l / 2 - rear + 2;
    const bottom = l / 2 - 3;
    for (const sx of [-7, 7]) svg('line', { x1: sx, y1: top, x2: sx, y2: bottom, stroke: '#E3E6EC', 'stroke-width': 2 }, art);
    for (let y = top + 3; y < bottom; y += 5) svg('line', { x1: -7, y1: y, x2: 7, y2: y, stroke: '#E3E6EC', 'stroke-width': 1.4 }, art);
  }

  // Flecha en el capó.
  const k = (kind === 'auto' || kind === 'ambulancia' ? 10 : 9) / 24;
  svg('path', {
    d: ARROW,
    fill: 'none',
    stroke: kind === 'ambulancia' ? '#E5484D' : '#fff',
    'stroke-width': 3.6,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    transform: `translate(${-12 * k} ${y0 + (hood - 24 * k) / 2}) scale(${k})`,
  }, art);
  if (mystery) {
    // Oculto: interrogación en el centro, el color se descubre al quedar libre.
    const q = svg('text', { x: 0, y: iy + ih / 2 + 8, 'text-anchor': 'middle', class: 'mystery', fill: '#fff' }, art);
    q.textContent = '?';
  }
  return { art, halo, seats };
}

/** Luz de sirena que destella, con su resplandor. */
function siren(g: SVGGElement, x: number, y: number, color: string, alt: string): void {
  svg('circle', { cx: x, cy: y, r: 12, fill: color, class: `siren-glow${alt}` }, g);
  svg('rect', { x: x - 4.5, y: y - 2, width: 9, height: 4, rx: 2, fill: color, stroke: '#fff', 'stroke-width': 0.8, class: `siren${alt}` }, g);
}

/**
 * Pasajero sentado en un asiento, visto desde arriba. `kind` marca a los
 * médicos (cruz roja en la cabeza) y bomberos (casco con franja naranja).
 */
export function drawSeated(color: string, seat: Seat, role?: 'medico' | 'bombero'): SVGGElement {
  const g = svg('g', { class: 'seated' });
  const hr = Math.min(seat.w, seat.h) * 0.33;
  const { x, y } = seat;
  svg('ellipse', { cx: x, cy: y + hr * 0.5, rx: seat.w * 0.46, ry: hr * 0.85, fill: shade(color, 0.15), stroke: '#fff', 'stroke-width': 0.8 }, g);
  svg('circle', { cx: x, cy: y - hr * 0.35, r: hr, fill: shade(color, 0.3), stroke: '#fff', 'stroke-width': 0.8 }, g);
  headMark(g, x, y - hr * 0.35, hr, role);
  return g;
}

/** Cruz roja (médico) o franja naranja de casco (bombero) sobre la cabeza. */
export function headMark(g: SVGGElement, x: number, y: number, r: number, role?: string): void {
  if (role === 'medico') {
    const a = r * 0.36;
    const b = r * 1.25;
    svg('rect', { x: x - a / 2, y: y - b / 2, width: a, height: b, rx: a * 0.2, fill: '#E5484D' }, g);
    svg('rect', { x: x - b / 2, y: y - a / 2, width: b, height: a, rx: a * 0.2, fill: '#E5484D' }, g);
  } else if (role === 'bombero') {
    svg('rect', { x: x - r * 0.98, y: y - r * 0.32, width: r * 1.96, height: r * 0.64, rx: r * 0.3, fill: '#FF9F2E' }, g);
  }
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
