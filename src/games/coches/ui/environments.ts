import type { SceneryId } from '../config';
import { LAYOUT } from './layout';
import { svg } from './svg';

/** Colores comunes a todos los ambientes (calle, aparcamiento, textos). */
interface Base {
  ground: string;
  road: string;
  curb: string;
  laneMark: string;
  bay: string;
  lot: string;
  lotEdge: string;
  lotLine: string;
  label: string;
  shadow: string;
  lamp: string;
  glow: string;
}

type Palette = Base & Record<string, string>;

interface Environment {
  name: string;
  day: Palette;
  night: Palette;
  draw(g: SVGGElement, p: Palette): void;
}

const { width: W, streetTop, sourceBottom, lot, lanes, laneY } = LAYOUT;

const rect = (g: Element, x: number, y: number, w: number, h: number, fill: string, extra: Record<string, string | number> = {}) =>
  svg('rect', { x, y, width: w, height: h, fill, ...extra }, g);
const circle = (g: Element, cx: number, cy: number, r: number, fill: string) => svg('circle', { cx, cy, r, fill }, g);

function tree(g: Element, p: Palette, cx: number, cy: number, r: number) {
  circle(g, cx + 2, cy + 3, r, p.shadow);
  circle(g, cx, cy, r, p.tree);
  circle(g, cx - r * 0.2, cy - r * 0.25, r * 0.45, p.treeIn);
}

function lamp(g: Element, p: Palette, x: number, y: number) {
  circle(g, x, y, 32, p.glow);
  circle(g, x, y, 4.5, p.lamp);
}

function bench(g: Element, p: Palette, x: number, y: number, w = 30) {
  rect(g, x + 1, y + 2, w, 8, p.shadow, { rx: 2 });
  rect(g, x, y, w, 8, p.bench, { rx: 2 });
  rect(g, x, y, w, 2.5, p.benchBack, { rx: 1 });
}

/** Calle y aparcamiento: iguales en todos los ambientes, con sus colores. */
function drawStreetAndLot(g: SVGGElement, p: Palette) {
  rect(g, 0, streetTop, W, LAYOUT.height - streetTop, p.road);
  rect(g, 0, streetTop, W, 4, p.curb);
  // Marcas del carril de llegada y de los carriles del aparcamiento.
  const dash = { stroke: p.laneMark, 'stroke-width': 2, 'stroke-dasharray': '10 10', 'stroke-linecap': 'round', fill: 'none' };
  svg('path', { d: `M0 ${laneY + 12}H${W}`, ...dash }, g);
  svg('path', { d: `M${lanes.left} ${laneY + 30}V${lanes.bottom}H${lanes.right}V${laneY + 30}`, ...dash, 'stroke-dasharray': '6 12' }, g);
  rect(g, lot.x - 6, lot.y - 6, lot.w + 12, lot.h + 12, p.lot, { rx: 16, stroke: p.lotEdge, 'stroke-width': 2 });
}

const NIGHT_COMMON = {
  road: '#23272E',
  curb: '#363C47',
  laneMark: 'rgba(255,255,255,.09)',
  bay: 'rgba(255,255,255,.32)',
  lot: '#2A2F38',
  lotEdge: 'rgba(255,255,255,.07)',
  lotLine: 'rgba(255,255,255,.05)',
  label: '#EEF0F4',
  shadow: 'rgba(0,0,0,.18)',
  lamp: '#F3D49B',
  glow: 'rgba(255,214,140,.14)',
};

const DAY_COMMON = {
  road: '#D6DAE0',
  curb: '#C4CAD3',
  laneMark: 'rgba(255,255,255,.9)',
  bay: 'rgba(255,255,255,.95)',
  lot: '#E9ECE6',
  lotEdge: 'rgba(40,50,60,.07)',
  lotLine: 'rgba(40,50,60,.06)',
  label: '#2E3440',
  shadow: 'rgba(0,0,0,.08)',
  lamp: '#AEB5C1',
  glow: 'rgba(255,214,140,0)',
};

