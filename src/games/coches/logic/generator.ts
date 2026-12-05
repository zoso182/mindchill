import { createRng, type Rng } from '../../../core/rng';
import { COLORS, SCENERIES, VEHICLES, type ColorId, type SceneryId, type Difficulty, type VehicleKind } from '../config';
import { cellsOf, exitBlocker, Occupancy } from './grid';
import { difficultyFor, levelSeed } from './progression';
import { DIRS, type Dir, type Level, type Vehicle } from './types';

const STRAIGHT: Dir[] = ['N', 'E', 'S', 'W'];
const DIAGONAL: Dir[] = ['NE', 'SE', 'SW', 'NW'];

/** Proporción ancho/alto de la zona del aparcamiento en pantalla. */
const LOT_ASPECT = 326 / 330;
/** Parte del aparcamiento ocupada por vehículos (el resto, espacio libre). */
const DENSITY = 0.55;

export interface GeneratedLevel {
  number: number;
  difficulty: Difficulty;
  level: Level;
  /** Un orden de salida que resuelve el nivel (para pruebas y pistas). */
  plan: string[];
  /** Día o noche, al azar. */
  night: boolean;
  /** Ambiente (calle, muelle, plaza…), al azar. */
  scenery: SceneryId;
}

/**
 * Crea el nivel `number`. Siempre devuelve el mismo nivel para el mismo número.
 *
 * Idea clave: se construye AL REVÉS. Cada vehículo nuevo se coloca solo si
 * puede salir con los que ya están puestos. Así, sacarlos en orden inverso
 * siempre funciona, y la fila se arma siguiendo ese orden: el nivel tiene
 * solución garantizada. Los colocados después tapan a los anteriores,
 * y de ahí sale el enredo.
 */
export function generateLevel(number: number): GeneratedLevel {
  const difficulty = difficultyFor(number);
  const [minV, maxV] = difficulty.vehicles;
  const palette = COLORS.slice(0, difficulty.colors).map((c) => c.id);
  // A veces el azar encaja pocos vehículos: se reintenta con otra semilla
  // (siempre las mismas, así el nivel sigue siendo repetible).
  let rng!: Rng;
  let placed: Vehicle[] = [];
  let cols = 0;
  let rows = 0;
  for (let attempt = 0; attempt < 8 && placed.length < minV; attempt++) {
    rng = createRng(levelSeed(number) + attempt * 7919);
    const target = minV + rng.int(maxV - minV + 1);
    const cells = Math.ceil((target * 2.15) / DENSITY);
    cols = Math.max(5, Math.round(Math.sqrt(cells * LOT_ASPECT)));
    rows = Math.max(6, Math.ceil(cells / cols));
    placed = place(rng, difficulty, cols, rows, target, palette);
  }
  const plan = placed.map((v) => v.id).reverse();
  const byId = new Map(placed.map((v) => [v.id, v]));
  const queue = buildQueue(rng, plan.map((id) => byId.get(id)!), windowFor(difficulty));

  return {
    number,
    difficulty,
    level: { cols, rows, slots: difficulty.slots, vehicles: placed, queue, difficulty: difficulty.id },
    plan,
    ...look(number),
  };
}

/** Semilla aparte: cambiar el generador no cambia el aspecto de un nivel. */
function look(number: number): { night: boolean; scenery: SceneryId } {
  const rng = createRng(levelSeed(number) ^ 0x5bd1e995);
  return { night: rng.next() < 0.5, scenery: rng.pick(SCENERIES) };
}

