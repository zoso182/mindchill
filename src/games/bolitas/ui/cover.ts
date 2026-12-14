import { svg } from '../../../ui/svg';
import { drawBall, sparkle } from './art';

/** Ilustración de Bolitas para la portada: lámpara, estante y tubos. */
export function bolitasCover(): SVGSVGElement {
  const root = svg('svg', { viewBox: '0 0 320 168', class: 'cover', 'aria-hidden': 'true' });
  const wall = svg('linearGradient', { id: 'cover-bol-wall', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('defs', {}, root));
  svg('stop', { offset: 0, 'stop-color': '#35435A' }, wall);
  svg('stop', { offset: 1, 'stop-color': '#27303F' }, wall);
  const g = svg('g', {}, root);
  svg('rect', { width: 320, height: 168, fill: 'url(#cover-bol-wall)' }, g);
  svg('circle', { cx: 36, cy: 28, r: 18, fill: '#fff', 'fill-opacity': 0.04 }, g);
  svg('circle', { cx: 286, cy: 46, r: 24, fill: '#fff', 'fill-opacity': 0.04 }, g);
  svg('path', { d: 'M160 0 V16', stroke: '#1b1f26', 'stroke-width': 2 }, g);
  svg('path', { d: 'M146 28 L154 16 H166 L174 28Z', fill: '#F2CF4A' }, g);
  svg('rect', { x: 28, y: 132, width: 264, height: 16, rx: 7, fill: '#8A6A5C' }, g);
  svg('rect', { x: 28, y: 132, width: 264, height: 4, rx: 2, fill: '#A98776' }, g);
  const tubes: number[][] = [[0, 0, 0, 0], [3, 1, 3], [1, 1, 3], [1], []];
  tubes.forEach((balls, i) => {
    const x = 48 + i * 48;
    const w = 36;
    const h = 92;
    const y = 46;
    const done = balls.length === 4 && balls.every((b) => b === balls[0]);
    const d = `M${x} ${y} V${y + h - w / 2} A${w / 2} ${w / 2} 0 0 0 ${x + w} ${y + h - w / 2} V${y}`;
    svg('path', { d: `${d}Z`, fill: '#fff', 'fill-opacity': 0.09 }, g);
    svg('path', { d, fill: 'none', stroke: done ? '#EF6B6B' : '#fff', 'stroke-opacity': done ? 0.95 : 0.42, 'stroke-width': done ? 2.5 : 2, 'stroke-linecap': 'round' }, g);
    balls.forEach((color, slot) => drawBall(g, x + w / 2, y + h - 12 - slot * 20, 9, color));
    if (done) {
      svg('rect', { x: x - 3, y: y - 7, width: w + 6, height: 8, rx: 4, fill: '#EF6B6B' }, g);
      sparkle(g, x + w + 2, y - 10, 5, 0.9);
    }
  });
  return root;
}
