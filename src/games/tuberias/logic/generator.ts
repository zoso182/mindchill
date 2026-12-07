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
import type { Board, Cell, Level, Port, PortCell } from './types';

/**
 * Generador de niveles infinitos con solución garantizada.
 *
 * 1. Se colocan las casillas ocupadas.
 * 2. Se traza el camino de cada color, de su fuente (arriba, en un costado
 *    o dentro del tablero) a su destino (abajo, en un costado o dentro),
 *    con la longitud y los giros que pide la dificultad. Si hace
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
  /** Probabilidad de que cada fuente o destino vaya en un costado o dentro del tablero. */
  ports: { side: number; inside: number };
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
    ports: d.ports,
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
/** Casilla con una fuente o un destino dentro del tablero. */
const PORT = -3;
/** Fuentes y destinos dentro del tablero, como mucho. */
const MAX_INSIDE = 2;
/** Punta que irá dentro del tablero: su lugar se decide al trazar el camino. */
const OPEN = -2;

/**
 * Punta de un camino: `cell` es su casilla de tubería; `dir`, hacia dónde
 * viaja el agua al entrar (fuente) o al salir (destino); `port`, la casilla
 * del puerto si está dentro del tablero (-1 si está en un borde; `OPEN`
 * mientras no se sabe dónde quedará).
 */
interface End {
  cell: number;
  dir: Dir;
  port: number;
}

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);

const axis = (d: Dir) => (d === N || d === S ? 0 : 1);
const DIR_LIST: Dir[] = [N, E, S, W];

