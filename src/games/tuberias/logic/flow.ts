import type { WaterId } from '../config';
import { channels, DIRS, opposite, STEP, type Dir } from './pieces';
import type { Board, Port } from './types';

/**
 * Cómo corre el agua por el tablero, tal como está ahora mismo.
 *
 * Reglas (ficha de diseño):
 * - Cada fuente echa agua de su color; avanza por las salidas que encajan.
 * - Una T divide el agua; un cruce es una sola conexión de cuatro salidas;
 *   un puente lleva dos canales que no se tocan.
 * - Una salida que no encaja con nada gotea (sin castigo).
 * - Si dos colores se encuentran, la pieza donde se tocan queda bloqueada:
 *   no pasa ninguno y se muestra el triangulito de aviso. El resto del
 *   agua de cada color sigue visible hasta ahí.
 * - El nivel se supera cuando cada destino recibe agua de su color.
 */

/** Un canal concreto de una casilla (el puente tiene dos). */
export interface Node {
  cell: number;
  channel: number;
}

export interface Leak {
  x: number;
  y: number;
  side: Dir;
  color: WaterId;
}

export interface Flow {
  /** Color del agua en cada canal de cada casilla (`null` = seco). */
  water: (WaterId | null)[][];
  /** Pasos desde la fuente hasta cada canal (para animar el avance), -1 si está seco. */
  depth: number[][];
  /** Canales donde se encuentran dos colores. */
  blocked: Node[];
  /** Salidas por donde gotea el agua. */
  leaks: Leak[];
  /** ¿Cada destino recibe su color? (mismo orden que `board.drains`). */
  filled: boolean[];
  won: boolean;
}

const key = (cell: number, channel: number) => cell * 2 + channel;

/** Canal de la casilla que tiene una salida por ese lado, o -1. */
function channelWith(board: Board, cell: number, side: Dir): number {
  const c = board.cells[cell];
  if (c.kind !== 'pipe') return -1;
  return channels(c.shape, c.rot).findIndex((mask) => (mask & side) !== 0);
}

const portAt = (ports: readonly Port[], x: number, y: number, side: Dir) =>
  ports.findIndex((p) => p.x === x && p.y === y && p.side === side);

/**
 * El agua de todas las fuentes avanza a la vez, paso a paso. Cada canal es
 * del primer color que llega. Donde dos colores se tocan, se bloquea el
 * canal al que llegaron más tarde (o los dos, si llegaron a la vez).
 * `walls` son canales bloqueados por los que no pasa nadie.
 */
function spread(board: Board, walls: ReadonlySet<number>) {
  const owner = new Map<number, WaterId>();
  const depth = new Map<number, number>();
  const meet = new Set<number>();
  const queue: number[] = [];
  const claim = (k: number, color: WaterId, d: number) => {
    const had = owner.get(k);
    if (had === undefined) {
      owner.set(k, color);
      depth.set(k, d);
      queue.push(k);
    } else if (had !== color) meet.add(k);
  };
  for (const src of board.sources) {
    const cell = src.y * board.cols + src.x;
    const ch = channelWith(board, cell, src.side);
    if (ch >= 0 && !walls.has(key(cell, ch))) claim(key(cell, ch), src.color, 0);
  }
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i];
    const cell = k >> 1;
    const color = owner.get(k)!;
    const d = depth.get(k)!;
    const c = board.cells[cell];
    if (c.kind !== 'pipe') continue;
    const mask = channels(c.shape, c.rot)[k & 1];
    const x = cell % board.cols;
    const y = Math.floor(cell / board.cols);
    for (const dir of DIRS) {
      if (!(mask & dir)) continue;
      const [dx, dy] = STEP[dir];
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= board.cols || ny >= board.rows) continue;
      const next = ny * board.cols + nx;
      const nch = channelWith(board, next, opposite(dir));
      if (nch < 0 || walls.has(key(next, nch))) continue;
      const nk = key(next, nch);
      const other = owner.get(nk);
      if (other === undefined || other === color) {
        claim(nk, color, d + 1);
        continue;
      }
      // Dos colores se tocan: se bloquea el que llegó después (o los dos).
      const od = depth.get(nk)!;
      if (od >= d) meet.add(nk);
      if (od <= d) meet.add(k);
    }
  }
  return { owner, depth, meet };
}

export function computeFlow(board: Board): Flow {
  // Al bloquear un canal, el agua de detrás se corta y otro color puede
  // avanzar más: se repite hasta que ningún color toque a otro.
  const walls = new Set<number>();
  let run = spread(board, walls);
  while (run.meet.size) {
    for (const k of run.meet) walls.add(k);
    run = spread(board, walls);
  }

  const water: (WaterId | null)[][] = board.cells.map((c) => (c.kind === 'pipe' && c.shape === 'puente' ? [null, null] : [null]));
  const depth: number[][] = water.map((w) => w.map(() => -1));
  for (const [k, color] of run.owner) {
    water[k >> 1][k & 1] = color;
    depth[k >> 1][k & 1] = run.depth.get(k)!;
  }

  // 3. Goteos y destinos: mirar cada salida mojada que no sigue por otra tubería.
  const leaks: Leak[] = [];
  const filled = board.drains.map(() => false);
  board.cells.forEach((c, cell) => {
    if (c.kind !== 'pipe') return;
    const x = cell % board.cols;
    const y = Math.floor(cell / board.cols);
    channels(c.shape, c.rot).forEach((mask, ch) => {
      const color = water[cell][ch];
      if (!color) return;
      for (const d of DIRS) {
        if (!(mask & d)) continue;
        const [dx, dy] = STEP[d];
        const nx = x + dx;
        const ny = y + dy;
        // Destino (en el borde o dentro del tablero): se llena si es su color.
        const drain = portAt(board.drains, x, y, d);
        if (drain >= 0) {
          if (board.drains[drain].color === color) filled[drain] = true;
          else leaks.push({ x, y, side: d, color });
          continue;
        }
        if (portAt(board.sources, x, y, d) >= 0) continue;
        if (nx < 0 || ny < 0 || nx >= board.cols || ny >= board.rows) {
          leaks.push({ x, y, side: d, color });
          continue;
        }
        const next = ny * board.cols + nx;
        const nch = channelWith(board, next, opposite(d));
        // Sigue por otra tubería (mojada o bloqueada): no gotea.
        if (nch >= 0) continue;
        leaks.push({ x, y, side: d, color });
      }
    });
  });

  const blocked = [...walls].sort((a, b) => a - b).map((k) => ({ cell: k >> 1, channel: k & 1 }));
  return { water, depth, blocked, leaks, filled, won: filled.length > 0 && filled.every(Boolean) };
}
