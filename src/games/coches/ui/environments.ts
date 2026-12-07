import type { SceneryId } from '../config';
import { LAYOUT } from './layout';
import { svg } from '../../../ui/svg';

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

// ——— Ambientes nuevos: la noche se calcula a partir del día ———

const NIGHT_BASE = '#1E232C';

/** Oscurece un color para la versión de noche (mezcla con azul noche). */
function dim(color: string, keep = 0.32): string {
  if (color.startsWith('rgba')) return color.replace(/,\s*([\d.]+)\)$/, (_, a) => `,${(Number(a) * 0.45).toFixed(2)})`);
  if (!color.startsWith('#')) return color;
  const c = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const mix = [0, 1, 2].map((i) => Math.round(c(color, i) * keep + c(NIGHT_BASE, i) * (1 - keep)));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Noche a partir del día: colores comunes de noche, el resto oscurecido, y luces que brillan. */
function nightOf(day: Palette, lights: Record<string, string> = {}): Palette {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(day)) {
    // Listas tipo "#aaa,#bbb" se oscurecen una a una.
    out[k] = v.startsWith('#') ? v.split(',').map((x) => dim(x)).join(',') : dim(v);
  }
  return { ...out, ...NIGHT_COMMON, ...lights } as Palette;
}

function label(g: Element, x: number, y: number, w: number, bg: string, color: string, text: string) {
  rect(g, x, y, w, 15, bg, { rx: 4 });
  svg('text', { x: x + w / 2, y: y + 11, 'text-anchor': 'middle', fill: color, class: 'sign' }, g).textContent = text;
}

function suitcase(g: Element, p: Palette, x: number, y: number, w: number, h: number, color: string) {
  rect(g, x + 1.5, y + 2, w, h, p.shadow, { rx: 3 });
  rect(g, x, y, w, h, color, { rx: 3 });
  rect(g, x + w / 2 - 4, y - 3, 8, 4, 'none', { rx: 2, stroke: color, 'stroke-width': 1.6 });
}

/** Aeropuerto: la gente sale por la puerta de llegadas. */
const AEROPUERTO_DAY: Palette = {
  ...DAY_COMMON,
  ground: '#E9ECEF',
  tile: 'rgba(60,80,100,.07)',
  glass: '#CFE3EE',
  mullion: '#B3CCDB',
  roofEdge: '#A9BFCC',
  door: '#8FB4C9',
  sign: '#2E3440',
  signText: '#F5C542',
  plane: '#FFFFFF',
  planeLine: '#C9D3DC',
  tail: '#4D7BE0',
  tower: '#DDE3EA',
  towerTop: '#9DB7C7',
  board: '#2E3440',
  boardLine: '#F5C542',
  cart: '#AEB5C1',
  bags: '#EF6B6B,#4D7BE0,#F2CF4A,#52B879,#9370DB',
  tree: '#B9D8AC',
  treeIn: '#A6CB98',
  pot: '#D9D2C5',
};
const AEROPUERTO: Environment = {
  name: 'Aeropuerto',
  day: AEROPUERTO_DAY,
  night: nightOf(AEROPUERTO_DAY, { ground: '#2A2F37', tile: 'rgba(255,255,255,.035)', glass: '#35506A', door: '#F3D49B', signText: '#F5C542', sign: '#14171D', board: '#14171D', boardLine: '#F5C542', towerTop: '#F3D49B' }),
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    const pattern = svg('pattern', { id: 'big-tiles', width: 36, height: 36, patternUnits: 'userSpaceOnUse' }, g);
    svg('path', { d: 'M36 0H0V36', fill: 'none', stroke: p.tile, 'stroke-width': 1.5 }, pattern);
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, 'url(#big-tiles)');
    // Terminal acristalada con la puerta de llegadas.
    rect(g, 0, -4, 210, 42, p.glass);
    for (let x = 8; x < 210; x += 14) rect(g, x, -4, 2, 42, p.mullion);
    rect(g, 0, 36, 210, 5, p.roofEdge);
    rect(g, 18, 28, 28, 18, p.door, { rx: 3 });
    rect(g, 31, 28, 2, 18, p.mullion);
    label(g, 58, 8, 76, p.sign, p.signText, 'LLEGADAS');
    // Avión y torre de control.
    const plane = svg('g', { transform: 'translate(276 20)' }, g);
    svg('path', { d: 'M-46 0Q-46 -6 -38 -6H36Q46 -6 48 0Q46 6 36 6H-38Q-46 6 -46 0Z', fill: p.plane, stroke: p.planeLine, 'stroke-width': 1 }, plane);
    svg('path', { d: 'M-4 -6L-16 -30H-6L14 -6ZM-4 6L-16 30H-6L14 6Z', fill: p.plane, stroke: p.planeLine, 'stroke-width': 1 }, plane);
    svg('path', { d: 'M-40 -4L-48 -14H-42L-32 -4ZM-40 4L-48 14H-42L-32 4Z', fill: p.tail }, plane);
    circle(g, 370, 16, 15, p.tower);
    circle(g, 370, 16, 9, p.towerTop);
    // Carrito con maletas, panel de vuelos y plantas.
    const bags = p.bags.split(',');
    rect(g, 12, 168, 58, 28, p.cart, { rx: 4 });
    [[16, 158, 16, 18], [34, 154, 14, 22], [50, 160, 16, 16]].forEach(([x, y, w, h], i) => suitcase(g, p, x, y, w, h, bags[i]));
    suitcase(g, p, 96, 180, 14, 18, bags[3]);
    suitcase(g, p, 116, 184, 18, 14, bags[4]);
    lamp(g, p, 156, 196);
    rect(g, 228, 160, 84, 30, p.board, { rx: 5 });
    for (let i = 0; i < 3; i++) rect(g, 236, 166 + i * 7, i === 1 ? 52 : 66, 3, p.boardLine, { rx: 1.5, opacity: 0.85 });
    circle(g, 352, 180, 16, p.pot);
    tree(g, p, 352, 178, 13);

    drawStreetAndLot(g, p);
  },
};

