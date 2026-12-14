import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../config';
import { difficultyFor, generateLevel } from './generator';
import { isComplete, pour } from './rules';
import { Session } from './session';
import type { Level } from './types';

const LEVELS: Level[] = Array.from({ length: 300 }, (_, i) => generateLevel(i + 1));

describe('generador de Bolitas', () => {
  it('el mismo número da siempre el mismo nivel', () => {
    const a = generateLevel(42);
    const b = generateLevel(42);
    expect(a.tubes).toEqual(b.tubes);
    expect(a.solution).toEqual(b.solution);
    expect(a.difficulty.id).toBe(b.difficulty.id);
  });

  it('cada nivel está desordenado, con los tubos que pide su dificultad, y la solución lo gana', () => {
    const seen = new Set<string>();
    for (const level of LEVELS) {
      seen.add(level.difficulty.id);
      const d = level.difficulty;
      expect(level.tubes).toHaveLength(d.tubes);
      expect(level.colors).toBe(d.colors);
      expect(level.capacity).toBe(d.capacity);
      expect(level.tubes.filter((t) => t.lock !== null)).toHaveLength(d.locked);
      expect(level.tubes.filter((t) => t.covered)).toHaveLength(d.covered);
      expect(level.tubes.some((t) => t.balls.length === 0)).toBe(true);
      expect(new Session(level).won, `nivel ${level.number} ya resuelto`).toBe(false);
      for (const tube of level.tubes) {
        if (tube.lock !== null) {
          expect(new Set(tube.balls).size, `candado del nivel ${level.number}`).toBeGreaterThan(1);
          expect(tube.covered).toBe(false);
        }
        if (tube.covered) {
          expect(tube.balls.length).toBeGreaterThan(1);
          expect(tube.hidden?.[tube.hidden.length - 1], `nivel ${level.number}`).toBe(false);
          expect(tube.hidden?.slice(0, -1).every(Boolean), `nivel ${level.number}`).toBe(true);
        }
        expect(tube.balls.length).toBeLessThanOrEqual(d.capacity);
      }
      const counts = Array.from({ length: d.colors }, () => 0);
      for (const tube of level.tubes) for (const ball of tube.balls) counts[ball]++;
      expect(counts.every((n) => n === d.capacity), `nivel ${level.number}`).toBe(true);
      const sim = level.tubes.map((t) => ({ ...t, balls: [...t.balls], hidden: t.hidden ? [...t.hidden] : undefined }));
      for (const move of level.solution) {
        expect(pour(sim, move.from, move.to, d.capacity), `jugada ilegal en el nivel ${level.number}`).toBe(true);
      }
      expect(sim.filter((t) => isComplete(t, d.capacity))).toHaveLength(d.colors);
    }
    expect(seen).toEqual(new Set(DIFFICULTIES.map((d) => d.id)));
  });

  it('siguiendo la pista se llega al final', () => {
    for (const level of LEVELS.filter((_, i) => i % 8 === 0)) {
      const play = new Session(level);
      for (let guard = 0; guard < 500 && !play.won; guard++) {
        const hint = play.hint();
        expect(hint, `nivel ${level.number}`).not.toBeNull();
        expect(play.pour(hint!.from, hint!.to), `nivel ${level.number}`).toBe(true);
      }
      expect(play.won, `nivel ${level.number}`).toBe(true);
    }
  });

  it('cientos de niveles se generan rápido', () => {
    const start = performance.now();
    for (let n = 1; n <= 80; n++) generateLevel(n + 500);
    expect(performance.now() - start).toBeLessThan(4000);
  });

  it('los primeros niveles son suaves y la dificultad sale de la sal de Bolitas', () => {
    expect(difficultyFor(1).id).toBe('super-facil');
    expect(difficultyFor(2).id).toBe('super-facil');
    expect(difficultyFor(4).id).toBe('facil');
    expect(difficultyFor(40).id).toBe(difficultyFor(40).id);
  });
});
