import { describe, expect, it } from 'vitest';
import { createRng } from '../../../core/rng';
import { DIFFICULTIES, type ColorId, type VehicleKind } from '../config';
import { createState, movableVehicles, sortColors, tap } from './engine';
import { cellsOf, exitBlocker, Occupancy } from './grid';
import { balancedQueue, seatsByColor, validateLevel } from './level';
import { difficultyFor, levelSeed } from './progression';
import { Session } from './session';
import type { Dir, Level, Vehicle } from './types';

const car = (id: string, kind: VehicleKind, color: ColorId, x: number, y: number, dir: Dir): Vehicle => ({ id, kind, color, x, y, dir });
const repeat = (color: ColorId, n: number): ColorId[] => Array(n).fill(color);

describe('cuadrícula', () => {
  it('el cuerpo se extiende detrás del frente', () => {
    expect(cellsOf(car('a', 'auto', 'coral', 1, 0, 'N'))).toEqual([[1, 0], [1, 1]]);
    expect(cellsOf(car('b', 'bus', 'coral', 3, 0, 'E'))).toEqual([[3, 0], [2, 0], [1, 0]]);
    expect(cellsOf(car('c', 'auto', 'coral', 1, 1, 'NE'))).toEqual([[1, 1], [0, 2]]);
  });

  it('detecta qué vehículo bloquea la salida', () => {
    const a = car('a', 'auto', 'coral', 0, 1, 'N');
    const b = car('b', 'auto', 'azul', 1, 0, 'E');
    const occ = new Occupancy(4, 4, [a, b]);
    expect(exitBlocker(occ, a)).toBe('b');
    expect(exitBlocker(occ, b)).toBeNull();
  });

  it('un vehículo en diagonal sale si su camino está libre', () => {
    const d = car('d', 'auto', 'coral', 1, 1, 'NE');
    expect(exitBlocker(new Occupancy(4, 4, [d]), d)).toBeNull();
  });

  it('no se puede pasar entre las dos mitades de un vehículo en diagonal', () => {
    const d = car('d', 'auto', 'coral', 1, 1, 'NE');
    const x = car('x', 'auto', 'azul', 1, 0, 'NW'); // ocupa (1,0) y (2,1)
    expect(exitBlocker(new Occupancy(4, 4, [d, x]), d)).toBe('x');
  });
});

describe('validación de niveles', () => {
  const ok: Level = {
    cols: 3,
    rows: 3,
    slots: 2,
    vehicles: [car('a', 'auto', 'coral', 0, 0, 'N'), car('b', 'auto', 'azul', 2, 2, 'S')],
    queue: [...repeat('coral', 4), ...repeat('azul', 4)],
  };

  it('acepta un nivel correcto', () => {
    expect(validateLevel(ok)).toEqual([]);
  });

  it('detecta vehículos superpuestos y fuera del aparcamiento', () => {
    const bad = { ...ok, vehicles: [...ok.vehicles, car('c', 'auto', 'coral', 0, 1, 'N'), car('d', 'auto', 'coral', 5, 5, 'N')] };
    const errors = validateLevel(bad).join(' ');
    expect(errors).toContain('se superpone');
    expect(errors).toContain('se sale');
  });

  it('detecta cuando no cuadran asientos y pasajeros', () => {
    expect(validateLevel({ ...ok, queue: repeat('coral', 8) }).join(' ')).toContain('asientos');
  });

  it('detecta dos vehículos cruzados en X', () => {
    const crossed = {
      ...ok,
      vehicles: [car('a', 'auto', 'coral', 1, 0, 'NE'), car('b', 'auto', 'azul', 1, 1, 'SE')],
    };
    expect(validateLevel(crossed).join(' ')).toContain('diagonal');
  });

  it('la fila equilibrada tiene un pasajero por asiento', () => {
    const vehicles = [car('a', 'bus', 'coral', 0, 3, 'N'), car('b', 'van', 'azul', 1, 2, 'N'), car('c', 'auto', 'verde', 2, 1, 'N')];
    const queue = balancedQueue(vehicles, createRng(1));
    expect(queue).toHaveLength(28);
    const counts = new Map<string, number>();
    for (const c of queue) counts.set(c, (counts.get(c) ?? 0) + 1);
    expect(counts).toEqual(seatsByColor(vehicles));
    expect(balancedQueue(vehicles, createRng(1))).toEqual(queue);
  });
});

