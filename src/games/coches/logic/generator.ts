import { createRng, type Rng } from '../../../core/rng';
import { COLORS, EMERGENCY, OBSTACLES, isEmergency, SCENERIES, VEHICLES, type ColorId, type ObstacleKind, type SceneryId, type SpecialId, type Difficulty, type VehicleKind } from '../config';
import { cellsOf, exitBlocker, exitPath, Occupancy } from './grid';
import { difficultyFor, levelSeed, specialFor } from './progression';
import { DIRS, type Dir, type Level, type Obstacle, type Vehicle } from './types';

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
  /** Siempre de noche: relaja más la vista. */
  night: boolean;
  /** Ambiente (calle, muelle, plaza…), al azar. */
  scenery: SceneryId;
  /** Nivel especial, si lo es. */
  special: SpecialId | null;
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
  const special = specialFor(number);
  const rules = withSpecial(difficulty, special);
  const full = special === 'lleno';
  const [minV, maxV] = difficulty.vehicles;
  const palette = COLORS.slice(0, difficulty.colors).map((c) => c.id);
  // Extras (obstáculos, candados, niebla) con su propia semilla.
  const extras = createRng(levelSeed(number) ^ 0x6a09e667);
  const [minO, maxO] = rules.obstacles;
  const obstacleCount = minO + extras.int(maxO - minO + 1);
  const fog = special === 'niebla' || extras.next() < difficulty.fog;
  const lockCount = Math.floor(difficulty.locks) + (extras.next() < difficulty.locks % 1 ? 1 : 0);
  const emergency = extras.next() < difficulty.emergency;
  // Los obstáculos grandes llegan desde Avanzado (o en "Día de obras").
  const obstaclePool = (Object.keys(OBSTACLES) as ObstacleKind[]).filter((k) => !('big' in OBSTACLES[k]) || difficulty.obstacles[0] >= 1 || special === 'obras');
  // A veces el azar encaja pocos vehículos: se reintenta con otra semilla
  // (siempre las mismas, así el nivel sigue siendo repetible).
  let rng!: Rng;
  let placed: Vehicle[] = [];
  let cols = 0;
  let rows = 0;
  let obstacles: Obstacle[] = [];
  // En "Aparcamiento lleno" se prueban todos los intentos y se queda el más lleno.
  for (let attempt = 0; attempt < 8 && (special === 'lleno' || placed.length < minV); attempt++) {
    const r = createRng(levelSeed(number) + attempt * 7919);
    const target = Math.round((minV + r.int(maxV - minV + 1)) * (full ? 1.3 : 1));
    const kinds = Array.from({ length: obstacleCount }, () => r.pick(obstaclePool));
    const blockedCells = kinds.reduce((sum, k) => sum + OBSTACLES[k].w * OBSTACLES[k].h, 0);
    const cells = Math.ceil((target * (special === 'grandes' ? 2.4 : 2.15)) / DENSITY) + blockedCells;
    const c = Math.max(5, Math.round(Math.sqrt(cells * LOT_ASPECT)));
    const w = Math.max(6, Math.ceil(cells / c));
    const obs = placeObstacles(r, kinds, c, w);
    // "Aparcamiento lleno": se sigue metiendo vehículos mientras quepa alguno que pueda salir.
    const result = place(r, rules, c, w, full ? c * w : target, palette, special === 'grandes', obs, full ? c * w * 300 : target * 400);
    if (full) fillGaps(r, rules, result, c, w, palette, obs);
    if (result.length <= placed.length) continue;
    [rng, placed, cols, rows, obstacles] = [r, result, c, w, useful(result, obs, c, w)];
  }
  const plan = placed.map((v) => v.id).reverse();
  if (emergency) addEmergency(extras, placed, plan, difficulty.emergencySlack);
  const byId = new Map(placed.map((v) => [v.id, v]));
  const queue = buildQueue(rng, plan.map((id) => byId.get(id)!), windowFor(difficulty));
  hide(rng, placed, cols, rows, obstacles, special === 'misterio' ? 1 : difficulty.hidden);
  lock(extras, placed, plan, cols, rows, obstacles, lockCount);

  return {
    number,
    difficulty,
    level: { cols, rows, slots: difficulty.slots, vehicles: placed, queue, difficulty: difficulty.id, obstacles, fog },
    plan,
    special,
    ...levelLook(number),
  };
}

/** Reglas del generador ajustadas para un nivel especial. */
function withSpecial(d: Difficulty, special: SpecialId | null): Difficulty {
  if (special === 'diagonal') return { ...d, diagonal: 1 };
  if (special === 'obras') return { ...d, obstacles: [Math.max(3, d.obstacles[1] + 1), Math.max(4, d.obstacles[1] + 2)] };
  return d;
}

/**
 * Oculta una parte de los vehículos que empiezan bloqueados: no se ve su
 * color hasta que nada los bloquea. (Los que ya pueden salir nunca se ocultan.)
 */
