import { describe, expect, it } from 'vitest';
import { ENVIRONMENTS } from '../config';
import { computeFlow } from './flow';
import { difficultyFor, environmentFor, generateLevel, specialFor } from './generator';
import { Session } from './session';
import type { Level } from './types';

const LEVELS: Level[] = Array.from({ length: 300 }, (_, i) => generateLevel(i + 1));

describe('generador de Tuberías', () => {
  it('el mismo número da siempre el mismo nivel', () => {
    const a = generateLevel(42);
    const b = generateLevel(42);
    expect(a.board).toEqual(b.board);
    expect(a.solution).toEqual(b.solution);
  });

  it('cada nivel tiene solución: con los giros correctos el agua llena todos los destinos sin goteos ni bloqueos', () => {
    for (const level of LEVELS) {
      const solved = new Session(level).solvedBoard();
      const flow = computeFlow(solved);
      expect(flow.won, `nivel ${level.number}`).toBe(true);
      expect(flow.leaks, `nivel ${level.number}`).toEqual([]);
      expect(flow.blocked, `nivel ${level.number}`).toEqual([]);
    }
  });

  it('empieza desordenado: nunca resuelto, con la mayoría del camino mal girado', () => {
    for (const level of LEVELS) {
      const s = new Session(level);
      expect(s.won, `nivel ${level.number}`).toBe(false);
      const turnable = level.path.filter((c) => {
        const cell = level.board.cells[c];
        return cell.kind === 'pipe' && cell.shape !== 'cruce' && cell.shape !== 'puente';
      });
      expect(s.wrongPieces().length / turnable.length, `nivel ${level.number}`).toBeGreaterThan(0.4);
    }
  });

  it('siguiendo las pistas siempre se llega al final', () => {
    for (const level of LEVELS.slice(0, 80)) {
      const s = new Session(level);
      for (let guard = 0; guard < 400 && !s.won; guard++) {
        const hint = s.hint()!;
        expect(hint, `nivel ${level.number}`).not.toBe(null);
        for (let t = 0; t < hint.taps; t++) s.tap(hint.cell);
      }
      expect(s.won, `nivel ${level.number}`).toBe(true);
    }
  });

  it('fuentes y destinos bien colocados: en un borde o en una casilla de dentro, con un color por fuente', () => {
    const STEP: Record<number, [number, number]> = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };
    for (const { board, number } of LEVELS) {
      const check = (p: (typeof board.sources)[number], role: 'source' | 'drain') => {
        const [dx, dy] = STEP[p.side];
        const x = p.x + dx;
        const y = p.y + dy;
        const outside = x < 0 || y < 0 || x >= board.cols || y >= board.rows;
        expect(outside, `nivel ${number}`).toBe(!p.inside);
        if (p.inside) {
          // La casilla del puerto es suya: mismo papel, color y lado (mirando hacia su tubería).
          const cell = board.cells[y * board.cols + x];
          expect(cell, `nivel ${number}`).toMatchObject({ kind: 'port', role, color: p.color, side: STEP[p.side][0] ? (p.side === 2 ? 8 : 2) : p.side === 1 ? 4 : 1 });
        } else {
          // Fuentes arriba o en un costado; destinos abajo o en un costado.
          expect(p.side, `nivel ${number}`).not.toBe(role === 'source' ? 4 : 1);
        }
      };
      for (const p of board.sources) check(p, 'source');
      for (const p of board.drains) check(p, 'drain');
      const ports = board.cells.filter((c) => c.kind === 'port').length;
      expect(ports).toBe([...board.sources, ...board.drains].filter((p) => p.inside).length);
      expect(new Set(board.sources.map((p) => p.color)).size).toBe(board.sources.length);
      // Cada destino es de un color que tiene fuente.
      for (const d of board.drains) expect(board.sources.some((s) => s.color === d.color)).toBe(true);
    }
  });

  it('variedad: Súper fácil siempre de arriba abajo; desde Medio hay costados y casillas de dentro', () => {
    const classic = (l: Level) => l.board.sources.every((p) => p.side === 1 && !p.inside) && l.board.drains.every((p) => p.side === 4 && !p.inside);
    for (const l of LEVELS.filter((l) => l.difficulty.id === 'super-facil')) expect(classic(l), `nivel ${l.number}`).toBe(true);
    const hard = LEVELS.filter((l) => ['dificil', 'goat'].includes(l.difficulty.id));
    expect(hard.filter(classic).length / hard.length).toBeLessThan(0.2);
    expect(LEVELS.some((l) => l.board.drains.some((p) => p.inside))).toBe(true);
    expect(LEVELS.some((l) => l.board.sources.some((p) => p.inside))).toBe(true);
    expect(LEVELS.some((l) => l.board.drains.some((p) => p.side === 2 || p.side === 8))).toBe(true);
  });

  it('cada dificultad trae lo suyo', () => {
    for (const level of LEVELS) {
      const { board, difficulty: d, special, number } = level;
      const shapes = new Set(level.path.map((c) => (board.cells[c].kind === 'pipe' ? board.cells[c].shape : '')));
      const all = board.cells.flatMap((c) => (c.kind === 'pipe' ? [c.shape] : []));
      if (special === 'gran-red') {
        expect(board.sources).toHaveLength(1);
        expect(board.drains.length, `nivel ${number}`).toBeGreaterThanOrEqual(3);
        continue;
      }
      if (special === 'solo-curvas') {
        expect(new Set(all), `nivel ${number}`).toEqual(new Set(['curva']));
        continue;
      }
      expect(board.sources.length, `nivel ${number}`).toBeLessThanOrEqual(d.colors);
      if (d.branches[0] > 0) expect(shapes.has('t') || shapes.has('cruce'), `nivel ${number} (${d.id}) con T`).toBe(true);
      if (d.branches[1] === 0) expect(board.drains, `nivel ${number}`).toHaveLength(board.sources.length);
      if (!d.bridges) expect(all.includes('puente'), `nivel ${number}`).toBe(false);
      if (!d.crosses) expect(shapes.has('cruce'), `nivel ${number}`).toBe(false);
      // Sin T ni cruces de relleno antes de que se presenten.
      if (!d.fillers.t) expect(all.includes('t'), `nivel ${number}`).toBe(false);
    }
  });

  it('las dificultades piden los colores de la ficha: uno hasta Medio, dos en Avanzado, tres en Difícil, más de cuatro en GOAT', () => {
    const colors = (id: string) => LEVELS.filter((l) => l.difficulty.id === id && !l.special).map((l) => l.board.sources.length);
    for (const id of ['super-facil', 'facil', 'medio']) expect(new Set(colors(id))).toEqual(new Set([1]));
    expect(Math.min(...colors('avanzado'))).toBe(2);
    expect(Math.min(...colors('dificil'))).toBe(3);
    expect(Math.min(...colors('goat'))).toBeGreaterThan(4);
  });

  it('los primeros niveles son suaves y luego toca de todo', () => {
    expect(difficultyFor(1).id).toBe('super-facil');
    expect(difficultyFor(2).id).toBe('super-facil');
    for (const n of [3, 4, 5]) expect(difficultyFor(n).id).toBe('facil');
    expect(new Set(LEVELS.map((l) => l.difficulty.id)).size).toBe(6);
    for (let n = 1; n <= 5; n++) expect(specialFor(n)).toBe(null);
    const specials = LEVELS.filter((l) => l.special).length;
    expect(specials).toBeGreaterThan(15);
    expect(specials).toBeLessThan(70);
  });

  it('los ambientes rotan nivel a nivel y sus casillas ocupadas son las de ese ambiente', () => {
    expect([1, 2, 3, 4, 5, 6].map(environmentFor)).toEqual(['jardin', 'bano', 'calle', 'cocina', 'sotano', 'jardin']);
    for (const { board, environment } of LEVELS) {
      for (const c of board.cells) if (c.kind === 'object') expect(ENVIRONMENTS[environment].objects).toContain(c.object);
    }
  });

  it('genera rápido', () => {
    const t = performance.now();
    for (let n = 1000; n < 1100; n++) generateLevel(n);
    expect(performance.now() - t).toBeLessThan(5000);
  });
});