describe('reglas del juego', () => {
  const twoCars: Level = {
    cols: 3,
    rows: 3,
    slots: 2,
    vehicles: [car('a', 'auto', 'coral', 0, 0, 'N'), car('b', 'auto', 'azul', 2, 2, 'S')],
    queue: [...repeat('coral', 4), ...repeat('azul', 4)],
  };

  it('el vehículo va a un hueco, se llena y se va', () => {
    const { state, outcome } = tap(createState(twoCars), 'a');
    expect(outcome).toEqual({ type: 'moved', vehicleId: 'a', slot: 0, boarded: 4, departed: ['a'] });
    expect(state.slots).toEqual([null, null]);
    expect(state.queue).toEqual(repeat('azul', 4));
    expect(state.status).toBe('playing');
  });

  it('evita el hueco donde todavía se ve un vehículo yéndose', () => {
    const { outcome } = tap(createState(twoCars), 'a', 1, [0]);
    expect(outcome).toMatchObject({ type: 'moved', slot: 1 });
    // Si no hay otro libre, usa ese igualmente.
    expect(tap(createState(twoCars), 'a', 1, [0, 1]).outcome).toMatchObject({ slot: 0 });
  });

  it('se gana al vaciar aparcamiento y fila', () => {
    let s = createState(twoCars);
    s = tap(s, 'a').state;
    s = tap(s, 'b').state;
    expect(s.status).toBe('won');
  });

  it('un vehículo bloqueado no se mueve y no cambia nada', () => {
    const level: Level = {
      ...twoCars,
      vehicles: [car('a', 'auto', 'coral', 0, 1, 'N'), car('b', 'auto', 'azul', 1, 0, 'E')],
    };
    const start = createState(level);
    const { state, outcome } = tap(start, 'a');
    expect(outcome).toEqual({ type: 'blocked', vehicleId: 'a', blockerId: 'b' });
    expect(state).toBe(start);
  });

  it('los pasajeros suben al vehículo de su color que llegó primero', () => {
    const level: Level = {
      cols: 3,
      rows: 3,
      slots: 3,
      vehicles: [car('a', 'auto', 'coral', 0, 0, 'N'), car('b', 'auto', 'coral', 1, 0, 'N'), car('c', 'auto', 'azul', 2, 0, 'N')],
      queue: [...repeat('azul', 2), ...repeat('coral', 8), ...repeat('azul', 2)],
    };
    let s = createState(level);
    s = tap(s, 'a').state;
    s = tap(s, 'b').state;
    expect(s.slots.map((p) => p?.filled ?? null)).toEqual([0, 0, null]);
    const { state, outcome } = tap(s, 'c');
    expect(outcome).toMatchObject({ boarded: 12, departed: ['a', 'b', 'c'] });
    expect(state.status).toBe('won');
  });

  it('se pierde si los huecos se llenan y nadie puede subir', () => {
    const level: Level = { ...twoCars, slots: 1, queue: [...repeat('azul', 4), ...repeat('coral', 4)] };
    const { state } = tap(createState(level), 'a');
    expect(state.status).toBe('lost');
  });

  it('se pierde si nadie puede salir ni subir', () => {
    const level: Level = {
      cols: 2,
      rows: 2,
      slots: 2,
      vehicles: [car('a', 'auto', 'coral', 0, 1, 'N'), car('b', 'auto', 'azul', 1, 1, 'N')],
      queue: [...repeat('coral', 4), ...repeat('azul', 4)],
    };
    // Dos autos de frente, cada uno bloquea al otro.
    const blocked: Level = {
      ...level,
      cols: 4,
      rows: 1,
      vehicles: [car('a', 'auto', 'coral', 1, 0, 'E'), car('b', 'auto', 'azul', 2, 0, 'W')],
    };
    expect(createState(level).status).toBe('playing');
    expect(createState(blocked).status).toBe('lost');
  });

  it('lista los vehículos que pueden salir', () => {
    const level: Level = {
      ...twoCars,
      vehicles: [car('a', 'auto', 'coral', 0, 1, 'N'), car('b', 'auto', 'azul', 1, 0, 'E')],
    };
    expect(movableVehicles(createState(level))).toEqual(['b']);
  });
});

