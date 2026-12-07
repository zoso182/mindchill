import { difficultyIndex, levelSeed } from '../../../core/difficulty';
import { createRng } from '../../../core/rng';
import { DIFFICULTIES, SPECIALS, type Difficulty, type SpecialId } from '../config';

export { levelSeed };

/**
 * Dificultad de un nivel: al azar, sin patrón, para que sorprenda.
 * Solo los primeros niveles son suaves, para ir aprendiendo.
 */
export function difficultyFor(level: number): Difficulty {
  return DIFFICULTIES[difficultyIndex(level)];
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