function hide(rng: Rng, vehicles: Vehicle[], cols: number, rows: number, obstacles: Obstacle[], share: number): void {
  if (share <= 0) return;
  const occ = new Occupancy(cols, rows, vehicles, obstacles);
  for (const v of vehicles) {
    if (isEmergency(v.kind)) continue;
    if (exitBlocker(occ, v) !== null && rng.next() < share) v.hidden = true;
  }
}

/**
 * Candados: algunos vehículos no salen hasta que otro (el de la llave) deja
 * el aparcamiento. La llave siempre es de un vehículo que en el plan sale
 * antes, así el nivel sigue teniendo solución. Se prefieren candados en
 * vehículos que de entrada están libres: ahí es donde sorprenden.
 */
function lock(rng: Rng, vehicles: Vehicle[], plan: string[], cols: number, rows: number, obstacles: Obstacle[], count: number): void {
  if (count <= 0 || plan.length < 6) return;
  const occ = new Occupancy(cols, rows, vehicles, obstacles);
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const used = new Set<string>();
  const order = rng.shuffle(plan.slice(3));
  order.sort((a, b) => Number(exitBlocker(occ, byId.get(a)!) !== null) - Number(exitBlocker(occ, byId.get(b)!) !== null));
  for (const v of vehicles) if (isEmergency(v.kind)) used.add(v.id);
  for (const id of order) {
    if (count <= 0) break;
    if (used.has(id)) continue;
    const at = plan.indexOf(id);
    // La llave: uno que sale antes, no justo el anterior (que no sea obvio).
    const keys = plan.slice(Math.max(0, at - 8), Math.max(0, at - 1)).filter((k) => !used.has(k));
    if (!keys.length) continue;
    const key = rng.pick(keys);
    byId.get(id)!.lockedBy = key;
    used.add(id).add(key);
    count--;
  }
}

/**
 * Emergencia: un vehículo del principio del plan pasa a ser ambulancia (si
 * mide 2) o camión de bomberos (si es un bus). Tiene que salir del
 * aparcamiento antes de cierto número de jugadas: las que necesita el plan
 * más un margen.
 */
function addEmergency(rng: Rng, vehicles: Vehicle[], plan: string[], slack: number): void {
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const early = plan.slice(1, Math.max(2, Math.floor(plan.length * 0.6)));
  const buses = early.filter((id) => byId.get(id)!.kind === 'bus');
  const small = early.filter((id) => byId.get(id)!.kind !== 'bus');
  const fire = buses.length > 0 && (small.length === 0 || rng.next() < 0.5);
  const pool = fire ? buses : small;
  if (!pool.length) return;
  const v = byId.get(rng.pick(pool))!;
  v.kind = fire ? 'bomberos' : 'ambulancia';
  v.color = EMERGENCY[v.kind as keyof typeof EMERGENCY];
  v.deadline = plan.indexOf(v.id) + 1 + slack;
}

/** Obstáculos fijos al azar, sin tocarse entre ellos ni los bordes. Cada uno desvía hacia su flecha. */
/**
 * Solo quedan los obstáculos que desvían a alguien al resolver el nivel.
 * (Quitar uno que nadie toca no cambia la solución.)
 */
function useful(placed: Vehicle[], obstacles: Obstacle[], cols: number, rows: number): Obstacle[] {
  const occ = new Occupancy(cols, rows, [], obstacles);
  const used = new Set<string>();
  for (const v of placed) {
    occ.add(v);
    for (const t of exitPath(occ, v).turns) used.add(t.obstacle);
  }
  return obstacles.filter((o) => used.has(o.id));
}

function placeObstacles(rng: Rng, kinds: ObstacleKind[], cols: number, rows: number): Obstacle[] {
  const out: Obstacle[] = [];
  const near = (a: Obstacle, b: Obstacle) => a.x - 1 < b.x + b.w && b.x - 1 < a.x + a.w && a.y - 1 < b.y + b.h && b.y - 1 < a.y + a.h;
  kinds.forEach((kind, i) => {
    const { w: w0, h: h0 } = OBSTACLES[kind];
    const turn = w0 !== h0 && rng.next() < 0.5;
    const w = turn ? h0 : w0;
    const h = turn ? w0 : h0;
    for (let tries = 0; tries < 40; tries++) {
      const o: Obstacle = { id: `o${i + 1}`, kind, x: 1 + rng.int(Math.max(1, cols - w - 1)), y: 1 + rng.int(Math.max(1, rows - h - 1)), w, h, arrow: rng.pick(STRAIGHT) };
      if (o.x + w > cols || o.y + h > rows || out.some((p) => near(o, p))) continue;
      out.push(o);
      return;
    }
  });
  return out;
}

/** Aspecto de un nivel (ambiente), sin generarlo entero. Semilla aparte. Siempre de noche. */
export function levelLook(number: number): { night: boolean; scenery: SceneryId } {
  const rng = createRng(levelSeed(number) ^ 0x5bd1e995);
  rng.next();
  return { night: true, scenery: rng.pick(SCENERIES) };
}

