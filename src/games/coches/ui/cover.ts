import { COLORS } from '../config';
import { drawPerson, drawVehicle } from './art';
import { svg } from '../../../ui/svg';

const hex = (id: string) => COLORS.find((c) => c.id === id)!.hex;

/** Ilustración de Coches para la portada: fila, huecos y aparcamiento. */
export function cochesCover(): SVGSVGElement {
  const root = svg('svg', { viewBox: '0 0 320 168', class: 'cover', 'aria-hidden': 'true' });
  svg('rect', { width: 320, height: 168, fill: 'var(--cover-ground)' }, root);
  // Calle con huecos.
  svg('rect', { y: 58, width: 320, height: 42, fill: 'var(--cover-road)' }, root);
  for (let i = 0; i < 5; i++) {
    svg('rect', { x: -9, y: -17, width: 18, height: 34, rx: 4, fill: 'none', stroke: 'var(--cover-line)', 'stroke-width': 1.4, 'stroke-dasharray': '3 3', transform: `translate(${112 + i * 26} 79) rotate(18)` }, root);
  }
  const park = (kind: 'auto' | 'van' | 'bus', color: string, x: number, y: number, angle: number, s: number) => {
    const g = svg('g', { transform: `translate(${x} ${y}) rotate(${angle}) scale(${s})` }, root);
    g.appendChild(drawVehicle(kind, hex(color)).art);
  };
  park('auto', 'coral', 112, 79, 18, 0.55);
  park('van', 'azul', 138, 79, 18, 0.5);
  // Fila de personas saliendo hacia la calle.
  const queue = ['coral', 'coral', 'amarillo', 'verde', 'verde', 'azul', 'azul', 'amarillo', 'coral', 'verde', 'azul', 'azul'];
  queue.forEach((c, i) => {
    const x = 40 + i * 16;
    const g = svg('g', { transform: `translate(${x} 40) rotate(${i === 0 ? 180 : 270}) scale(1.05)` }, root);
    g.appendChild(drawPerson(hex(c)));
  });
  // Aparcamiento.
  svg('rect', { x: 14, y: 106, width: 292, height: 56, rx: 12, fill: 'var(--cover-lot)' }, root);
  park('bus', 'verde', 62, 134, 90, 0.5);
  park('auto', 'amarillo', 120, 134, 0, 0.62);
  park('van', 'coral', 162, 134, 270, 0.55);
  park('auto', 'azul', 210, 134, 45, 0.62);
  park('van', 'amarillo', 262, 134, 90, 0.55);
  return root;
}