export function build(rng: Rng, spec: Spec): Built | null {
  const { cols, rows } = spec;
  const total = cols * rows;
  const colors = Math.min(spec.colors, WATER.length, cols);
  const branches = Math.min(spec.branches, cols - colors);
  const idx = (x: number, y: number) => y * cols + x;
  const xy = (i: number) => [i % cols, Math.floor(i / cols)] as const;
  /** Puerto de una punta: la casilla de tubería y el lado que da hacia él. */
  const toPort = (e: End, color: number): Port => {
    const [x, y] = xy(e.cell);
    return e.port >= 0 ? { color: WATER[color].id, x, y, side: e.dir, inside: true } : { color: WATER[color].id, x, y, side: e.dir };
  };
  const owner = new Int8Array(total).fill(FREE);
  const mask = new Uint8Array(total);
  const bridge = new Uint8Array(total);

  const inBoard = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;
  /** Casillas ya tomadas por fuentes y destinos (la de tubería y la del propio puerto). */
  const used = new Set<number>();
  const portCells = new Map<number, PortCell>();

  /** ¿Dónde va? Arriba/abajo, en un costado o dentro, según la dificultad. */
  let insideLeft = MAX_INSIDE;
  const rollKind = (allowInside = true): 'edge' | 'side' | 'inside' => {
    const r = rng.next();
    if (r < spec.ports.inside && insideLeft > 0 && allowInside) {
      insideLeft--;
      return 'inside';
    }
    return r < spec.ports.inside + spec.ports.side ? 'side' : 'edge';
  };

  /**
   * Lugares posibles para una fuente (`source`) o un destino de cierto tipo.
   * Fuentes: arriba, en la mitad de arriba de un costado, o dentro.
   * Destinos: abajo, en la mitad de abajo de un costado, o dentro.
   */
  const slots = (role: 'source' | 'drain', kind: 'edge' | 'side' | 'inside'): End[] => {
    const list: End[] = [];
    const half = Math.floor(rows / 2);
    if (kind === 'edge') {
      const y = role === 'source' ? 0 : rows - 1;
      for (let x = 0; x < cols; x++) list.push({ cell: idx(x, y), dir: S, port: -1 });
    } else if (kind === 'side') {
      const ys = role === 'source' ? range(0, half) : range(rows - half, rows);
      for (const y of ys) {
        list.push({ cell: idx(0, y), dir: role === 'source' ? E : W, port: -1 });
        list.push({ cell: idx(cols - 1, y), dir: role === 'source' ? W : E, port: -1 });
      }
    } else {
      // Dentro: la casilla del puerto lejos del borde, y su tubería al lado.
      for (let y = 1; y < rows - 1; y++)
        for (let x = 1; x < cols - 1; x++)
          for (const d of DIR_LIST) {
            const [dx, dy] = STEP[d];
            if (!inBoard(x + dx, y + dy)) continue;
            // Fuente: el agua sale hacia `d`. Destino: llega viajando al revés.
            list.push(role === 'source' ? { cell: idx(x + dx, y + dy), dir: d, port: idx(x, y) } : { cell: idx(x + dx, y + dy), dir: opposite(d), port: idx(x, y) });
          }
    }
    return rng.shuffle(list).filter((e) => !used.has(e.cell) && (e.port < 0 || !used.has(e.port)));
  };

  /**
   * Una punta en el borde, o una que irá dentro: esa no se coloca todavía.
   * Su camino sale desde la otra punta y el puerto queda donde termine, así
   * nunca estorba antes de tiempo.
   */
  const place = (role: 'source' | 'drain', kind: 'edge' | 'side' | 'inside'): End | null => {
    if (kind === 'inside') return { cell: -1, dir: S, port: OPEN };
    const e = slots(role, kind)[0] ?? slots(role, 'edge')[0];
    if (!e) return null;
    used.add(e.cell);
    if (e.port >= 0) used.add(e.port);
    return e;
  };

  // Fuentes y destinos de cada color.
  const srcEnds: End[] = [];
  const dstEnds: End[] = [];
  for (let k = 0; k < colors; k++) {
    const src = place('source', rollKind());
    // Como mucho una punta de cada color dentro del tablero.
    const dst = place('drain', rollKind(src?.port !== OPEN));
    if (!src || !dst) return null;
    srcEnds.push(src);
    dstEnds.push(dst);
  }
  // Los colores con las dos puntas en el borde no se pueden cruzar sin
  // puente: se emparejan fuentes y destinos de modo que los caminos, vistos
  // alrededor del tablero, queden anidados y nunca intercalados.
  const onEdge = range(0, colors).filter((k) => srcEnds[k].port === -1 && dstEnds[k].port === -1);
  const around = (e: End, role: 'source' | 'drain') => {
    const [x, y] = xy(e.cell);
    const side = role === 'source' ? opposite(e.dir) : e.dir;
    if (side === N) return x + 0.5;
    if (side === E) return cols + y + 0.5;
    if (side === S) return cols + rows + (cols - x - 0.5);
    return 2 * cols + rows + (rows - y - 0.5);
  };
  const items = [
    ...onEdge.map((k) => ({ k, src: true, end: srcEnds[k], pos: around(srcEnds[k], 'source') })),
    ...onEdge.map((k) => ({ k, src: false, end: dstEnds[k], pos: around(dstEnds[k], 'drain') })),
  ].sort((a, b) => a.pos - b.pos);
  const matched = new Set<number>();
  const stack: number[] = [];
  for (let i = 0; i < items.length * 2; i++) {
    const j = i % items.length;
    if (matched.has(j)) continue;
    const top = stack[stack.length - 1];
    if (top !== undefined && items[top].src !== items[j].src) {
      stack.pop();
      matched.add(top).add(j);
      const [si, di] = items[top].src ? [top, j] : [j, top];
      dstEnds[items[si].k] = items[di].end;
    } else if (!stack.includes(j)) stack.push(j);
  }
  const classic = onEdge.filter((k) => srcEnds[k].dir === S && dstEnds[k].dir === S);
  const bySrc = [...classic].sort((a, b) => srcEnds[a].cell - srcEnds[b].cell);
  // …salvo los que cambian de lugar con el vecino: esos se cruzan con un puente.
  const crossing = range(0, colors).map(() => false);
  for (let b = 0; b < spec.bridges && bySrc.length >= 2; b++) {
    if (rng.next() >= 0.6) continue;
    const i = rng.int(bySrc.length - 1);
    const [p, q] = [bySrc[i], bySrc[i + 1]];
    [dstEnds[p], dstEnds[q]] = [dstEnds[q], dstEnds[p]];
    crossing[p] = crossing[q] = true;
  }
  const reserved = new Set([...srcEnds, ...dstEnds].map((e) => e.cell).filter((c) => c >= 0));
  const markPort = (e: End, role: 'source' | 'drain', color: number) => {
    if (e.port < 0) return;
    owner[e.port] = PORT;
    const [px, py] = xy(e.port);
    const [cx, cy] = xy(e.cell);
    const side = DIR_LIST.find((d) => STEP[d][0] === cx - px && STEP[d][1] === cy - py)!;
    portCells.set(e.port, { kind: 'port', role, color: WATER[color].id, side });
  };
  srcEnds.forEach((e, k) => markPort(e, 'source', k));
  dstEnds.forEach((e, k) => markPort(e, 'drain', k));

  // 1. Casillas ocupadas, lejos de fuentes y destinos.
  const spots = rng.shuffle(Array.from({ length: total }, (_, i) => i).filter((i) => !reserved.has(i) && owner[i] === FREE));
  for (const i of spots.slice(0, spec.obstacles)) owner[i] = OBJECT;

  const free = total - spec.obstacles - portCells.size;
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

  /** Casillas libres a las que se llega desde `a` (para una punta que irá dentro). */
  const room = (a: number): number => {
    const seen = new Set([a]);
    const queue = [a];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = xy(queue[i]);
      for (const d of DIR_LIST) {
        const nx = x + STEP[d][0];
        const ny = y + STEP[d][1];
        if (!inBoard(nx, ny)) continue;
        const n = idx(nx, ny);
        if (seen.has(n) || owner[n] !== FREE || reserved.has(n)) continue;
        seen.add(n);
        queue.push(n);
      }
    }
    return queue.length;
  };

  /**
   * Camino de casillas libres desde `start` (al que el agua entra viajando
   * en `travel`) hasta `goal`, del que sale viajando hacia `exit`.
   * Con `goal` = -1 el final queda libre: el camino termina junto a una
   * casilla donde cabe un puerto (`port`, en la dirección `portDir`).
   * Puede pasar por encima de otro color con un puente.
   */
  const route = (start: number, travel: Dir, goal: number, exit: Dir, minLen: number, maxLen: number, color: number) => {
    const cells = [start];
    const bridges: number[] = [];
    const visited = new Set([start]);
    let budget = 5000;
    let port = -1;
    let portDir: Dir = S;
    const man = (a: number) => {
      if (goal < 0) return 0;
      const [ax, ay] = xy(a);
      const [gx, gy] = xy(goal);
      return Math.abs(ax - gx) + Math.abs(ay - gy);
    };
    const isFree = (n: number) => owner[n] === FREE && !visited.has(n);
    const around4 = (n: number) => {
      const [x, y] = xy(n);
      return DIR_LIST.flatMap((d) => (inBoard(x + STEP[d][0], y + STEP[d][1]) ? [idx(x + STEP[d][0], y + STEP[d][1])] : []));
    };
    /** Pisar `n` no debe dejar sin salida la punta de otro color que está al lado. */
    const walls = (n: number) => around4(n).some((m) => m !== goal && !visited.has(m) && reserved.has(m) && owner[m] === FREE && around4(m).every((q) => q === n || !isFree(q)));
    const open = (n: number) => isFree(n) && (!reserved.has(n) || n === goal) && (n === goal || !walls(n));
    const dfs = (cur: number, dir: Dir, len: number): boolean => {
      if (--budget < 0) return false;
      if (cur === goal) return len >= minLen && (!spec.onlyCurves || axis(dir) !== axis(exit));
      const [x, y] = xy(cur);
      if (goal < 0 && len >= minLen) {
        // ¿Cabe aquí al lado el puerto? Lejos del borde y sin encerrar a nadie.
        for (const d of rng.shuffle(DIR_LIST)) {
          if (spec.onlyCurves && axis(d) === axis(dir)) continue;
          const px = x + STEP[d][0];
          const py = y + STEP[d][1];
          if (px < 1 || py < 1 || px > cols - 2 || py > rows - 2 || !open(idx(px, py))) continue;
          port = idx(px, py);
          portDir = d;
          return true;
        }
      }
      // Mientras el camino es corto, pasea al azar; cuando ya es bastante largo, va hacia el destino.
      let dirs = rng.shuffle(DIR_LIST);
      if (goal >= 0 && len + man(cur) >= minLen) {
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
    return dfs(start, travel, 1) ? { cells, bridges, port, portDir } : null;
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

  // 2. Caminos principales. Primero los de punta a punta en el borde; los
  // que terminan dentro del tablero, al final, donde quede sitio.
  const isOpen = (k: number) => srcEnds[k].port === OPEN || dstEnds[k].port === OPEN;
  const routeOrder = range(0, colors).sort((a, b) => Number(isOpen(a)) - Number(isOpen(b)));
  const openMin = Math.max(3, share(spec.path[0]));
  for (let o = 0; o < colors; o++) {
    const k = routeOrder[o];
    const src = srcEnds[k];
    const dst = dstEnds[k];
    let minLen: number;
    let maxLen: number;
    if (isOpen(k)) {
      minLen = openMin;
      maxLen = Math.max(minLen + 2, share(spec.path[1]));
    } else {
      const [sx, sy] = xy(src.cell);
      const [gx, gy] = xy(dst.cell);
      minLen = Math.max(Math.abs(sx - gx) + Math.abs(sy - gy) + 1, share(spec.path[0]));
      maxLen = Math.max(minLen + 2, share(spec.path[1]));
    }
    let laid = false;
    for (let tries = 0; tries < 12 && !laid; tries++) {
      // Si no sale, se permite un camino algo más largo (para rodear casillas ocupadas).
      const max = maxLen + 2 * tries;
      // Con la fuente dentro, el camino se traza al revés: desde el destino.
      const r =
        src.port === OPEN
          ? route(dst.cell, opposite(dst.dir), -1, S, minLen, max, k)
          : route(src.cell, src.dir, dst.port === OPEN ? -1 : dst.cell, dst.dir, minLen, max, k);
      if (!r) continue;
      if (src.port === OPEN) r.cells.reverse();
      // No dejar encerrado a ningún color que falta por trazar.
      const later = routeOrder.slice(o + 1);
      const taken = new Set(r.cells);
      if (r.port >= 0) taken.add(r.port);
      for (const c of taken) if (owner[c] === FREE) owner[c] = 99;
      const blocks = later.some((j) => {
        if (isOpen(j)) return room(srcEnds[j].port === OPEN ? dstEnds[j].cell : srcEnds[j].cell) < openMin + 2;
        // Solo un color que tiene que cruzarse con otro puede contar con un puente.
        const ok = reachable(srcEnds[j].cell, dstEnds[j].cell, new Set([srcEnds[j].cell, dstEnds[j].cell]));
        return !ok && (!crossing[j] || bridgesLeft - r.bridges.length <= 0);
      });
      for (const c of taken) if (owner[c] === 99) owner[c] = FREE;
      if (blocks) continue;
      // La punta de dentro queda donde terminó el camino.
      if (src.port === OPEN) srcEnds[k] = { cell: r.cells[0], dir: opposite(r.portDir), port: r.port };
      if (dst.port === OPEN) dstEnds[k] = { cell: r.cells[r.cells.length - 1], dir: r.portDir, port: r.port };
      if (r.port >= 0) {
        markPort(src.port === OPEN ? srcEnds[k] : dstEnds[k], src.port === OPEN ? 'source' : 'drain', k);
        used.add(r.port);
        reserved.add(src.port === OPEN ? srcEnds[k].cell : dstEnds[k].cell);
      }
      lay(r.cells, r.bridges, k, opposite(srcEnds[k].dir), dstEnds[k].dir);
      bridgesLeft -= r.bridges.length;
      laid = true;
    }
    if (!laid) return null;
  }

  // 3. Bifurcaciones: ramas en T hacia otro destino del mismo color.
  const drains: Port[] = dstEnds.map((e, k) => toPort(e, k));
  let grown = 0;
  for (let b = 0; b < branches; b++) {
    let done = false;
    const kind = rollKind();
    const ends = [...slots('drain', kind), ...(kind === 'edge' ? [] : slots('drain', 'edge'))].filter(
      (e) => owner[e.cell] === FREE && !reserved.has(e.cell) && (e.port < 0 || owner[e.port] === FREE),
    );
    for (const end of ends.slice(0, 4)) {
      const goal = end.cell;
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
          if (!inBoard(nx, ny)) continue;
          const start = idx(nx, ny);
          if (start === end.port || owner[start] !== FREE || (reserved.has(start) && start !== goal)) continue;
          const [gx, gy] = xy(goal);
          const man = Math.abs(nx - gx) + Math.abs(ny - gy);
          reserved.add(goal);
          // La casilla del destino de dentro no se puede pisar mientras se busca el camino.
          if (end.port >= 0) owner[end.port] = PORT;
          const r = route(start, d, goal, end.dir, man + 1, man + 5, owner[joint]);
          if (!r) {
            reserved.delete(goal);
            if (end.port >= 0) owner[end.port] = FREE;
            continue;
          }
          mask[joint] |= d;
          lay(r.cells, r.bridges, owner[joint], opposite(d), end.dir);
          bridgesLeft -= r.bridges.length;
          used.add(goal);
          if (end.port >= 0) used.add(end.port);
          markPort(end, 'drain', owner[joint]);
          drains.push(toPort(end, owner[joint]));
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
    } else if (owner[i] === PORT) {
      cells.push(portCells.get(i)!);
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
    sources: srcEnds.map((e, k) => ({ ...toPort(e, k), side: opposite(e.dir) })),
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
