import { describe, expect, it } from 'vitest';
import { BALLS, BOLITAS_MOVES, DIFFICULTIES, POWER_UNLOCK, STARTING_POWERS } from '../config';
import { generateLevel } from './generator';
import { ballHidden, canPour, isOpen, isWon, pour } from './rules';
import { Session } from './session';
import type { Level, Tube } from './types';

const tube = (balls: number[], lock: number | null = null, covered = false): Tube => ({ balls, lock, covered });

describe('reglas de Bolitas', () => {
  const cap = 4;
  const tubes = () => [tube([0, 1, 1]), tube([1]), tube([]), tube([0, 0, 0, 0])];

  it('solo pasa una bolita, y únicamente a un tubo vacío o del mismo color', () => {
    const board = tubes();
    expect(canPour(board, 0, 1, cap)).toBe(true);
    expect(canPour(board, 0, 2, cap)).toBe(true);
    expect(canPour(board, 0, 3, cap)).toBe(false);
    expect(pour(board, 0, 1, cap)).toBe(true);
    expect(board[0].balls).toEqual([0, 1]);
    expect(board[1].balls).toEqual([1, 1]);
    expect(pour(board, 0, 1, cap)).toBe(true);
    expect(board[0].balls).toEqual([0]);
    expect(canPour(board, 0, 1, cap)).toBe(false);
  });

  it('un tubo lleno no admite otra bolita', () => {
    const board = [tube([1, 1, 1, 1]), tube([1])];
    expect(canPour(board, 1, 0, cap)).toBe(false);
  });

  it('el candado no se usa hasta completar el color de la llave, y no se abre solo', () => {
    const closed = [tube([0, 1]), tube([1, 0], 0), tube([])];
    expect(isOpen(closed, 1, 2)).toBe(false);
    expect(canPour(closed, 1, 2, 2)).toBe(false);
    const open = [tube([0, 0]), tube([1, 1], 0), tube([])];
    expect(isOpen(open, 1, 2)).toBe(true);
    const self = [tube([0, 0], 0)];
    expect(isOpen(self, 0, 2)).toBe(false);
  });

  it('en un tubo tapado solo se ve la bolita de arriba', () => {
    const hidden = tube([0, 1, 2], null, true);
    expect(ballHidden(hidden, 0)).toBe(true);
    expect(ballHidden(hidden, 1)).toBe(true);
    expect(ballHidden(hidden, 2)).toBe(false);
    expect(ballHidden(tube([0, 1, 2]), 0)).toBe(false);
  });

  it('una bolita ya vista no vuelve a ser ? aunque la tapen o la muevan', () => {
    const covered = tube([0, 10], null, true);
    covered.hidden = [true, false];
    const donor = tube([10]);
    donor.hidden = [false];
    const empty = tube([]);
    empty.hidden = [];
    expect(pour([covered, donor, empty], 1, 0, 4)).toBe(true);
    expect(covered.balls).toEqual([0, 10, 10]);
    expect(ballHidden(covered, 1)).toBe(false);
    expect(pour([covered, donor, empty], 0, 2, 4)).toBe(true);
    expect(ballHidden(empty, 0)).toBe(false);
    expect(ballHidden(covered, 1)).toBe(false);
  });

  it('se gana cuando cada color llena un tubo', () => {
    expect(isWon([tube([0, 0]), tube([1, 1]), tube([])], 2, 2)).toBe(true);
    expect(isWon([tube([0]), tube([0]), tube([1, 1])], 2, 2)).toBe(false);
  });
});

