import { difficultyIndex, levelSeed } from '../../../core/difficulty';
import { createRng, type Rng } from '../../../core/rng';
import {
  BIG_NETWORK,
  DIFFICULTIES,
  ENVIRONMENT_ORDER,
  ENVIRONMENTS,
  SPECIALS,
  WATER,
  type Difficulty,
  type EnvironmentId,
  type PieceShape,
  type SpecialId,
} from '../config';
import { computeFlow } from './flow';
import { E, N, opposite, S, sameOutlets, shapeFor, STEP, W, type Dir } from './pieces';
import type { Board, Cell, Level, Port } from './types';

/**
 * Generador de niveles infinitos con solución garantizada.
 *
 * 1. Se colocan las casillas ocupadas.
 * 2. Se traza el camino de cada color, de su fuente (arriba) a su destino
 *    (abajo), con la longitud y los giros que pide la dificultad. Si hace
 *    falta, un color pasa por encima de otro con un puente.
 * 3. Se añaden las bifurcaciones (T): ramas que salen de un camino hacia
 *    otro destino del mismo color.
 * 4. El resto del tablero se rellena con tuberías que no forman parte de
 *    la solución.
 * 5. Se desordenan los giros. Como la solución se construyó antes de
 *    desordenar, siempre existe.
 */

/** Sal para que la dificultad de Tuberías no coincida con la de Coches en el mismo nivel. */
const SALT = 0x7b1d3a57;

/** Lo que el generador necesita saber para armar un tablero. */
export interface Spec {
  cols: number;
  rows: number;
  colors: number;
  branches: number;
  obstacles: number;
  /** Parte de las casillas libres que debe recorrer cada camino principal, repartida entre los colores. */
  path: readonly [number, number];
  bridges: number;
  crosses: boolean;
  fillers: Partial<Record<PieceShape, number>>;
  /** "Solo curvas": cada casilla del camino gira. */
  onlyCurves: boolean;
  objects: readonly string[];
}

export interface Built {
  board: Board;
  solution: number[];
  path: number[];
}

const SPECIAL_CHANCE = 0.12;

export function difficultyFor(level: number): Difficulty {
  return DIFFICULTIES[difficultyIndex(level, SALT)];
}

/** ¿Es un nivel especial? Cuál, o `null`. Siempre igual para el mismo nivel. */
export function specialFor(level: number): SpecialId | null {
  if (level <= 5) return null;
  const rng = createRng(levelSeed(level) ^ SALT ^ 0x2c1b3c6d);
  if (rng.next() >= SPECIAL_CHANCE) return null;
  return rng.pick(Object.keys(SPECIALS) as SpecialId[]);
}

/** Los ambientes van rotando nivel a nivel. */
export const environmentFor = (level: number): EnvironmentId => ENVIRONMENT_ORDER[(level - 1) % ENVIRONMENT_ORDER.length];

export function specFor(d: Difficulty, special: SpecialId | null, env: EnvironmentId, rng: Rng): Spec {
  const [cols, rows] = rng.pick(d.sizes);
  const between = ([min, max]: readonly [number, number]) => min + rng.int(max - min + 1);
  const spec: Spec = {
    cols,
    rows,
    colors: d.colors,
    branches: between(d.branches),
    obstacles: between(d.obstacles),
    path: d.path,
    bridges: d.bridges,
    crosses: d.crosses,
    fillers: d.fillers,
    onlyCurves: false,
    objects: ENVIRONMENTS[env].objects,
  };
  if (special === 'solo-curvas') {
    Object.assign(spec, { onlyCurves: true, colors: Math.min(spec.colors, 2), branches: 0, bridges: 0, crosses: false, fillers: { curva: 1 } });
  } else if (special === 'ratitas') {
    Object.assign(spec, { obstacles: Math.round(cols * rows * 0.2), colors: Math.min(spec.colors, 2), bridges: 0, path: [0.4, 0.65] });
  } else if (special === 'gran-red') {
    const [bc, br] = rng.pick(BIG_NETWORK.sizes);
    Object.assign(spec, {
      cols: bc,
      rows: br,
      colors: BIG_NETWORK.colors,
      branches: between(BIG_NETWORK.branches),
      path: BIG_NETWORK.path,
      crosses: BIG_NETWORK.crosses,
      bridges: 0,
      fillers: { recta: 2, curva: 3, t: 1 },
    });
  }
  return spec;
}

export function generateLevel(number: number): Level {
  const difficulty = difficultyFor(number);
  const special = specialFor(number);
  const environment = environmentFor(number);
  const rng = createRng(levelSeed(number) ^ SALT);
  const spec = specFor(difficulty, special, environment, rng);
  // Si un tablero no sale, se prueba otra vez; cada tanto se afloja lo que pide.
  for (let attempt = 0; ; attempt++) {
    const relax = Math.floor(attempt / 40);
    const tryRng = createRng(levelSeed(number) + attempt * 7919);
    const s = relax === 0 ? spec : relaxed(spec, relax);
    const built = build(tryRng, s);
    if (built) return { number, difficulty, special, environment, ...built };
  }
}