describe('sesión de juego', () => {
  const level: Level = {
    cols: 3,
    rows: 3,
    slots: 2,
    vehicles: [car('a', 'auto', 'coral', 0, 0, 'N'), car('b', 'auto', 'azul', 2, 2, 'S')],
    queue: [...repeat('azul', 4), ...repeat('coral', 4)],
  };

  it('deshacer vuelve exactamente al estado anterior', () => {
    const session = new Session(level);
    const before = session.state;
    session.tap('a');
    expect(session.canUndo).toBe(true);
    session.undo();
    expect(session.state).toBe(before);
    expect(session.canUndo).toBe(false);
  });

  it('tocar un vehículo bloqueado no cuenta como jugada', () => {
    const session = new Session({ ...level, vehicles: [car('a', 'auto', 'coral', 0, 1, 'N'), car('b', 'auto', 'azul', 1, 0, 'E')] });
    session.tap('a');
    expect(session.moves).toBe(0);
  });

  it('reiniciar vuelve al principio', () => {
    const session = new Session(level);
    session.tap('a');
    session.tap('b');
    expect(session.state.status).toBe('won');
    session.restart();
    expect(session.state.lot).toHaveLength(2);
    expect(session.canUndo).toBe(false);
  });
});

describe('progresión', () => {
  it('cada nivel tiene siempre la misma semilla y dificultad', () => {
    expect(levelSeed(42)).toBe(levelSeed(42));
    expect(difficultyFor(42)).toBe(difficultyFor(42));
    expect(levelSeed(42)).not.toBe(levelSeed(43));
  });

  it('los primeros niveles son suaves', () => {
    expect(difficultyFor(1).id).toBe('super-facil');
    expect(difficultyFor(2).id).toBe('super-facil');
    for (const n of [3, 4, 5]) expect(difficultyFor(n).id).toBe('facil');
  });

  it('después aparecen todas las dificultades, sin un patrón fijo', () => {
    const seen = new Set(Array.from({ length: 500 }, (_, i) => difficultyFor(i + 6).id));
    expect(seen.size).toBe(DIFFICULTIES.length);
    const everyTenth = new Set([10, 20, 30, 40, 50, 60, 70, 80].map((n) => difficultyFor(n).id));
    expect(everyTenth.size).toBeGreaterThan(1);
  });
});

