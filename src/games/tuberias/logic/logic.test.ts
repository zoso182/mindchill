import { describe, expect, it } from 'vitest';
import { createRng } from '../../../core/rng';
import { computeFlow } from './flow';
import { channels, E, N, outlets, rotateMask, S, shapeFor, tapsBetween, W } from './pieces';
import { Session } from './session';
import type { Board, Cell, Level } from './types';
import { DIFFICULTIES } from '../config';

/** Tablero a mano: cada casilla "forma:giro" ("r0" recta vertical, "c1" curva…) o "#" ocupada. */
function board(rows: string[], sources: Board['sources'], drains: Board['drains']): Board {
  const SHAPE = { r: 'recta', c: 'curva', t: 't', x: 'cruce', p: 'puente' } as const;
  const grid = rows.map((r) => r.split(' '));
  const cells: Cell[] = grid.flat().map((s) =>
    s === '#' ? { kind: 'object', object: 'ratita' } : { kind: 'pipe', shape: SHAPE[s[0] as keyof typeof SHAPE], rot: Number(s[1]) },
  );
  return { cols: grid[0].length, rows: grid.length, cells, sources, drains };
}

describe('piezas', () => {
  it('giran en el sentido de las agujas del reloj', () => {
    expect(rotateMask(N)).toBe(E);
    expect(rotateMask(W)).toBe(N);
    expect(rotateMask(N | E, 2)).toBe(S | W);
  });

  it('el puente lleva dos canales que no cambian al girar', () => {
    expect(channels('puente', 0)).toEqual([N | S, E | W]);
    expect(channels('puente', 3)).toEqual([N | S, E | W]);
  });

  it('cada combinación de salidas tiene su pieza', () => {
    for (let mask = 1; mask < 16; mask++) {
      const bits = [N, E, S, W].filter((d) => mask & d).length;
      if (bits < 2) continue;
      const { shape, rot } = shapeFor(mask);
      expect(outlets(shape, rot)).toBe(mask);
    }
  });

  it('una recta girada media vuelta ya está bien', () => {
    expect(tapsBetween('recta', 2, 0)).toBe(0);
    expect(tapsBetween('recta', 1, 0)).toBe(1);
    expect(tapsBetween('curva', 1, 0)).toBe(3);
  });
});

describe('agua', () => {
  const azul = (x: number, y: number, side: number) => ({ color: 'azul' as const, x, y, side: side as never });
  const rosa = (x: number, y: number, side: number) => ({ color: 'rosa' as const, x, y, side: side as never });

  it('corre de la fuente al destino por piezas que encajan', () => {
    const b = board(['r0', 'r0'], [azul(0, 0, N)], [azul(0, 1, S)]);
    const f = computeFlow(b);
    expect(f.won).toBe(true);
    expect(f.water.map((w) => w[0])).toEqual(['azul', 'azul']);
    expect(f.depth.map((d) => d[0])).toEqual([0, 1]);
    expect(f.leaks).toEqual([]);
  });

  it('gotea por una salida que no encaja y no llega al destino', () => {
    const b = board(['c0', 'r0'], [azul(0, 0, N)], [azul(0, 1, S)]);
    const f = computeFlow(b);
    expect(f.won).toBe(false);
    expect(f.water[1][0]).toBe(null);
    expect(f.leaks).toEqual([{ x: 0, y: 0, side: E, color: 'azul' }]);
  });

  it('no entra en una casilla ocupada: gotea delante', () => {
    const b = board(['r0', '#'], [azul(0, 0, N)], [azul(0, 1, S)]);
    expect(computeFlow(b).leaks).toEqual([{ x: 0, y: 0, side: S, color: 'azul' }]);
  });

  it('la T divide el agua hacia dos destinos', () => {
    // Fuente arriba en el centro; la T reparte a izquierda y derecha, que bajan.
    // c1 = E|S, t2 = W|N|E (la fuente entra por arriba), c2 = S|W.
    const b = board(['c1 t2 c2', 'r0 # r0'], [azul(1, 0, N)], [azul(0, 1, S), azul(2, 1, S)]);
    const f = computeFlow(b);
    expect(f.filled).toEqual([true, true]);
    expect(f.won).toBe(true);
  });

  it('si dos colores llegan a la misma pieza, se bloquea y no pasa ninguno', () => {
    // Azul baja por la izquierda, rosa por la derecha; las dos curvas de abajo se juntan en el centro.
    const b = board(['r0 r1 r0', 'c0 r1 c3', 'r0 r0 r0'], [azul(0, 0, N), rosa(2, 0, N)], [azul(0, 2, S), rosa(2, 2, S)]);
    // La recta horizontal del centro (fila 1) conecta las dos curvas: ahí se encuentran.
    const f = computeFlow(b);
    expect(f.blocked.map((n) => n.cell)).toEqual([4]);
    expect(f.water[4][0]).toBe(null);
    expect(f.won).toBe(false);
  });

  it('el puente cruza dos colores sin mezclarlos', () => {
    // Azul baja por el centro, rosa va de izquierda a derecha por encima.
    const b = board(['c1 r0 c2', 'c0 p0 c3', 'r1 r0 r1'], [azul(1, 0, N), rosa(0, 0, N)], [azul(1, 2, S), rosa(2, 0, N)]);
    // Rosa: entra por (0,0) arriba, baja a (0,1), cruza el puente a (2,1), sube a (2,0) y sale arriba.
    b.cells[0] = { kind: 'pipe', shape: 'recta', rot: 0 };
    b.cells[2] = { kind: 'pipe', shape: 'recta', rot: 0 };
    b.cells[3] = { kind: 'pipe', shape: 'curva', rot: 0 };
    b.cells[5] = { kind: 'pipe', shape: 'curva', rot: 3 };
    const f = computeFlow(b);
    expect(f.water[4]).toEqual(['azul', 'rosa']);
    expect(f.blocked).toEqual([]);
    expect(f.won).toBe(true);
  });

  it('el cruce es una sola conexión: dos colores en él se bloquean', () => {
    const b = board(['r0 r0 r0', 'r1 x0 r1', 'r0 r0 r0'], [azul(1, 0, N), rosa(0, 1, W)], [azul(1, 2, S), rosa(2, 1, E)]);
    const f = computeFlow(b);
    expect(f.blocked.map((n) => n.cell)).toEqual([4]);
  });

  it('el color equivocado no llena un destino: gotea', () => {
    const b = board(['r0'], [rosa(0, 0, N)], [azul(0, 0, S)]);
    const f = computeFlow(b);
    expect(f.filled).toEqual([false]);
    expect(f.leaks).toEqual([{ x: 0, y: 0, side: S, color: 'rosa' }]);
  });
});