function place(rng: Rng, d: Difficulty, cols: number, rows: number, target: number, palette: ColorId[], bigOnly: boolean, obstacles: Obstacle[], maxTries = target * 400): Vehicle[] {
  const vehicles: Vehicle[] = [];
  const occ = new Occupancy(cols, rows, [], obstacles);
  const counts = new Map<ColorId, number>();
  // Cuántos vehículos colocados querrían salir pasando por cada celda.
  const rays = new Uint16Array(cols * rows);
  // Con más enredo se prueban más sitios y se elige el que más caminos tapa.
  const candidates = 1 + Math.round(d.tangle * 8);
  // Obstáculos que todavía no desvían a nadie: se buscan vehículos que choquen con ellos.
  const unhit = new Set(obstacles.map((o) => o.id));
  const hits = (v: Vehicle) => exitPath(occ, v).turns.filter((t) => unhit.has(t.obstacle)).length;
  let tries = 0;
  while (vehicles.length < target && tries < maxTries) {
    const kind = pickKind(rng, d, bigOnly);
    const dir = rng.next() < d.diagonal ? rng.pick(DIAGONAL) : rng.pick(STRAIGHT);
    // Repartir colores de forma pareja: el menos usado tiene prioridad.
    // (Se baraja antes y luego se ordena sin azar: así el resultado no
    // depende de cómo ordena cada navegador.)
    const color = rng.shuffle(palette).sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0))[0];
    let best: Vehicle | null = null;
    let bestScore = -1;
    const want = unhit.size ? Math.max(candidates, 12) : candidates;
    for (let found = 0; found < want && tries < maxTries; tries++) {
      const v: Vehicle = { id: `v${vehicles.length + 1}`, kind, color, x: rng.int(cols), y: rng.int(rows), dir };
      if (!fits(v, occ)) continue;
      const deflected = hits(v);
      occ.remove(v);
      found++;
      const score = cellsOf(v).reduce((sum, [x, y]) => sum + rays[y * cols + x], 0) + deflected * 1000;
      if (score > bestScore) {
        best = v;
        bestScore = score;
      }
    }
    if (!best) continue;
    occ.add(best);
    for (const t of exitPath(occ, best).turns) unhit.delete(t.obstacle);
    vehicles.push(best);
    counts.set(color, (counts.get(color) ?? 0) + VEHICLES[kind].capacity);
    const [dx, dy] = DIRS[best.dir];
    for (let x = best.x + dx, y = best.y + dy; occ.inside(x, y); x += dx, y += dy) rays[y * cols + x]++;
  }
  return vehicles;
}

/**
 * Rellena los huecos que quedan ("Aparcamiento lleno"). Cada vehículo nuevo
 * se mete en el orden de colocación justo después del último que necesita
 * pasar por sus celdas para salir: los que salen antes que él no lo cruzan,
 * y él sale con los que quedan. La solución sigue garantizada.
 */
function fillGaps(rng: Rng, d: Difficulty, vehicles: Vehicle[], cols: number, rows: number, palette: ColorId[], obstacles: Obstacle[]): void {
  const key = (x: number, y: number) => y * cols + x;
  // Para cada celda: posición (en el orden) del último vehículo cuyo camino de salida la usa.
  let lastUse = new Int16Array(cols * rows);
  const recompute = () => {
    lastUse = new Int16Array(cols * rows).fill(-1);
    const occ = new Occupancy(cols, rows, [], obstacles);
    vehicles.forEach((v, i) => {
      occ.add(v);
      for (const [x, y] of exitPath(occ, v).cells) lastUse[key(x, y)] = i;
      for (const [x, y] of cellsOf(v)) lastUse[key(x, y)] = i;
    });
  };
  recompute();
  const taken = new Occupancy(cols, rows, vehicles, obstacles);
  const counts = new Map<ColorId, number>();
  for (const v of vehicles) counts.set(v.color, (counts.get(v.color) ?? 0) + VEHICLES[v.kind].capacity);
  let next = vehicles.length + 1;
  for (let tries = 0; tries < cols * rows * 60; tries++) {
    const kind = pickKind(rng, d, false);
    const color = rng.shuffle(palette).sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0))[0];
    const v: Vehicle = { id: `v${next}`, kind, color, x: rng.int(cols), y: rng.int(rows), dir: rng.pick(STRAIGHT) };
    const cells = cellsOf(v);
    if (cells.some(([x, y]) => !taken.inside(x, y) || taken.at(x, y) !== undefined)) continue;
    // Va justo después del último que pasa por sus celdas.
    const at = Math.max(...cells.map(([x, y]) => lastUse[key(x, y)])) + 1;
    const before = new Occupancy(cols, rows, vehicles.slice(0, at), obstacles);
    before.add(v);
    if (exitPath(before, v).blocker !== null) continue;
    vehicles.splice(at, 0, v);
    taken.add(v);
    counts.set(color, (counts.get(color) ?? 0) + VEHICLES[kind].capacity);
    next++;
    recompute();
  }
}

function pickKind(rng: Rng, d: Difficulty, bigOnly: boolean): VehicleKind {
  const r = rng.next();
  if (bigOnly) return r < 0.4 ? 'bus' : 'van';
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
