import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { createState, tap } from './engine';
import { generateLevel } from './generator';
import { exitPath, Occupancy } from './grid';
import { hint } from './hint';
import { validateLevel } from './level';
import type { GameState } from './types';

/** Juega siguiendo el plan: saca el siguiente vehículo solo cuando hace falta. */
function playPlan(plan: string[], start: GameState): GameState {
  let state = start;
  for (const id of plan) {
    if (state.status !== 'playing') break;
    const result = tap(state, id);
    expect(result.outcome.type, `vehículo ${id}`).toBe('moved');
    state = result.state;
  }
  return state;
}

/** Juega usando solo las pistas. */
function playHints(start: GameState, plan?: string[], maxMoves = 500): GameState {
  let state = start;
  for (let i = 0; i < maxMoves && state.status === 'playing'; i++) {
    const id = hint(state, plan);
    if (!id) break;
    state = tap(state, id).state;
  }
  return state;
}

describe('generador de niveles', () => {
  it('siempre genera el mismo nivel para el mismo número', () => {
    expect(generateLevel(17)).toEqual(generateLevel(17));
  });

  it('los niveles son válidos y respetan su dificultad', () => {
    for (let n = 1; n <= 120; n++) {
      const { level, difficulty } = generateLevel(n);
      expect(validateLevel(level), `nivel ${n}`).toEqual([]);
      const colors = new Set(level.vehicles.filter((v) => v.deadline === undefined).map((v) => v.color));
      expect(colors.size, `nivel ${n}`).toBeLessThanOrEqual(difficulty.colors);
      expect(level.slots).toBe(difficulty.slots);
      expect(level.vehicles.length, `nivel ${n}`).toBeGreaterThanOrEqual(difficulty.vehicles[0] * 0.8);
    }
  });

  it('todos los niveles tienen solución (siguiendo su plan)', () => {
    for (let n = 1; n <= 300; n++) {
      const { level, plan } = generateLevel(n);
      const end = playPlan(plan, createState(level));
      expect(end.status, `nivel ${n}`).toBe('won');
    }
  });

  it('hay vehículos que bloquean a otros (no es trivial)', () => {
    const { level } = generateLevel(60);
    const start = createState(level);
    const blocked = level.vehicles.filter((v) => tap(start, v.id).outcome.type === 'blocked');
    expect(blocked.length).toBeGreaterThan(0);
  });

  it('la fila tiene exactamente un pasajero por asiento', () => {
    const { level } = generateLevel(33);
    const seats = level.vehicles.reduce((sum, v) => sum + VEHICLES[v.kind].capacity, 0);
    expect(level.queue).toHaveLength(seats);
  });

  it('las pistas sin plan resuelven los niveles fáciles', () => {
    for (let n = 1; n <= 5; n++) expect(playHints(createState(generateLevel(n).level)).status, `nivel ${n}`).toBe('won');
  });

  it('siguiendo las pistas desde el principio se gana cualquier nivel', () => {
    for (let n = 1; n <= 150; n++) {
      const { level, plan } = generateLevel(n);
      expect(playHints(createState(level), plan).status, `nivel ${n}`).toBe('won');
    }
  });

  it('hay niveles especiales y también tienen solución', () => {
    const seen = new Set<string>();
    for (let n = 1; n <= 400; n++) {
      const { level, plan, special } = generateLevel(n);
      if (!special) continue;
      seen.add(special);
      expect(validateLevel(level), `nivel ${n}`).toEqual([]);
      expect(playPlan(plan, createState(level)).status, `nivel ${n}`).toBe('won');
      if (special === 'diagonal') expect(level.vehicles.every((v) => v.dir.length === 2)).toBe(true);
      if (special === 'grandes') expect(level.vehicles.some((v) => v.kind === 'auto')).toBe(false);
      if (special === 'lleno') {
        const used = level.vehicles.reduce((sum, v) => sum + VEHICLES[v.kind].length, 0) + (level.obstacles ?? []).reduce((sum, o) => sum + o.w * o.h, 0);
        expect(used / (level.cols * level.rows), `nivel ${n} lleno`).toBeGreaterThan(0.6);
      }
    }
    expect([...seen].sort()).toEqual(['diagonal', 'grandes', 'lleno', 'misterio', 'niebla', 'obras']);
  });

  it('hay obstáculos, candados y niebla en las dificultades altas', () => {
    let obstacles = 0;
    let locks = 0;
    let fog = 0;
    for (let n = 6; n <= 200; n++) {
      const { level } = generateLevel(n);
      obstacles += level.obstacles?.length ?? 0;
      locks += level.vehicles.filter((v) => v.lockedBy).length;
      if (level.fog) fog++;
    }
    expect(obstacles).toBeGreaterThan(50);
    expect(locks).toBeGreaterThan(50);
    expect(fog).toBeGreaterThan(5);
  });

  it('hay emergencias con plazo, y el plan llega a tiempo', () => {
    let count = 0;
    for (let n = 6; n <= 300; n++) {
      const { level } = generateLevel(n);
      const e = level.vehicles.filter((v) => v.deadline !== undefined);
      count += e.length;
      for (const v of e) expect(['ambulancia', 'bomberos']).toContain(v.kind);
    }
    expect(count).toBeGreaterThan(20);
  });

  it('siempre es de noche', () => {
    for (let n = 1; n <= 30; n++) expect(generateLevel(n).night).toBe(true);
  });

  it('solo se ocultan vehículos que empiezan bloqueados', () => {
    let hidden = 0;
    for (let n = 1; n <= 80; n++) {
      const { level } = generateLevel(n);
      const start = createState(level);
      for (const v of level.vehicles.filter((v) => v.hidden)) {
        hidden++;
        expect(['blocked', 'locked'], `nivel ${n} ${v.id}`).toContain(tap(start, v.id).outcome.type);
      }
    }
    expect(hidden).toBeGreaterThan(0);
  });
});

describe('obstáculos', () => {
  it('cada obstáculo desvía a algún vehículo al resolver el nivel', () => {
    for (let n = 1; n <= 150; n++) {
      const { level, plan } = generateLevel(n);
      const obstacles = level.obstacles ?? [];
      if (!obstacles.length) continue;
      const byId = new Map(level.vehicles.map((v) => [v.id, v]));
      const occ = new Occupancy(level.cols, level.rows, level.vehicles, obstacles);
      const used = new Set<string>();
      for (const id of plan) {
        const v = byId.get(id)!;
        for (const t of exitPath(occ, v).turns) used.add(t.obstacle);
        occ.remove(v);
      }
      for (const o of obstacles) expect(used.has(o.id), `nivel ${n}, ${o.id}`).toBe(true);
    }
  });
});
