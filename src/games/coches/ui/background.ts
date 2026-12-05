import { svg } from './svg';

/** Medidas de la escena (coordenadas del dibujo, no píxeles de pantalla). */
export const SCENE = {
  width: 390,
  height: 770,
  /** Calle con los huecos de espera. */
  streetTop: 236,
  streetBottom: 326,
  /** Aparcamiento. */
  lot: { x: 12, y: 336, w: 366, h: 428, pad: 8 },
};

export interface Theme {
  side: string;
  tile: string;
  roofs: string[];
  roofEdge: string;
  roofDetail: string;
  awning: string;
  grass: string;
  tree: string;
  treeIn: string;
  lamp: string;
  glow: string;
  road: string;
  curb: string;
  zebra: string;
  bay: string;
  lot: string;
  lotEdge: string;
  lotLine: string;
  label: string;
  labelText: string;
}

export const DAY: Theme = {
  side: '#ECE8DF',
  tile: 'rgba(80,70,50,.06)',
  roofs: ['#F2C7B6', '#C7E2D1', '#D6CEEE', '#F3DFB2', '#C9DAEC'],
  roofEdge: 'rgba(0,0,0,.07)',
  roofDetail: 'rgba(255,255,255,.6)',
  awning: '#FFFFFF',
  grass: '#D3E6C7',
  tree: '#B9D8AC',
  treeIn: '#A6CB98',
  lamp: '#AEB5C1',
  glow: 'rgba(255,214,140,0)',
  road: '#D6DAE0',
  curb: '#C4CAD3',
  zebra: 'rgba(255,255,255,.85)',
  bay: 'rgba(255,255,255,.95)',
  lot: '#E7EAE5',
  lotEdge: 'rgba(40,50,60,.07)',
  lotLine: 'rgba(40,50,60,.05)',
  label: '#2E3440',
  labelText: '#FFFFFF',
};

export const NIGHT: Theme = {
  side: '#2C313A',
  tile: 'rgba(255,255,255,.035)',
  roofs: ['#4C3B3B', '#33463D', '#3E3A50', '#4B4535', '#36434F'],
  roofEdge: 'rgba(0,0,0,.25)',
  roofDetail: 'rgba(255,214,140,.55)',
  awning: '#3A3F48',
  grass: '#2A3830',
  tree: '#2C3D34',
  treeIn: '#35493D',
  lamp: '#F3D49B',
  glow: 'rgba(255,214,140,.14)',
  road: '#23272E',
  curb: '#363C47',
  zebra: 'rgba(255,255,255,.12)',
  bay: 'rgba(255,255,255,.3)',
  lot: '#252A32',
  lotEdge: 'rgba(255,255,255,.06)',
  lotLine: 'rgba(255,255,255,.035)',
  label: '#EEF0F4',
  labelText: '#1E222A',
};

/** Fondo "Calle de ciudad": tejados, acera, árboles, farolas y calle. */
export function drawCity(parent: SVGGElement, t: Theme): void {
  const { width, streetTop, streetBottom } = SCENE;
  svg('rect', { x: 0, y: 0, width, height: streetTop, fill: t.side }, parent);

  const pattern = svg('pattern', { id: 'tiles', width: 24, height: 24, patternUnits: 'userSpaceOnUse' }, parent);
  svg('path', { d: 'M24 0H0V24', fill: 'none', stroke: t.tile, 'stroke-width': 1 }, pattern);
  svg('rect', { x: 0, y: 62, width, height: streetTop - 62, fill: 'url(#tiles)' }, parent);

  const widths = [82, 64, 96, 70, 78];
  let x = 0;
  widths.forEach((w, i) => {
    const roof = t.roofs[i % t.roofs.length];
    svg('rect', { x, y: -6, width: w, height: 62, fill: roof }, parent);
    svg('rect', { x, y: 51, width: w, height: 5, fill: t.roofEdge }, parent);
    svg('rect', { x: x + 10, y: 8, width: 16, height: 11, rx: 3, fill: t.roofDetail }, parent);
    svg('rect', { x: x + w - 30, y: 26, width: 18, height: 18, rx: 4, fill: t.roofDetail }, parent);
    if (i === 1 || i === 3) {
      const stripes = svg('g', {}, parent);
      for (let sx = x + 8; sx < x + w - 8; sx += 16) {
        svg('rect', { x: sx, y: 56, width: Math.min(8, x + w - 8 - sx), height: 9, fill: roof }, stripes);
        svg('rect', { x: sx + 8, y: 56, width: Math.max(0, Math.min(8, x + w - 16 - sx)), height: 9, fill: t.awning }, stripes);
      }
    }
    x += w;
  });

  svg('rect', { x: -14, y: 74, width: 26, height: 140, rx: 13, fill: t.grass }, parent);
  svg('rect', { x: width - 12, y: 74, width: 26, height: 112, rx: 13, fill: t.grass }, parent);
  for (const [cx, cy, r] of [[6, 96, 19], [8, 176, 16], [386, 94, 18], [382, 150, 15]] as const) {
    svg('circle', { cx: cx + 2, cy: cy + 3, r, fill: 'rgba(0,0,0,.08)' }, parent);
    svg('circle', { cx, cy, r, fill: t.tree }, parent);
    svg('circle', { cx: cx - r * 0.2, cy: cy - r * 0.25, r: r * 0.45, fill: t.treeIn }, parent);
  }
  for (const [lx, ly] of [[28, 70], [362, 70], [362, 226]] as const) {
    svg('circle', { cx: lx, cy: ly, r: 34, fill: t.glow }, parent);
    svg('circle', { cx: lx, cy: ly, r: 4, fill: t.lamp }, parent);
  }

  svg('rect', { x: 0, y: streetTop, width, height: streetBottom - streetTop + 12, fill: t.road }, parent);
  svg('rect', { x: 0, y: streetTop, width, height: 4, fill: t.curb }, parent);
  for (let zy = streetTop + 8; zy < streetBottom; zy += 14) {
    svg('rect', { x: 0, y: zy, width: 20, height: 7, fill: t.zebra }, parent);
    svg('rect', { x: width - 20, y: zy, width: 20, height: 7, fill: t.zebra }, parent);
  }
}
