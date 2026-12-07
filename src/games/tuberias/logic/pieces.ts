import type { PieceShape } from '../config';

/**
 * Direcciones como bits: una pieza es la suma de sus salidas.
 * Norte = 1, Este = 2, Sur = 4, Oeste = 8.
 */
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
export const DIRS = [N, E, S, W] as const;
export type Dir = (typeof DIRS)[number];

export const STEP: Record<Dir, readonly [dx: number, dy: number]> = {
  [N]: [0, -1],
  [E]: [1, 0],
  [S]: [0, 1],
  [W]: [-1, 0],
};

export const opposite = (d: Dir): Dir => (((d << 2) | (d >> 2)) & 15) as Dir;

/** Gira las salidas un cuarto de vuelta en el sentido de las agujas del reloj, `times` veces. */
export function rotateMask(mask: number, times = 1): number {
  let m = mask;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

/** Salidas de cada pieza sin girar. */
const BASE: Record<Exclude<PieceShape, 'puente'>, number> = {
  recta: N | S,
  curva: N | E,
  t: E | S | W,
  cruce: N | E | S | W,
};

/**
 * Canales de agua de una pieza: cada canal es un conjunto de salidas
 * conectadas entre sí. Todas las piezas tienen uno, salvo el puente,
 * que lleva dos independientes (uno pasa por encima del otro).
 */
export function channels(shape: PieceShape, rot: number): number[] {
  if (shape === 'puente') return [N | S, E | W];
  return [rotateMask(BASE[shape], rot)];
}

/** Todas las salidas de una pieza (sus canales juntos). */
export const outlets = (shape: PieceShape, rot: number): number => channels(shape, rot).reduce((a, b) => a | b, 0);

/** Pieza y giro que dan exactamente esas salidas (para un solo canal). */
export function shapeFor(mask: number): { shape: PieceShape; rot: number } {
  for (const shape of ['recta', 'curva', 't', 'cruce'] as const) {
    for (let rot = 0; rot < 4; rot++) if (rotateMask(BASE[shape], rot) === mask) return { shape, rot };
  }
  throw new Error(`No hay pieza con salidas ${mask}`);
}

/** Toques (0–3) para pasar de un giro a otro que deje las mismas salidas. */
export function tapsBetween(shape: PieceShape, from: number, to: number): number {
  const target = channels(shape, to).join();
  for (let k = 0; k < 4; k++) if (channels(shape, from + k).join() === target) return k;
  return 0;
}

/** ¿Las salidas de estos dos giros son iguales? (una recta girada media vuelta es la misma). */
export const sameOutlets = (shape: PieceShape, a: number, b: number): boolean => channels(shape, a).join() === channels(shape, b).join();