/** Terminal de buses interprovincial: la gente sale de la sala de espera. */
const TERMINAL_DAY: Palette = {
  ...DAY_COMMON,
  ground: '#E6E3DC',
  stripe: '#F2CF4A',
  building: '#F0D9C4',
  buildingEdge: 'rgba(0,0,0,.08)',
  window: 'rgba(255,255,255,.65)',
  door: '#9C7B62',
  sign: '#2E3440',
  signText: '#FFFFFF',
  platform: '#D2D6DC',
  bus: '#FFFFFF',
  busStripe: '#2FA8A2',
  busWindow: '#9FC4D8',
  booth: '#2FA8A2',
  boothWindow: '#D5EDF5',
  bench: '#C9B08F',
  benchBack: '#B39773',
  bags: '#EF6B6B,#4D7BE0,#F39A4A',
  pole: '#8A919C',
  stop: '#2FA8A2',
};
const TERMINAL: Environment = {
  name: 'Terminal de buses',
  day: TERMINAL_DAY,
  night: nightOf(TERMINAL_DAY, { ground: '#2C2F34', tile: 'rgba(255,255,255,.035)', window: 'rgba(255,214,140,.7)', door: '#F3D49B', busWindow: '#F3D49B', boothWindow: '#F3D49B', signText: '#F3D49B', sign: '#14171D', stripe: '#8C7A45' }),
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    // Sala de espera con su puerta.
    rect(g, 0, -4, 150, 44, p.building);
    rect(g, 0, 36, 150, 4, p.buildingEdge);
    for (let x = 60; x < 140; x += 20) rect(g, x, 24, 12, 8, p.window, { rx: 2 });
    rect(g, 18, 28, 28, 18, p.door, { rx: 3 });
    label(g, 56, 6, 78, p.sign, p.signText, 'TERMINAL');
    // Andén con un bus interprovincial aparcado.
    rect(g, 150, -4, 240, 52, p.platform);
    for (let x = 160; x < W; x += 40) rect(g, x, 42, 20, 4, p.stripe);
    const bus = svg('g', {}, g);
    rect(bus, 170, 10, 208, 26, 'rgba(0,0,0,.08)', { rx: 8 });
    rect(bus, 168, 7, 208, 26, p.bus, { rx: 8 });
    rect(bus, 168, 22, 208, 5, p.busStripe);
    for (let x = 182; x < 360; x += 18) rect(bus, x, 11, 13, 8, p.busWindow, { rx: 2 });
    rect(bus, 360, 9, 12, 22, p.busWindow, { rx: 3 });
    // Línea amarilla del andén, boletería, bancos y maletas.
    rect(g, 0, sourceBottom, W, 3, p.stripe);
    rect(g, 14, 160, 50, 40, p.booth, { rx: 8 });
    rect(g, 20, 168, 38, 14, p.boothWindow, { rx: 3 });
    bench(g, p, 80, 186, 40);
    const bags = p.bags.split(',');
    suitcase(g, p, 130, 178, 14, 18, bags[0]);
    lamp(g, p, 160, 168);
    bench(g, p, 226, 172, 40);
    suitcase(g, p, 276, 170, 16, 16, bags[1]);
    suitcase(g, p, 296, 176, 12, 18, bags[2]);
    circle(g, 352, 186, 4, p.pole);
    circle(g, 352, 172, 11, p.stop);
    svg('text', { x: 352, y: 176, 'text-anchor': 'middle', fill: '#fff', class: 'sign' }, g).textContent = 'BUS';

    drawStreetAndLot(g, p);
  },
};