/** Calle con tiendas: la gente sale del mercado. */
const CALLE: Environment = {
  name: 'Calle',
  day: {
    ...DAY_COMMON,
    ground: '#ECE8DF',
    tile: 'rgba(80,70,50,.06)',
    roofs: '#F2C7B6,#C7E2D1,#D6CEEE,#F3DFB2,#C9DAEC',
    roofEdge: 'rgba(0,0,0,.07)',
    roofDetail: 'rgba(255,255,255,.6)',
    market: '#F6D3A8',
    awning: '#FFFFFF',
    awningColor: '#EF8C7A',
    door: '#8B6F5A',
    sign: '#FFFFFF',
    signText: '#B65E4C',
    tree: '#B9D8AC',
    treeIn: '#A6CB98',
    bench: '#D2BA98',
    benchBack: '#BFA37C',
    planter: '#D9CBB3',
    flowers: '#F39A9A,#F5CF5E,#C3A2EE,#F5AE74',
    fruit: '#F28C6A,#F5CF5E,#8CCB78',
    crate: '#DDBB8B',
  },
  night: {
    ...NIGHT_COMMON,
    ground: '#2C313A',
    tile: 'rgba(255,255,255,.035)',
    roofs: '#4C3B3B,#33463D,#3E3A50,#4B4535,#36434F',
    roofEdge: 'rgba(0,0,0,.25)',
    roofDetail: 'rgba(255,214,140,.55)',
    market: '#5A4634',
    awning: '#3A3F48',
    awningColor: '#8A4E45',
    door: '#F3D49B',
    sign: '#3A3F48',
    signText: '#F3D49B',
    tree: '#2C3D34',
    treeIn: '#35493D',
    bench: '#4A4036',
    benchBack: '#3D342B',
    planter: '#3A3F48',
    flowers: '#8A5A5A,#8C7A45,#6E5C8A,#8A6A4A',
    fruit: '#8A5A45,#8C7A45,#4F6E45',
    crate: '#5A4B3A',
  },
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    const pattern = svg('pattern', { id: 'tiles', width: 24, height: 24, patternUnits: 'userSpaceOnUse' }, g);
    svg('path', { d: 'M24 0H0V24', fill: 'none', stroke: p.tile, 'stroke-width': 1 }, pattern);
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, 'url(#tiles)');

    // Mercado (a la izquierda, con su toldo y la puerta por donde sale la gente).
    rect(g, 0, -6, 120, 42, p.market);
    rect(g, 0, 32, 120, 4, p.roofEdge);
    rect(g, 52, 6, 62, 16, p.sign, { rx: 5 });
    svg('text', { x: 83, y: 18, 'text-anchor': 'middle', fill: p.signText, class: 'sign' }, g).textContent = 'MERCADO';
    for (let x = 0; x < 120; x += 12) rect(g, x, 36, 12, 9, x % 24 === 0 ? p.awningColor : p.awning);
    rect(g, 20, 32, 24, 14, p.door, { rx: 3 });
    // Puestos de fruta bajo el toldo.
    const fruit = p.fruit.split(',');
    [62, 88].forEach((x, i) => {
      rect(g, x, 47, 22, 11, p.crate, { rx: 2 });
      for (let k = 0; k < 4; k++) circle(g, x + 4 + k * 5, 52.5, 2.3, fruit[(i + k) % fruit.length]);
    });

    const roofs = p.roofs.split(',');
    let x = 120;
    [74, 96, 100].forEach((w, i) => {
      rect(g, x, -6, w, 50, roofs[i % roofs.length]);
      rect(g, x, 40, w, 4, p.roofEdge);
      rect(g, x + 10, 6, 16, 10, p.roofDetail, { rx: 3 });
      rect(g, x + w - 30, 18, 18, 16, p.roofDetail, { rx: 4 });
      x += w;
    });

    // Árboles, bancos y jardineras junto a la calle.
    tree(g, p, 22, 176, 18);
    bench(g, p, 58, 186);
    lamp(g, p, 150, 174);
    rect(g, 226, 166, 80, 20, p.planter, { rx: 8 });
    const flowers = p.flowers.split(',');
    for (let i = 0; i < 9; i++) circle(g, 234 + i * 8, 176, 3, flowers[i % flowers.length]);
    tree(g, p, 360, 178, 18);
    lamp(g, p, 330, 196);

    drawStreetAndLot(g, p);
  },
};

