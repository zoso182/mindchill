import { createRng } from './rng';

/**
 * Lo que comparten todos los puzzles: las seis dificultades, cómo se sortean
 * y la semilla de cada nivel. Cada puzzle añade sus propios datos de diseño.
 */

export type DifficultyId = 'super-facil' | 'facil' | 'medio' | 'avanzado' | 'dificil' | 'goat';

export interface DifficultyBase {
  id: DifficultyId;
  name: string;
  /** Estrellas que se muestran (GOAT: 5 + fuego). */
  stars: number;
  fire: boolean;
}

/** Las seis dificultades, de la más suave a la más dura. */
export const DIFFICULTY_BASE: readonly DifficultyBase[] = [
  { id: 'super-facil', name: 'Súper fácil', stars: 1, fire: false },
  { id: 'facil', name: 'Fácil', stars: 2, fire: false },
  { id: 'medio', name: 'Medio', stars: 3, fire: false },
  { id: 'avanzado', name: 'Avanzado', stars: 4, fire: false },
  { id: 'dificil', name: 'Difícil', stars: 5, fire: false },
  { id: 'goat', name: 'GOAT', stars: 5, fire: true },
];

/** Peso de cada dificultad al sortear: lo más común es Medio, lo más raro, GOAT. */
const WEIGHTS: Record<DifficultyId, number> = {
  'super-facil': 2,
  facil: 3,
  medio: 4,
  avanzado: 3,
  dificil: 2,
  goat: 1,
};

/** Semilla fija para cada número de nivel: el Nivel 42 siempre es el mismo. */
export function levelSeed(level: number): number {
  let h = Math.imul(level ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Posición (0 = Súper fácil … 5 = GOAT) de la dificultad de un nivel: al azar,
 * sin patrón, para que sorprenda. Solo los primeros niveles son suaves.
 * `salt` permite que cada puzzle tenga su propio sorteo.
 */
export function difficultyIndex(level: number, salt = 0): number {
  if (level <= 2) return 0;
  if (level <= 5) return 1;
  const rng = createRng(levelSeed(level) ^ salt);
  const total = DIFFICULTY_BASE.reduce((sum, d) => sum + WEIGHTS[d.id], 0);
  let roll = rng.next() * total;
  for (let i = 0; i < DIFFICULTY_BASE.length; i++) {
    roll -= WEIGHTS[DIFFICULTY_BASE[i].id];
    if (roll < 0) return i;
  }
  return DIFFICULTY_BASE.length - 1;
}