/** Estadio: la gente sale por la puerta de las gradas. */
const ESTADIO_DAY: Palette = {
  ...DAY_COMMON,
  ground: '#E8E4DA',
  ring: 'rgba(120,100,70,.08)',
  stands: '#D6DAE0',
  standsEdge: '#C2C8D1',
  crowd: '#EF6B6B,#4D7BE0,#F2CF4A,#FFFFFF,#52B879',
  field: '#8CCB78',
  fieldLine: 'rgba(255,255,255,.8)',
  door: '#6E7684',
  sign: '#EF6B6B',
  signText: '#FFFFFF',
  flags: '#EF6B6B,#4D7BE0,#F2CF4A,#52B879',
  string: '#AEB5C1',
  cart: '#F39A4A',
  umbrella: '#EF6B6B',
  umbrellaStripe: '#FFFFFF',
  bin: '#52B879',
};
const ESTADIO: Environment = {
  name: 'Estadio',
  day: ESTADIO_DAY,
  night: nightOf(ESTADIO_DAY, { ground: '#2A2F2E', tile: 'rgba(255,255,255,.035)', field: '#3E6B3A', fieldLine: 'rgba(255,255,255,.55)', door: '#F3D49B', signText: '#FFFFFF', sign: '#B04A44' }),
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    for (let r = 40; r < 260; r += 36) svg('circle', { cx: 195, cy: 230, r, fill: 'none', stroke: p.ring, 'stroke-width': 10 }, g);
    // Gradas llenas de gente y un trozo de cancha.
    rect(g, 0, -4, W, 46, p.stands);
    rect(g, 0, 38, W, 4, p.standsEdge);
    const crowd = p.crowd.split(',');
    let k = 0;
    for (let y = 4; y < 36; y += 8) for (let x = 54 + ((y / 8) % 2) * 4; x < 250; x += 8) circle(g, x, y, 2.6, crowd[(k++ * 7) % crowd.length]);
    rect(g, 262, -4, 128, 40, p.field);
    svg('path', { d: 'M262 4H382V36M322 -4V36', fill: 'none', stroke: p.fieldLine, 'stroke-width': 2 }, g);
    svg('circle', { cx: 322, cy: 16, r: 10, fill: 'none', stroke: p.fieldLine, 'stroke-width': 2 }, g);
    rect(g, 16, 26, 32, 20, p.door, { rx: 4 });
    label(g, 14, 6, 36, p.sign, p.signText, 'P1');
    // Banderines, carrito de comida y papeleras.
    const flags = p.flags.split(',');
    svg('path', { d: 'M8 156Q90 170 176 156', fill: 'none', stroke: p.string, 'stroke-width': 1.2 }, g);
    for (let i = 0; i < 10; i++) {
      const x = 14 + i * 17;
      const y = 157 + Math.sin((i / 9) * Math.PI) * 6;
      svg('path', { d: `M${x} ${y}h10l-5 9z`, fill: flags[i % flags.length] }, g);
    }
    rect(g, 40, 182, 40, 18, p.cart, { rx: 4 });
    circle(g, 60, 180, 16, p.umbrella);
    for (let a = 0; a < 360; a += 90) svg('path', { d: `M60 180L${60 + 16 * Math.cos((a * Math.PI) / 180)} ${180 + 16 * Math.sin((a * Math.PI) / 180)}A16 16 0 0 1 ${60 + 16 * Math.cos(((a + 45) * Math.PI) / 180)} ${180 + 16 * Math.sin(((a + 45) * Math.PI) / 180)}Z`, fill: p.umbrellaStripe }, g);
    circle(g, 130, 190, 7, p.bin);
    lamp(g, p, 156, 172);
    svg('path', { d: 'M224 156Q300 170 380 156', fill: 'none', stroke: p.string, 'stroke-width': 1.2 }, g);
    for (let i = 0; i < 9; i++) {
      const x = 230 + i * 17;
      const y = 157 + Math.sin((i / 8) * Math.PI) * 6;
      svg('path', { d: `M${x} ${y}h10l-5 9z`, fill: flags[(i + 2) % flags.length] }, g);
    }
    circle(g, 250, 192, 7, p.bin);
    lamp(g, p, 340, 190);

    drawStreetAndLot(g, p);
  },
};

