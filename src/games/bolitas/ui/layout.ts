/**
 * Medidas de la escena de Bolitas, en píxeles de la pantalla.
 * El tubo mide al menos 40 px cuando cabe, y la bolita ronda los 30.
 */

export interface TubeBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  width: number;
  height: number;
  ball: number;
  tube: number;
  gap: number;
  /** Hueco entre bolitas. */
  ballGap: number;
  pad: number;
  rows: number;
  boxes: TubeBox[];
  /** Y de la tabla de cada estante. */
  shelves: number[];
}

const BALL_GAP = 3;
const PAD = 4;

export function measure(width: number, height: number, count: number, capacity: number): Layout {
  const rows = count <= 7 ? 1 : 2;
  const per = Math.ceil(count / rows);
  const { gap, room } = fitWidth(width, per);
  const lid = 30;
  const plank = 18;
  const rowGap = rows > 1 ? 16 : 0;
  const top = Math.min(76, Math.max(58, Math.round(height * 0.09)));
  const bot = 18;
  const availH = Math.max(160, height - top - bot);
  const rowBudget = (availH - rowGap * (rows - 1)) / rows;
  const ballFromH = (rowBudget - lid - plank - PAD * 2 - 8) / capacity - BALL_GAP;
  let ball = Math.floor(Math.min(46, room - PAD * 2, ballFromH));
  let tube = ball + PAD * 2;
  if (tube < 40 && room >= 40 && ballFromH + PAD * 2 >= 40) {
    tube = Math.min(room, Math.floor(ballFromH + PAD * 2));
    ball = tube - PAD * 2;
  }
  if (ball < 22) ball = Math.max(18, Math.floor(Math.min(room - PAD * 2, ballFromH)));
  tube = ball + PAD * 2;
  const tubeH = capacity * (ball + BALL_GAP) + PAD * 2 + 8;
  const rowH = lid + tubeH + plank;
  const blockH = rows * rowH + (rows - 1) * rowGap;
  const extra = Math.max(0, (availH - blockH) / 2);
  const bias = rows === 1 ? Math.min(extra, 20) : 0;
  const y0 = top + extra - bias;

  const boxes: TubeBox[] = [];
  const shelves: number[] = [];
  for (let row = 0; row < rows; row++) {
    const inRow = row === 0 ? per : count - per;
    const rowW = inRow * tube + (inRow - 1) * gap;
    const y = y0 + row * (rowH + rowGap) + lid;
    shelves.push(y + tubeH - 4);
    for (let idx = 0; idx < inRow; idx++) {
      boxes.push({ x: (width - rowW) / 2 + idx * (tube + gap), y, w: tube, h: tubeH });
    }
  }
  return { width, height, ball, tube, gap, ballGap: BALL_GAP, pad: PAD, rows, boxes, shelves };
}

/** Centro de la bolita flotando justo encima de la boca del tubo. */
export function hoverCenter(box: TubeBox, ball: number): { x: number; y: number } {
  return { x: box.x + box.w / 2, y: box.y - ball / 2 - 16 };
}

/** Centro de la bolita `slot` (0 = la de abajo). */
export function ballCenter(box: TubeBox, ball: number, slot: number): { x: number; y: number } {
  const r = ball / 2;
  return {
    x: box.x + box.w / 2,
    y: box.y + box.h - PAD - r - slot * (ball + BALL_GAP) - 1,
  };
}

/** Prueba huecos cada vez más justos hasta que el tubo llega a 40 px, si cabe. */
function fitWidth(width: number, per: number): { gap: number; room: number } {
  const gaps = per >= 7 ? [6, 4, 3] : per >= 6 ? [8, 5, 3] : [14, 10, 6];
  const margins = width < 360 ? [8, 4] : [16, 8, 4];
  for (const gap of gaps) {
    for (const margin of margins) {
      const room = (width - margin * 2 - (per - 1) * gap) / per;
      if (room >= 40) return { gap, room };
    }
  }
  const gap = 3;
  const margin = 4;
  return { gap, room: (width - margin * 2 - (per - 1) * gap) / per };
}