/** Muelle: la gente baja del ferry. */
const MUELLE: Environment = {
  name: 'Muelle',
  day: {
    ...DAY_COMMON,
    road: '#E2D9C8',
    curb: '#D4C5AA',
    ground: '#E9D9BE',
    water: '#CBE6EF',
    wave: '#B6DBE7',
    ferry: '#FFFFFF',
    ferryStripe: '#F3C6B2',
    ferryDeck: '#F5EEE5',
    window: 'rgba(90,130,170,.35)',
    chimney: '#E98A70',
    boat: '#FFFFFF',
    sail: '#F2E9DA',
    buoy: '#F27A6A',
    woodLine: '#DCC7A6',
    edge: '#CDB48C',
    bollard: '#8E8170',
    crate: '#DDBB8B',
    crateLine: '#C9A270',
    rope: '#C9A97C',
    kiosk: '#F6CFA0',
    kioskStripe: '#FFFFFF',
    tree: '#B9D8AC',
    treeIn: '#A6CB98',
    bench: '#D2BA98',
    benchBack: '#BFA37C',
  },
  night: {
    ...NIGHT_COMMON,
    road: '#2A2724',
    curb: '#3A342D',
    lot: '#2E2A26',
    ground: '#3B342C',
    water: '#1C2A39',
    wave: '#253A4D',
    ferry: '#D3D9E2',
    ferryStripe: '#97665B',
    ferryDeck: '#AEB5C1',
    window: 'rgba(255,214,140,.8)',
    chimney: '#A05E50',
    boat: '#B7BDC8',
    sail: '#8E97A5',
    buoy: '#B85A50',
    woodLine: '#332D26',
    edge: '#2A251F',
    bollard: '#1E1B18',
    crate: '#5A4B3A',
    crateLine: '#4A3D2F',
    rope: '#7A6A55',
    kiosk: '#6B5638',
    kioskStripe: '#4A3D2F',
    tree: '#2C3D34',
    treeIn: '#35493D',
    bench: '#4A4036',
    benchBack: '#3D342B',
  },
  draw(g, p) {
    rect(g, 0, 0, W, sourceBottom + 4, p.water);
    for (const [x, y, w] of [[160, 10, 30], [200, 32, 40], [262, 14, 26], [318, 38, 34], [360, 8, 22]]) rect(g, x, y, w, 4, p.wave, { rx: 2 });
    // Ferry atracado a la izquierda, con la rampa por donde baja la gente.
    svg('path', { d: 'M-10 0H118Q146 0 146 20Q146 40 118 40H-10Z', fill: p.ferry }, g);
    svg('path', { d: 'M-10 6H112Q134 6 134 20Q134 34 112 34H-10Z', fill: p.ferryStripe }, g);
    svg('path', { d: 'M-10 10H108Q126 10 126 20Q126 30 108 30H-10Z', fill: p.ferryDeck }, g);
    rect(g, 56, 13, 50, 14, p.ferry, { rx: 5 });
    for (let i = 0; i < 5; i++) rect(g, 60 + i * 9, 17.5, 6, 5, p.window, { rx: 1.5 });
    circle(g, 118, 20, 6, p.chimney);
    rect(g, 22, 32, 20, 20, p.woodLine, { rx: 2 });
    for (let y = 36; y < 52; y += 5) rect(g, 22, y, 20, 1.5, p.edge);
    // Barquito y boyas.
    svg('path', { d: 'M296 18H342Q356 18 356 28Q356 38 342 38H296Z', fill: p.boat }, g);
    rect(g, 314, 22, 20, 12, p.sail, { rx: 3 });
    circle(g, 236, 22, 5, p.buoy);
    circle(g, 276, 42, 4, p.buoy);

    // Muelle de tablones.
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, p.ground);
    for (let x = 22; x < W; x += 24) rect(g, x, sourceBottom, 2, streetTop - sourceBottom, p.woodLine);
    rect(g, 0, sourceBottom, W, 4, p.edge);
    for (const x of [64, 170, 240, 330]) {
      circle(g, x + 1, sourceBottom + 3, 5, p.shadow);
      circle(g, x, sourceBottom + 1, 5, p.bollard);
    }
    // Cajas, cuerda, kiosco y farolas.
    for (const [x, y] of [[14, 160], [38, 168], [20, 182]]) {
      rect(g, x + 2, y + 3, 20, 20, p.shadow, { rx: 3 });
      rect(g, x, y, 20, 20, p.crate, { rx: 3, stroke: p.crateLine, 'stroke-width': 3 });
    }
    svg('circle', { cx: 96, cy: 184, r: 9, fill: 'none', stroke: p.rope, 'stroke-width': 4 }, g);
    lamp(g, p, 148, 168);
    const kiosk = svg('g', {}, g);
    rect(kiosk, 302, 163, 46, 36, p.shadow, { rx: 8 });
    rect(kiosk, 300, 160, 46, 36, p.kiosk, { rx: 8 });
    for (let x = 306; x < 344; x += 12) rect(kiosk, x, 160, 6, 36, p.kioskStripe);
    bench(g, p, 232, 184);
    lamp(g, p, 372, 196);

    drawStreetAndLot(g, p);
  },
};