/** Centro comercial: la gente sale por la puerta giratoria. */
const MALL_DAY: Palette = {
  ...DAY_COMMON,
  ground: '#F1EEE8',
  shine: 'rgba(255,255,255,.7)',
  tile: 'rgba(120,100,80,.06)',
  facade: '#E7E2EC',
  facadeEdge: 'rgba(0,0,0,.07)',
  shops: '#F2C7B6,#C7E2D1,#D6CEEE,#F3DFB2,#C9DAEC',
  window: 'rgba(255,255,255,.75)',
  door: '#B6D4E4',
  doorRing: '#8FB4C9',
  sign: '#9370DB',
  signText: '#FFFFFF',
  pot: '#D9C9B3',
  palm: '#8CCB78',
  palmIn: '#6FB35E',
  bags: '#F08DC0,#6CC6F0,#F2CF4A,#9370DB',
  bench: '#C9B08F',
  benchBack: '#B39773',
};
const MALL: Environment = {
  name: 'Centro comercial',
  day: MALL_DAY,
  night: nightOf(MALL_DAY, { ground: '#2C2D36', tile: 'rgba(255,255,255,.035)', window: 'rgba(255,214,140,.75)', door: '#F3D49B', signText: '#FFFFFF', sign: '#7A5BB8' }),
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    const pattern = svg('pattern', { id: 'mall-floor', width: 40, height: 40, patternUnits: 'userSpaceOnUse' }, g);
    svg('path', { d: 'M40 0H0V40', fill: 'none', stroke: p.tile, 'stroke-width': 1.5 }, pattern);
    svg('path', { d: 'M6 6l8 8', stroke: p.shine, 'stroke-width': 2, 'stroke-linecap': 'round' }, pattern);
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, 'url(#mall-floor)');
    // Fachada con tiendas y puerta giratoria.
    rect(g, 0, -4, W, 44, p.facade);
    rect(g, 0, 36, W, 4, p.facadeEdge);
    const shops = p.shops.split(',');
    for (let i = 0; i < 5; i++) {
      const x = 64 + i * 64;
      rect(g, x, 2, 56, 10, shops[i]);
      rect(g, x + 4, 15, 48, 18, p.window, { rx: 3 });
    }
    label(g, 136, 3, 120, p.sign, p.signText, 'CENTRO COMERCIAL');
    circle(g, 32, 34, 13, p.doorRing);
    circle(g, 32, 34, 10, p.door);
    svg('path', { d: 'M32 24V44M22 34H42', stroke: p.doorRing, 'stroke-width': 2 }, g);
    // Palmeras en maceta, bolsas de compras y bancos.
    const palm = (cx: number, cy: number) => {
      circle(g, cx + 2, cy + 3, 14, p.shadow);
      circle(g, cx, cy, 14, p.pot);
      for (let a = 0; a < 360; a += 60) {
        const r = (a * Math.PI) / 180;
        svg('ellipse', { cx: cx + Math.cos(r) * 10, cy: cy + Math.sin(r) * 10, rx: 9, ry: 4, fill: p.palm, transform: `rotate(${a} ${cx + Math.cos(r) * 10} ${cy + Math.sin(r) * 10})` }, g);
      }
      circle(g, cx, cy, 5, p.palmIn);
    };
    palm(26, 178);
    palm(352, 178);
    const bags = p.bags.split(',');
    [[70, 180], [84, 184], [266, 176], [280, 182]].forEach(([x, y], i) => suitcase(g, p, x, y, 11, 14, bags[i]));
    bench(g, p, 104, 190, 36);
    lamp(g, p, 160, 172);
    bench(g, p, 220, 172, 36);
    lamp(g, p, 318, 198);

    drawStreetAndLot(g, p);
  },
};