describe('poderes', () => {
  const lvl = (): Level => ({
    cols: 3,
    rows: 4,
    slots: 1,
    vehicles: [car('a', 'auto', 'coral', 0, 0, 'N'), car('b', 'auto', 'azul', 1, 0, 'N'), car('c', 'auto', 'verde', 1, 3, 'N')],
    queue: [...repeat('azul', 4), ...repeat('verde', 4), ...repeat('coral', 4)],
  });

  it('hueco extra: se añade y deshacer lo devuelve', () => {
    const s = new Session(lvl());
    s.tap('a');
    expect(s.state.status).toBe('lost');
    s.addSlot();
    expect(s.state.status).toBe('playing');
    expect(s.state.slots).toHaveLength(2);
    expect(s.undo()).toEqual({ power: 'hueco' });
    expect(s.state.slots).toHaveLength(1);
  });

  it('grúa: sale aunque esté bloqueado y se lleva a los de su color', () => {
    const s = new Session(lvl());
    // "c" (verde) está bloqueado por "b".
    expect(new Session(lvl()).tap('c').type).toBe('blocked');
    const r = s.crane('c')!;
    expect(r.taken).toEqual([4, 5, 6, 7]);
    expect(s.state.lot.map((v) => v.id)).toEqual(['a', 'b']);
    expect(s.state.queue).toEqual([...repeat('azul', 4), ...repeat('coral', 4)]);
    expect(s.usedPowers).toBe(true);
    expect(s.moves).toBe(0);
  });

  it('ordenar: los libres reciben los colores que se necesitan antes, sin cambiar asientos', () => {
    const level = lvl();
    level.queue = [...repeat('verde', 4), ...repeat('azul', 4), ...repeat('coral', 4)];
    const before = createState(level);
    const after = sortColors(before);
    // Libres: a y b; el primero que hace falta es verde.
    const free = movableVehicles(after).map((id) => after.lot.find((v) => v.id === id)!.color);
    expect(free).toContain('verde');
    expect(seatsByColor(after.lot)).toEqual(seatsByColor(before.lot));
  });

  it('rellenar: los aparcados se llenan con los suyos y se liberan los huecos', () => {
    const level = lvl();
    level.slots = 2;
    level.queue = [...repeat('verde', 4), ...repeat('coral', 2), ...repeat('azul', 4), ...repeat('coral', 2)];
    const s = new Session(level);
    s.tap('a');
    s.tap('b');
    expect(s.state.slots.every((p) => p !== null)).toBe(true);
    const { taken } = s.fill();
    expect(taken.map((t) => t.index).sort((a, b) => a - b)).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
    expect(s.state.slots.every((p) => p === null)).toBe(true);
    expect(s.state.queue).toEqual(repeat('verde', 4));
  });

  it('imán: suben los de su color aunque no estén al frente', () => {
    const level = lvl();
    level.slots = 2;
    level.queue = [...repeat('verde', 4), ...repeat('coral', 4), ...repeat('azul', 4)];
    const s = new Session(level);
    s.tap('a');
    expect(s.state.slots[0]!.filled).toBe(0);
    s.magnet(24);
    expect(s.state.slots[0]).toBeNull();
    expect(s.state.queue).toEqual([...repeat('verde', 4), ...repeat('azul', 4)]);
    // Con el imán activo, al aparcar "b" suben los azules.
    s.tap('b', 24);
    expect(s.state.queue).toEqual(repeat('verde', 4));
  });

  it('revelar: marca el estado y deshacer lo devuelve', () => {
    const s = new Session(lvl());
    s.reveal();
    expect(s.state.revealed).toBe(true);
    expect(s.undo()).toEqual({ power: 'revelar' });
    expect(s.state.revealed).toBeFalsy();
  });

  it('hueco gratis al perder: no es un poder y no cuenta como jugada', () => {
    const s = new Session(lvl());
    s.tap('a');
    s.addSlot(true);
    expect(s.state.slots).toHaveLength(2);
    expect(s.moves).toBe(1);
    expect(s.undo()).toEqual({ power: undefined });
  });

  it('reiniciar devuelve los poderes usados', () => {
    const s = new Session(lvl());
    s.addSlot();
    s.sortColors();
    expect(s.restart().sort()).toEqual(['hueco', 'ordenar']);
  });
});

describe('candados y obstáculos', () => {
  it('un coche con candado no sale hasta que se va el de la llave', () => {
    const level: Level = {
      cols: 3,
      rows: 3,
      slots: 3,
      vehicles: [{ ...car('a', 'auto', 'coral', 0, 0, 'N'), lockedBy: 'b' }, car('b', 'auto', 'azul', 2, 0, 'N')],
      queue: [...repeat('coral', 4), ...repeat('azul', 4)],
    };
    const s = new Session(level);
    expect(s.tap('a')).toEqual({ type: 'locked', vehicleId: 'a', keyId: 'b' });
    expect(s.tap('b').type).toBe('moved');
    expect(s.tap('a').type).toBe('moved');
    expect(s.state.status).toBe('won');
  });

  it('los obstáculos bloquean y nunca se mueven', () => {
    const level: Level = {
      cols: 3,
      rows: 4,
      slots: 2,
      vehicles: [car('a', 'auto', 'coral', 1, 2, 'N'), car('b', 'auto', 'azul', 0, 1, 'N')],
      obstacles: [{ id: 'o1', kind: 'obras', x: 1, y: 0, w: 1, h: 1, arrow: 'N' }],
      queue: [...repeat('azul', 4), ...repeat('coral', 4)],
    };
    expect(validateLevel(level)).toEqual([]);
    const s = new Session(level);
    expect(s.tap('a')).toEqual({ type: 'blocked', vehicleId: 'a', blockerId: 'o1' });
    s.tap('b');
    expect(s.state.status).toBe('lost');
  });
});