/** Plaza con fuente: la gente sale del edificio del reloj. */
const PLAZA: Environment = {
  name: 'Plaza',
  day: {
    ...DAY_COMMON,
    road: '#E1DBD0',
    curb: '#CEC6B8',
    ground: '#EFE9DE',
    paveLine: 'rgba(150,120,80,.06)',
    building: '#E5DFEC',
    buildingEdge: 'rgba(0,0,0,.06)',
    buildingDetail: 'rgba(255,255,255,.7)',
    tower: '#F0CBB8',
    clock: '#FFFFFF',
    hands: '#B07A62',
    door: '#B59A86',
    rim: '#D9CDBA',
    water: '#BBDDEA',
    waterIn: '#D5EDF5',
    bed: '#D2E5C4',
    bedEdge: '#C3DAB3',
    flowers: '#F39A9A,#F5CF5E,#C3A2EE,#F5AE74',
    tree: '#B9D8AC',
    treeIn: '#A6CB98',
    bench: '#D2BA98',
    benchBack: '#BFA37C',
  },
  night: {
    ...NIGHT_COMMON,
    ground: '#292D35',
    paveLine: 'rgba(255,255,255,.03)',
    building: '#30333D',
    buildingEdge: 'rgba(0,0,0,.25)',
    buildingDetail: 'rgba(255,214,140,.35)',
    tower: '#3B3646',
    clock: '#F3D49B',
    hands: '#3B3646',
    door: '#F3D49B',
    rim: '#3C424E',
    water: '#203849',
    waterIn: '#2A4A60',
    bed: '#26352C',
    bedEdge: '#2E3F35',
    flowers: '#8A5A5A,#8C7A45,#6E5C8A,#8A6A4A',
    tree: '#2C3D34',
    treeIn: '#35493D',
    bench: '#4A4036',
    benchBack: '#3D342B',
  },
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    const pattern = svg('pattern', { id: 'pave', width: 20, height: 20, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, g);
    rect(pattern, 0, 0, 10, 10, p.paveLine);
    rect(pattern, 10, 10, 10, 10, p.paveLine);
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, 'url(#pave)');

    // Edificio con torre del reloj; la gente sale por la puerta de la izquierda.
    rect(g, 0, 0, W, 38, p.building);
    rect(g, 0, 34, W, 4, p.buildingEdge);
    for (const x of [64, 236]) for (let i = 0; i < 5; i++) rect(g, x + i * 20, 9, 10, 16, p.buildingDetail, { rx: 3 });
    rect(g, 168, -8, 56, 54, p.tower, { rx: 12 });
    circle(g, 196, 18, 13, p.clock);
    svg('path', { d: 'M196 18V10M196 18L202 22', stroke: p.hands, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
    rect(g, 20, 28, 24, 18, p.door, { rx: 4 });

    // Fuente, jardín, árboles y bancos.
    circle(g, 96, 176, 26, p.rim);
    circle(g, 96, 176, 21, p.water);
    circle(g, 96, 176, 10, p.waterIn);
    circle(g, 96, 176, 4, p.rim);
    tree(g, p, 22, 172, 16);
    lamp(g, p, 152, 192);
    rect(g, 226, 160, 74, 38, p.bed, { rx: 14, stroke: p.bedEdge, 'stroke-width': 3 });
    const flowers = p.flowers.split(',');
    let k = 0;
    for (let y = 170; y < 194; y += 10) for (let x = 236; x < 294; x += 11) circle(g, x, y, 3, flowers[k++ % flowers.length]);
    tree(g, p, 354, 176, 20);
    lamp(g, p, 322, 198);

    drawStreetAndLot(g, p);
  },
};

export const ENVIRONMENTS: Record<SceneryId, Environment> = { calle: CALLE, muelle: MUELLE, plaza: PLAZA };

/** Dibuja el ambiente y devuelve sus colores (para huecos y textos). */
export function drawEnvironment(g: SVGGElement, id: SceneryId, night: boolean): Palette {
  const env = ENVIRONMENTS[id];
  const palette = night ? env.night : env.day;
  env.draw(g, palette);
  return palette;
}