/** Barrio fino: la gente sale de una casa con jardín y piscina. */
const BARRIO_DAY: Palette = {
  ...DAY_COMMON,
  ground: '#EEE9E0',
  grass: '#CFE3C0',
  roof: '#E9A98F',
  roofLine: '#D8937A',
  wall: '#FBF6EE',
  door: '#8B6F5A',
  pool: '#9FD6E8',
  poolIn: '#C2E7F2',
  poolEdge: '#FFFFFF',
  lounger: '#FFFFFF',
  hedge: '#A6CB98',
  hedgeIn: '#93BD84',
  topiary: '#8EBF7E',
  flowers: '#F39A9A,#F5CF5E,#C3A2EE,#F5AE74',
  mailbox: '#4D7BE0',
  tree: '#B9D8AC',
  treeIn: '#A6CB98',
};
const BARRIO: Environment = {
  name: 'Barrio fino',
  day: BARRIO_DAY,
  night: nightOf(BARRIO_DAY, { ground: '#2A302D', tile: 'rgba(255,255,255,.035)', door: '#F3D49B', pool: '#2A5C78', poolIn: '#3B7A99' }),
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.grass);
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, p.ground);
    // Casa con tejado de tejas.
    rect(g, 0, -4, 160, 44, p.roof);
    for (let y = 2; y < 40; y += 7) rect(g, 0, y, 160, 1.5, p.roofLine);
    rect(g, 14, 26, 36, 22, p.wall, { rx: 3 });
    rect(g, 21, 30, 22, 18, p.door, { rx: 3 });
    circle(g, 38, 40, 1.6, p.wall);
    // Piscina con tumbonas y setos.
    rect(g, 226, 4, 128, 34, p.poolEdge, { rx: 10 });
    rect(g, 230, 8, 120, 26, p.pool, { rx: 8 });
    svg('path', { d: 'M240 18q10 -5 20 0t20 0t20 0t20 0', fill: 'none', stroke: p.poolIn, 'stroke-width': 2.5 }, g);
    rect(g, 180, 8, 14, 28, p.lounger, { rx: 4 });
    rect(g, 200, 8, 14, 28, p.lounger, { rx: 4 });
    rect(g, 362, -4, 28, 48, p.hedge, { rx: 10 });
    // Setos recortados, flores y buzón.
    rect(g, 0, sourceBottom, W, 6, p.hedge);
    const flowers = p.flowers.split(',');
    for (let i = 0; i < 28; i++) circle(g, 70 + i * 11, sourceBottom + 3, 2.4, flowers[i % flowers.length]);
    for (const [cx, cy] of [[22, 176], [150, 190], [362, 178]]) {
      circle(g, cx + 2, cy + 3, 14, p.shadow);
      circle(g, cx, cy, 14, p.topiary);
      circle(g, cx - 3, cy - 4, 6, p.hedgeIn);
    }
    rect(g, 56, 180, 70, 16, p.hedge, { rx: 8 });
    rect(g, 228, 164, 82, 16, p.hedge, { rx: 8 });
    rect(g, 324, 188, 10, 14, p.mailbox, { rx: 3 });
    lamp(g, p, 300, 196);

    drawStreetAndLot(g, p);
  },
};