describe('desvíos', () => {
  const obs = (arrow: Dir) => [{ id: 'o1', kind: 'obras' as const, x: 2, y: 0, w: 1, h: 1, arrow }];

  it('el coche que llega a un desvío gira hacia la flecha y sale', async () => {
    const { exitPath } = await import('./grid');
    // Coche en (2,3) mirando al norte; obstáculo en (2,0) con flecha al este.
    const a = car('a', 'auto', 'coral', 2, 3, 'N');
    const path = exitPath(new Occupancy(5, 5, [a], obs('E')), a);
    expect(path.blocker).toBeNull();
    expect(path.turns).toEqual([{ at: 2, dir: 'E', obstacle: 'o1' }]);
    expect(path.cells.at(-1)).toEqual([4, 1]);
  });

  it('tras el desvío, otro coche puede bloquearlo', () => {
    const a = car('a', 'auto', 'coral', 2, 3, 'N');
    const b = car('b', 'auto', 'azul', 3, 1, 'N');
    expect(exitBlocker(new Occupancy(5, 5, [a, b], obs('E')), a)).toBe('b');
  });

  it('si la flecha apunta por donde vino, vuelve hacia atrás', async () => {
    const { exitPath } = await import('./grid');
    const a = car('a', 'auto', 'coral', 2, 2, 'N');
    const path = exitPath(new Occupancy(5, 5, [a], obs('S')), a);
    expect(path.blocker).toBeNull();
    expect(path.dir).toBe('S');
  });

  it('si la flecha apunta contra el propio obstáculo, bloquea', () => {
    const a = car('a', 'auto', 'coral', 2, 2, 'N');
    expect(exitBlocker(new Occupancy(5, 5, [a], obs('N')), a)).toBe('o1');
  });
});

describe('emergencias', () => {
  const level = (): Level => ({
    cols: 4,
    rows: 4,
    slots: 3,
    vehicles: [
      { ...car('amb', 'ambulancia', 'medico', 0, 0, 'N'), deadline: 2 },
      car('a', 'auto', 'coral', 2, 0, 'N'),
      car('b', 'auto', 'azul', 3, 0, 'N'),
    ],
    queue: [...repeat('coral', 4), ...repeat('azul', 2), ...repeat('medico', 4), ...repeat('azul', 2)],
  });

  it('médicos y bomberos suben aunque no estén al frente', () => {
    const s = new Session(level());
    s.tap('amb');
    expect(s.state.queue).toEqual([...repeat('coral', 4), ...repeat('azul', 4)]);
    expect(s.state.slots[0]).toBeNull();
  });

  it('si la emergencia no sale a tiempo, se pierde; con jugadas extra se sigue', () => {
    const s = new Session(level());
    s.tap('a');
    expect(s.state.status).toBe('playing');
    s.tap('b');
    expect(s.state.status).toBe('lost');
    s.extendDeadlines(5);
    expect(s.state.status).toBe('playing');
    expect(s.state.lot.find((v) => v.id === 'amb')!.deadline).toBe(7);
    expect(s.moves).toBe(2);
  });
});

describe('ayudas', () => {
  it('cuenta cuánto puede avanzar un vehículo antes de chocar', async () => {
    const { freeSteps } = await import('./grid');
    const a = car('a', 'auto', 'coral', 0, 4, 'N');
    const b = car('b', 'auto', 'azul', 0, 1, 'E');
    expect(freeSteps(new Occupancy(3, 6, [a, b]), a)).toBe(2);
  });
});