function place(rng: Rng, d: Difficulty, cols: number, rows: number, target: number, palette: ColorId[]): Vehicle[] {
  const vehicles: Vehicle[] = [];
  const occ = new Occupancy(cols, rows, []);
  const counts = new Map<ColorId, number>();
  // Cuántos vehículos colocados querrían salir pasando por cada celda.
  const rays = new Uint16Array(cols * rows);
  // Con más enredo se prueban más sitios y se elige el que más caminos tapa.
  const candidates = 1 + Math.round(d.tangle * 8);
  const maxTries = target * 400;
  let tries = 0;
  while (vehicles.length < target && tries < maxTries) {
    const kind = pickKind(rng, d);
    const dir = rng.next() < d.diagonal ? rng.pick(DIAGONAL) : rng.pick(STRAIGHT);
    // Repartir colores de forma pareja: el menos usado tiene prioridad.
    // (Se baraja antes y luego se ordena sin azar: así el resultado no
    // depende de cómo ordena cada navegador.)
    const color = rng.shuffle(palette).sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0))[0];
    let best: Vehicle | null = null;
    let bestScore = -1;
    for (let found = 0; found < candidates && tries < maxTries; tries++) {
      const v: Vehicle = { id: `v${vehicles.length + 1}`, kind, color, x: rng.int(cols), y: rng.int(rows), dir };
      if (!fits(v, occ)) continue;
      occ.remove(v);
      found++;
      const score = cellsOf(v).reduce((sum, [x, y]) => sum + rays[y * cols + x], 0);
      if (score > bestScore) {
        best = v;
        bestScore = score;
      }
    }
    if (!best) continue;
    occ.add(best);
    vehicles.push(best);
    counts.set(color, (counts.get(color) ?? 0) + VEHICLES[kind].capacity);
    const [dx, dy] = DIRS[best.dir];
    for (let x = best.x + dx, y = best.y + dy; occ.inside(x, y); x += dx, y += dy) rays[y * cols + x]++;
  }
  return vehicles;
}

function pickKind(rng: Rng, d: Difficulty): VehicleKind {
  const r = rng.next();
  const busShare = 0.1 + d.tangle * 0.15;
  if (r < busShare) return 'bus';
  if (r < busShare + 0.35) return 'van';
  return 'auto';
}

/** ¿Cabe el vehículo y puede salir con los que ya están? Si cabe, queda añadido. */
function fits(v: Vehicle, occ: Occupancy): boolean {
  const cells = cellsOf(v);
  for (const [x, y] of cells) if (!occ.inside(x, y) || occ.at(x, y) !== undefined) return false;
  occ.add(v);
  const [dx, dy] = DIRS[v.dir];
  let ok = exitBlocker(occ, v) === null;
  for (let i = 0; ok && i < cells.length - 1; i++) {
    const [x, y] = cells[i];
    const crossing = occ.diagonalBlocker(x, y, -dx, -dy);
    if (crossing && crossing !== v.id) ok = false;
  }
  if (!ok) occ.remove(v);
  return ok;
}

/** Cuántos vehículos pueden estar "a medias" a la vez según la dificultad. */
function windowFor(d: Difficulty): number {
  const slack = d.tangle < 0.3 ? 2 : d.tangle < 0.6 ? 1 : 0;
  return Math.max(1, d.slots - slack);
}

/**
 * Arma la fila siguiendo el orden de salida. Hasta `window` vehículos se van
 * llenando a la vez, con bloques de 4 pasajeros intercalados. Como nunca hay
 * más de `window` vehículos esperando, siempre caben en los huecos.
 *
 * Igual que en el juego, cada pasajero sube al vehículo de su color que llegó
 * primero: así lo que se planea coincide con lo que pasa al jugar.
 */
function buildQueue(rng: Rng, order: readonly Vehicle[], window: number): ColorId[] {
  const queue: ColorId[] = [];
  const active: { color: ColorId; left: number }[] = [];
  let next = 0;
  while (next < order.length || active.length > 0) {
    while (active.length < window && next < order.length) {
      const v = order[next++];
      active.push({ color: v.color, left: VEHICLES[v.kind].capacity });
    }
    // Elegir un color de los que esperan, prefiriendo los que llegaron antes.
    const pick = active[Math.min(active.length - 1, Math.floor(rng.next() ** 2 * active.length))];
    const i = active.findIndex((a) => a.color === pick.color);
    const a = active[i];
    const n = Math.min(4, a.left);
    for (let k = 0; k < n; k++) queue.push(a.color);
    a.left -= n;
    if (a.left === 0) active.splice(i, 1);
  }
  return queue;
}