describe('partida', () => {
  const level: Level = {
    number: 1,
    difficulty: DIFFICULTIES[0],
    capacity: 2,
    colors: 2,
    tubes: [tube([0]), tube([1, 1]), tube([0]), tube([])],
    solution: [{ from: 2, to: 0 }],
  };

  it('deshacer vuelve atrás y reiniciar devuelve los poderes', () => {
    const play = new Session(level);
    expect(play.pour(2, 0)).toBe(true);
    expect(play.won).toBe(true);
    expect(play.undo()).toBe(null);
    const again = new Session(level);
    again.pour(2, 3);
    expect(again.undo()?.moves).toEqual([{ from: 2, to: 3 }]);
    expect(again.tubes[2].balls).toEqual([0]);
    again.addTube();
    again.reveal(0);
    expect(again.restart().sort()).toEqual(['tubo']);
    expect(again.tubes).toHaveLength(4);
  });

  it('una bolita vista sigue vista al taparla y al deshacer una jugada posterior', () => {
    const covered = tube([0, 10, 10], null, true);
    covered.hidden = [true, true, false];
    const empty = tube([]);
    empty.hidden = [];
    const extra = tube([10]);
    extra.hidden = [false];
    const play = new Session({
      number: 13,
      difficulty: DIFFICULTIES[3],
      capacity: 4,
      colors: 2,
      tubes: [covered, empty, extra],
      solution: [],
    });
    expect(play.pour(0, 1)).toBe(true);
    expect(ballHidden(play.tubes[0], 1)).toBe(false);
    expect(play.pour(2, 0)).toBe(true);
    expect(ballHidden(play.tubes[0], 1)).toBe(false);
    play.undo();
    expect(ballHidden(play.tubes[0], 1)).toBe(false);
    play.undo();
    expect(ballHidden(play.tubes[0], 1)).toBe(true);
    expect(play.reveal(0)).toBe(true);
    expect(play.tubes[0].hidden?.every((flag) => !flag)).toBe(true);
    play.undo();
    expect(ballHidden(play.tubes[0], 0)).toBe(true);
  });

  it('3 Bolitas sigue la solución y deshacerla la devuelve entera', () => {
    const play = new Session(generateLevel(1));
    const before = play.tubes.map((t) => [...t.balls]);
    const moves = play.bolitas();
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.length).toBeLessThanOrEqual(BOLITAS_MOVES);
    expect(play.undo()?.power).toBe('bolitas');
    expect(play.tubes.map((t) => t.balls)).toEqual(before);
  });

  it('descubrir enseña un tubo tapado y el tubo extra tiene un tope', () => {
    const found = Array.from({ length: 80 }, (_, n) => generateLevel(n + 6)).find((l) => l.tubes.some((t) => t.covered));
    expect(found).toBeTruthy();
    const play = new Session(found!);
    const index = play.tubes.findIndex((t) => t.covered);
    expect(play.reveal(index)).toBe(true);
    expect(play.tubes[index].covered).toBe(false);
    expect(play.undo()?.power).toBe('descubrir');
    expect(play.tubes[index].covered).toBe(true);
    expect(play.addTube()).toBe(true);
    expect(play.addTube()).toBe(true);
    expect(play.addTube()).toBe(false);
  });
});

describe('diseño de Bolitas', () => {
  it('las seis dificultades tienen los tubos, colores y novedades pedidos', () => {
    const expected = [
      [3, 3, 5, 2, 0, 0],
      [3, 4, 5, 2, 0, 0],
      [5, 4, 7, 2, 0, 0],
      [7, 4, 9, 2, 1, 1],
      [9, 5, 11, 2, 2, 2],
      [12, 5, 14, 2, 3, 3],
    ];
    DIFFICULTIES.forEach((d, i) => {
      expect([d.colors, d.capacity, d.tubes, d.empty, d.locked, d.covered]).toEqual(expected[i]);
      expect(d.tubes).toBe(d.colors + d.empty);
    });
  });

  it('los poderes aparecen poco a poco y se empieza con 10', () => {
    expect(POWER_UNLOCK).toEqual({ tubo: 1, bolitas: 4, descubrir: 8, guia: 12 });
    expect(STARTING_POWERS).toBe(10);
  });

  it('el grafito es más claro que el de Coches, para verse sobre la pared', () => {
    const grafito = BALLS.find((c) => c.id === 'grafito')!;
    expect(grafito.hex).not.toBe('#4A4F5C');
    expect(luminance(grafito.hex)).toBeGreaterThan(luminance('#4A4F5C') + 40);
  });
});

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
}