/** Versión más suave de lo pedido: caminos más cortos, menos ramas y menos casillas ocupadas. */
function relaxed(spec: Spec, step: number): Spec {
  return {
    ...spec,
    path: [Math.max(0, spec.path[0] - 0.1 * step), Math.max(0.2, spec.path[1] - 0.05 * step)],
    branches: Math.max(0, spec.branches - step),
    obstacles: Math.max(0, spec.obstacles - step),
    colors: step >= 4 ? Math.max(1, spec.colors - 1) : spec.colors,
  };
}

const FREE = -1;
const OBJECT = -2;

/** Muestra ordenada de `k` números distintos entre 0 y n-1. */
function sample(rng: Rng, n: number, k: number): number[] {
  return rng
    .shuffle(Array.from({ length: n }, (_, i) => i))
    .slice(0, k)
    .sort((a, b) => a - b);
}

const axis = (d: Dir) => (d === N || d === S ? 0 : 1);
const DIR_LIST: Dir[] = [N, E, S, W];

export function build(rng: Rng, spec: Spec): Built | null {
  const { cols, rows } = spec;
  const total = cols * rows;
  const colors = Math.min(spec.colors, WATER.length, cols);
  const branches = Math.min(spec.branches, cols - colors);
  const idx = (x: number, y: number) => y * cols + x;
  const xy = (i: number) => [i % cols, Math.floor(i / cols)] as const;
  const owner = new Int8Array(total).fill(FREE);
  const mask = new Uint8Array(total);
  const bridge = new Uint8Array(total);

  // Fuentes arriba y destinos abajo, en columnas distintas.
  const srcCols = sample(rng, cols, colors);
  const dstCols = sample(rng, cols, colors);
  // Sin puentes los caminos no se pueden cruzar: cada destino en el mismo orden que su fuente.
  const order = Array.from({ length: colors }, (_, i) => i);
  // Con puentes, algunos destinos cambian de lugar con el vecino: esos caminos se cruzan.
  for (let b = 0; b < spec.bridges && colors >= 2; b++) {
    if (rng.next() >= 0.6) continue;
    const i = rng.int(colors - 1);
    [order[i], order[i + 1]] = [order[i + 1], order[i]];
  }
  const starts = srcCols.map((x) => idx(x, 0));
  const goals = order.map((k) => idx(dstCols[k], rows - 1));
  const reserved = new Set([...starts, ...goals]);

  // 1. Casillas ocupadas, lejos de fuentes y destinos.
  const spots = rng.shuffle(Array.from({ length: total }, (_, i) => i).filter((i) => !reserved.has(i)));
  for (const i of spots.slice(0, spec.obstacles)) owner[i] = OBJECT;

  const free = total - spec.obstacles;
  const share = (f: number) => Math.round((f * free) / colors);

  let bridgesLeft = spec.bridges;
  const pathOrder: number[] = [];

  /** ¿Se puede ir de a a b por casillas libres? (para no encerrar a los colores que faltan). */
  const reachable = (a: number, b: number, extra: ReadonlySet<number>): boolean => {
    const seen = new Set([a]);
    const queue = [a];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      if (cur === b) return true;
      const [x, y] = xy(cur);
      for (const d of DIR_LIST) {
        const [dx, dy] = STEP[d];
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const n = idx(nx, ny);
        // Las casillas de fuentes y destinos de otros colores tampoco se pueden pisar.
        if (seen.has(n) || ((owner[n] !== FREE || reserved.has(n)) && !extra.has(n))) continue;
        seen.add(n);
        queue.push(n);
      }
    }
    return false;
  };

  /**
   * Camino de casillas libres desde `start` (al que el agua entra viajando
   * en `travel`) hasta `goal`, del que sale viajando hacia `exit`.
   * Puede pasar por encima de otro color con un puente.
   */
  const route = (start: number, travel: Dir, goal: number, exit: Dir, minLen: number, maxLen: number, color: number) => {
    const cells = [start];
    const bridges: number[] = [];
    const visited = new Set([start]);
    let budget = 5000;
    const man = (a: number) => {
      const [ax, ay] = xy(a);
      const [gx, gy] = xy(goal);
      return Math.abs(ax - gx) + Math.abs(ay - gy);
    };
    const open = (n: number) => owner[n] === FREE && !visited.has(n) && (!reserved.has(n) || n === goal);
    const dfs = (cur: number, dir: Dir, len: number): boolean => {
      if (--budget < 0) return false;
      if (cur === goal) return len >= minLen && (!spec.onlyCurves || axis(dir) !== axis(exit));
      const [x, y] = xy(cur);
      // Mientras el camino es corto, pasea al azar; cuando ya es bastante largo, va hacia el destino.
      let dirs = rng.shuffle(DIR_LIST);
      if (len + man(cur) >= minLen) {
        const toward = (d: Dir) => {
          const [dx, dy] = STEP[d];
          const [gx2, gy2] = xy(goal);
          return Math.abs(x + dx - gx2) + Math.abs(y + dy - gy2);
        };
        dirs = dirs.sort((a, b) => toward(a) - toward(b));
      }
      for (const d of dirs) {
        if (spec.onlyCurves && axis(d) === axis(dir)) continue;
        const [dx, dy] = STEP[d];
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const n = idx(nx, ny);
        if (open(n)) {
          if (len + 1 + man(n) > maxLen) continue;
          visited.add(n);
          cells.push(n);
          if (dfs(n, d, len + 1)) return true;
          cells.pop();
          visited.delete(n);
          continue;
        }
        // Puente: cruzar en línea recta una tubería recta de otro color.
        const straight = axis(d) === 0 ? E | W : N | S;
        if (bridgesLeft - bridges.length <= 0 || spec.onlyCurves) continue;
        if (owner[n] < 0 || owner[n] === color || bridge[n] || reserved.has(n) || mask[n] !== straight) continue;
        const fx = nx + dx;
        const fy = ny + dy;
        if (fx < 0 || fy < 0 || fx >= cols || fy >= rows) continue;
        const f = idx(fx, fy);
        if (!open(f) || len + 2 + man(f) > maxLen) continue;
        visited.add(f);
        cells.push(n, f);
        bridges.push(n);
        if (dfs(f, d, len + 2)) return true;
        bridges.pop();
        cells.pop();
        cells.pop();
        visited.delete(f);
      }
      return false;
    };
    // Una casilla de salida que gira cuenta: con "solo curvas" la primera ya debe girar.
    if (spec.onlyCurves && start === goal) return null;
    return dfs(start, travel, 1) ? { cells, bridges } : null;
  };

  /** Marca un camino en el tablero: salidas de cada casilla y su color. */
  const lay = (cells: number[], bridges: number[], color: number, enter: Dir | 0, exit: Dir) => {
    const isBridge = new Set(bridges);
    if (enter) mask[cells[0]] |= enter;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (isBridge.has(c)) {
        bridge[c] = 1;
        continue;
      }
      owner[c] = color;
      if (!pathOrder.includes(c)) pathOrder.push(c);
      const next = cells[i + 1];
      if (next === undefined) continue;
      const [x, y] = xy(c);
      const [nx, ny] = xy(next);
      const d = DIR_LIST.find((dd) => STEP[dd][0] === Math.sign(nx - x) && STEP[dd][1] === Math.sign(ny - y))!;
      mask[c] |= d;
      // Tras un puente, la casilla siguiente es la de después del puente.
      const landing = isBridge.has(next) ? cells[i + 2] : next;
      mask[landing] |= opposite(d);
    }
    mask[cells[cells.length - 1]] |= exit;
  };

  // Colores cuyo destino quedó cambiado de orden: esos sí tendrán que cruzarse con un puente.
  const gx = goals.map((g) => xy(g)[0]);
  const crossing = gx.map((x, j) => gx.some((o, i) => (i < j && o > x) || (i > j && o < x)));

  // 2. Caminos principales, de izquierda a derecha.
  for (let k = 0; k < colors; k++) {
    const [sx] = xy(starts[k]);
    const [gx] = xy(goals[k]);
    const man = Math.abs(sx - gx) + rows - 1;
    const minLen = Math.max(man + 1, share(spec.path[0]));
    const maxLen = Math.max(minLen + 2, share(spec.path[1]));
    let laid = false;
    for (let tries = 0; tries < 12 && !laid; tries++) {
      // Si no sale, se permite un camino algo más largo (para rodear casillas ocupadas).
      const r = route(starts[k], S, goals[k], S, minLen, maxLen + 2 * tries, k);
      if (!r) continue;
      // No dejar encerrado a ningún color que falta por trazar.
      const later = Array.from({ length: colors - k - 1 }, (_, j) => k + 1 + j);
      const taken = new Set(r.cells);
      const blocks = later.some((j) => {
        for (const c of taken) if (owner[c] === FREE) owner[c] = 99;
        const ok = reachable(starts[j], goals[j], new Set([starts[j], goals[j]]));
        for (const c of taken) if (owner[c] === 99) owner[c] = FREE;
        // Solo un color que tiene que cruzarse con otro puede contar con un puente.
        return !ok && (!crossing[j] || bridgesLeft - r.bridges.length <= 0);
      });
      if (blocks) continue;
      lay(r.cells, r.bridges, k, N, S);
      bridgesLeft -= r.bridges.length;
      laid = true;
    }
    if (!laid) return null;
  }

  // 3. Bifurcaciones: ramas en T hacia otro destino del mismo color.
  const drains: Port[] = goals.map((g, k) => ({ color: WATER[k].id, x: xy(g)[0], y: rows - 1, side: S }));
  let grown = 0;
  for (let b = 0; b < branches; b++) {
    let done = false;
    const ends = rng.shuffle(
      Array.from({ length: cols }, (_, x) => idx(x, rows - 1)).filter((i) => owner[i] === FREE && !reserved.has(i)),
    );
    for (const goal of ends.slice(0, 4)) {
      const joints = rng.shuffle(pathOrder.filter((c) => !bridge[c] && popcount(mask[c]) < (spec.crosses ? 4 : 3)));
      for (const joint of joints.slice(0, 12)) {
        const [jx, jy] = xy(joint);
        for (const d of rng.shuffle(DIR_LIST)) {
          if (mask[joint] & d) continue;
          // Un cruce solo si la dificultad lo permite (y la pieza ya era una T).
          if (popcount(mask[joint]) === 3 && !spec.crosses) continue;
          const [dx, dy] = STEP[d];
          const nx = jx + dx;
          const ny = jy + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const start = idx(nx, ny);
          if (owner[start] !== FREE || (reserved.has(start) && start !== goal)) continue;
          const [gx, gy] = xy(goal);
          const man = Math.abs(nx - gx) + Math.abs(ny - gy);
          reserved.add(goal);
          const r = route(start, d, goal, S, man + 1, man + 5, owner[joint]);
          if (!r) {
            reserved.delete(goal);
            continue;
          }
          mask[joint] |= d;
          lay(r.cells, r.bridges, owner[joint], opposite(d), S);
          bridgesLeft -= r.bridges.length;
          drains.push({ color: WATER[owner[joint]].id, x: gx, y: gy, side: S });
          done = true;
          break;
        }
        if (done) break;
      }
      if (done) break;
    }
    if (done) grown++;
  }
  // Si no entra ninguna rama de las pedidas, este tablero no sirve (la dificultad pide T).
  if (branches > 0 && grown === 0) return null;

  // 4. Piezas: las del camino según sus salidas, el resto de relleno.
  const fillers = Object.entries(spec.fillers) as [PieceShape, number][];
  const weight = fillers.reduce((s, [, w]) => s + w, 0);
  const pickFiller = (): PieceShape => {
    let roll = rng.next() * weight;
    for (const [shape, w] of fillers) if ((roll -= w) < 0) return shape;
    return fillers[0][0];
  };
  const cells: Cell[] = [];
  const solution: number[] = [];
  for (let i = 0; i < total; i++) {
    if (owner[i] === OBJECT) {
      cells.push({ kind: 'object', object: rng.pick(spec.objects) });
      solution.push(-1);
    } else if (bridge[i]) {
      cells.push({ kind: 'pipe', shape: 'puente', rot: 0 });
      solution.push(0);
    } else if (owner[i] >= 0) {
      const { shape, rot } = shapeFor(mask[i]);
      cells.push({ kind: 'pipe', shape, rot });
      solution.push(rot);
    } else {
      const rot = rng.int(4);
      cells.push({ kind: 'pipe', shape: pickFiller(), rot });
      solution.push(rot);
    }
  }
  const board: Board = {
    cols,
    rows,
    cells,
    sources: starts.map((s, k) => ({ color: WATER[k].id, x: xy(s)[0], y: 0, side: N })),
    drains,
  };

  // La solución tiene que funcionar tal cual: todo lleno, sin goteos ni bloqueos.
  const solved = computeFlow(board);
  if (!solved.won || solved.leaks.length || solved.blocked.length) return null;

  // 5. Desordenar: la mayoría de las piezas del camino deben quedar mal.
  scramble(rng, board, solution, pathOrder);
  if (computeFlow(board).won) return null;
  return { board, solution, path: pathOrder.filter((c) => !bridge[c]) };
}

const popcount = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);

function scramble(rng: Rng, board: Board, solution: number[], path: number[]): void {
  board.cells.forEach((c) => {
    if (c.kind === 'pipe') c.rot = rng.int(4);
  });
  // Las piezas del camino que quedaron bien se vuelven a girar casi siempre.
  for (const i of path) {
    const c = board.cells[i];
    if (c.kind !== 'pipe' || c.shape === 'cruce' || c.shape === 'puente') continue;
    if (sameOutlets(c.shape, c.rot, solution[i]) && rng.next() < 0.85) c.rot = (solution[i] + 1 + rng.int(c.shape === 'recta' ? 1 : 3) * (c.shape === 'recta' ? 2 : 1)) % 4;
  }
}
