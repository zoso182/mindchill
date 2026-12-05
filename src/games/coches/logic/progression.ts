import { createRng } from '../../../core/rng';
import { DIFFICULTIES, SPECIALS, type Difficulty, type SpecialId } from '../config';

/** Semilla fija para cada número de nivel: el Nivel 42 siempre es el mismo. */
export function levelSeed(level: number): number {
  let h = Math.imul(level ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Peso de cada dificultad al sortear: lo más común es Medio, lo más raro, GOAT. */
const WEIGHTS: Record<Difficulty['id'], number> = {
  'super-facil': 2,
  facil: 3,
  medio: 4,
  avanzado: 3,
  dificil: 2,
  goat: 1,
};

/**
 * Dificultad de un nivel: al azar, sin patrón, para que sorprenda.
 * Solo los primeros niveles son suaves, para ir aprendiendo.
 */
export function difficultyFor(level: number): Difficulty {
  if (level <= 2) return DIFFICULTIES[0];
  if (level <= 5) return DIFFICULTIES[1];
  const rng = createRng(levelSeed(level));
  const total = DIFFICULTIES.reduce((sum, d) => sum + WEIGHTS[d.id], 0);
  let roll = rng.next() * total;
  for (const d of DIFFICULTIES) {
    roll -= WEIGHTS[d.id];
    if (roll < 0) return d;
  }
  return DIFFICULTIES[DIFFICULTIES.length - 1];
}

/** Probabilidad de que un nivel (a partir del 6) sea especial. */
const SPECIAL_CHANCE = 0.15;

/** ¿Es un nivel especial? Cuál, o `null`. Siempre igual para el mismo nivel. */
export function specialFor(level: number): SpecialId | null {
  if (level <= 5) return null;
  const rng = createRng(levelSeed(level) ^ 0x2c1b3c6d);
  if (rng.next() >= SPECIAL_CHANCE) return null;
  const ids = Object.keys(SPECIALS) as SpecialId[];
  // "Misterio" solo tiene gracia cuando hay coches tapados de sobra.
  const allowed = difficultyFor(level).tangle >= 0.3 ? ids : ids.filter((id) => id !== 'misterio');
  return rng.pick(allowed);
}