/** Partida a mano para probar la sesión: una columna de 3 piezas. */
function tinyLevel(): Level {
  const b = board(['r1', 'c0', 'r0'], [{ color: 'azul', x: 0, y: 0, side: N }], [{ color: 'azul', x: 0, y: 2, side: S }]);
  // La del medio debería ser recta: se cambia por una recta girada (mal puesta).
  b.cells[1] = { kind: 'pipe', shape: 'recta', rot: 3 };
  return { number: 1, difficulty: DIFFICULTIES[0], special: null, environment: 'jardin', board: b, solution: [0, 0, 0], path: [0, 1, 2] };
}

describe('sesión', () => {
  it('tocar gira un cuarto de vuelta y cuenta la jugada', () => {
    const s = new Session(tinyLevel());
    expect(s.tap(0)).toBe(true);
    expect(s.moves).toBe(1);
    expect(s.board.cells[0]).toMatchObject({ rot: 2 });
  });

  it('no se pueden girar casillas ocupadas', () => {
    const level = tinyLevel();
    level.board.cells[1] = { kind: 'object', object: 'lata' };
    expect(new Session(level).tap(1)).toBe(false);
  });

  it('deshacer y reiniciar vuelven atrás', () => {
    const s = new Session(tinyLevel());
    s.tap(1);
    s.tap(1);
    expect(s.undo()).toBe(1);
    expect(s.board.cells[1]).toMatchObject({ rot: 0 });
    s.tap(2);
    s.restart();
    expect(s.board.cells.map((c) => (c.kind === 'pipe' ? c.rot : -1))).toEqual([1, 3, 0]);
    expect(s.moves).toBe(0);
  });

  it('la pista señala la primera pieza mal puesta siguiendo el agua', () => {
    const s = new Session(tinyLevel());
    expect(s.hint()).toEqual({ cell: 0, taps: 1 });
    s.tap(0);
    expect(s.hint()).toEqual({ cell: 1, taps: 1 });
    s.tap(1);
    expect(s.won).toBe(true);
    expect(s.hint()).toBe(null);
    expect(s.tap(2)).toBe(false);
  });

  it('giro automático y fontanero colocan piezas en su sitio', () => {
    const s = new Session(tinyLevel());
    expect(s.autoRotate(0)).toBe(1);
    expect(s.isRight(0)).toBe(true);
    // Queda fija con candado: ya no se puede girar.
    expect(s.canTap(0)).toBe(false);
    expect(s.autoRotate(0)).toBe(-1);
    const fixed = s.plumber(createRng(1), 2);
    expect(fixed).toHaveLength(2);
    for (const c of fixed) expect(s.canTap(c)).toBe(false);
  });
});