/** Callejón: la gente sale por una puerta trasera entre muros de ladrillo. */
const CALLEJON_DAY: Palette = {
  ...DAY_COMMON,
  ground: '#D9D6D0',
  cobble: 'rgba(80,70,60,.09)',
  brick: '#D99A82',
  brickLine: '#C98670',
  door: '#5E6B7A',
  graffiti: '#9370DB,#00B8B0,#F2CF4A,#F08DC0',
  puddle: '#C8DDE6',
  dumpster: '#52B879',
  dumpsterLid: '#3F9E63',
  box: '#DDBB8B',
  boxLine: '#C9A270',
  bag: '#4A4F5C',
  cat: '#F39A4A',
  catIn: '#FFFFFF',
  bulb: '#F5CF5E',
  wire: '#6E7684',
};
const CALLEJON: Environment = {
  name: 'Callejón',
  day: CALLEJON_DAY,
  night: nightOf(CALLEJON_DAY, { ground: '#2B2C30', tile: 'rgba(255,255,255,.035)', bulb: '#FFD88A', door: '#F3D49B', puddle: '#2E4456', cat: '#B87038', catIn: '#D9D2C5' }),
  draw(g, p) {
    rect(g, 0, 0, W, streetTop, p.ground);
    const pattern = svg('pattern', { id: 'cobble', width: 16, height: 12, patternUnits: 'userSpaceOnUse' }, g);
    svg('ellipse', { cx: 8, cy: 6, rx: 6.5, ry: 4.5, fill: p.cobble }, pattern);
    rect(g, 0, sourceBottom, W, streetTop - sourceBottom, 'url(#cobble)');
    // Muro de ladrillo con grafitis y puerta trasera.
    rect(g, 0, -4, W, 46, p.brick);
    for (let y = 2; y < 42; y += 8) {
      rect(g, 0, y, W, 1.4, p.brickLine);
      for (let x = (y / 8) % 2 ? 8 : 0; x < W; x += 18) rect(g, x, y, 1.4, 8, p.brickLine);
    }
    rect(g, 18, 22, 28, 24, p.door, { rx: 2 });
    const colors = p.graffiti.split(',');
    svg('path', { d: 'M70 30q10 -22 22 -4t22 -6t24 2', fill: 'none', stroke: colors[0], 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
    svg('path', { d: 'M160 12q18 18 34 2t30 8', fill: 'none', stroke: colors[1], 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    circle(g, 268, 20, 10, colors[2]);
    circle(g, 268, 20, 5, colors[3]);
    svg('path', { d: 'M300 32q20 -24 40 0t30 -8', fill: 'none', stroke: colors[3], 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    // Guirnalda de bombillas.
    svg('path', { d: 'M0 52Q195 84 390 52', fill: 'none', stroke: p.wire, 'stroke-width': 1.2 }, g);
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      circle(g, t * 390, 52 + 4 * 32 * t * (1 - t) * 0.5, 2.6, p.bulb);
    }
    // Contenedor, cajas, bolsas, charcos y un gato.
    rect(g, 12, 162, 56, 34, p.dumpster, { rx: 4 });
    rect(g, 10, 160, 60, 8, p.dumpsterLid, { rx: 3 });
    circle(g, 82, 192, 8, p.bag);
    circle(g, 94, 196, 6, p.bag);
    svg('ellipse', { cx: 140, cy: 190, rx: 22, ry: 7, fill: p.puddle }, g);
    for (const [x, y] of [[240, 170], [264, 178]]) rect(g, x, y, 22, 22, p.box, { rx: 2, stroke: p.boxLine, 'stroke-width': 3 });
    const cat = svg('g', { transform: 'translate(252 166)' }, g);
    svg('path', { d: 'M-7 -4L-6 -12L-1 -7ZM7 -4L6 -12L1 -7Z', fill: p.cat }, cat);
    circle(cat, 0, 0, 8, p.cat);
    svg('path', { d: 'M8 4q10 4 6 12', fill: 'none', stroke: p.cat, 'stroke-width': 3, 'stroke-linecap': 'round' }, cat);
    circle(cat, -3, -1, 1.2, p.catIn);
    circle(cat, 3, -1, 1.2, p.catIn);
    svg('ellipse', { cx: 340, cy: 194, rx: 18, ry: 6, fill: p.puddle }, g);

    drawStreetAndLot(g, p);
  },
};

export const ENVIRONMENTS: Record<SceneryId, Environment> = {
  calle: CALLE,
  muelle: MUELLE,
  plaza: PLAZA,
  aeropuerto: AEROPUERTO,
  terminal: TERMINAL,
  estadio: ESTADIO,
  mall: MALL,
  barrio: BARRIO,
  callejon: CALLEJON,
};

/** Dibuja el ambiente y devuelve sus colores (para huecos y textos). */
export function drawEnvironment(g: SVGGElement, id: SceneryId, night: boolean): Palette {
  const env = ENVIRONMENTS[id];
  const palette = night ? env.night : env.day;
  env.draw(g, palette);
  return palette;
}
