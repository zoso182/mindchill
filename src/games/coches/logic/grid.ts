import { VEHICLES } from '../config';
import { DIRS, type Dir, type Obstacle, type Vehicle } from './types';

/** Celdas que ocupa un vehículo, del frente hacia atrás. */
export function cellsOf(v: Vehicle): [number, number][] {
  const [dx, dy] = DIRS[v.dir];
  const cells: [number, number][] = [];
  for (let i = 0; i < VEHICLES[v.kind].length; i++) cells.push([v.x - i * dx, v.y - i * dy]);
  return cells;
}

/** Celdas de un obstáculo. */
export function obstacleCells(o: Obstacle): [number, number][] {
  const cells: [number, number][] = [];
  for (let dy = 0; dy < o.h; dy++) for (let dx = 0; dx < o.w; dx++) cells.push([o.x + dx, o.y + dy]);
  return cells;
}

/** Mapa de ocupación: qué vehículo hay en cada celda. */
export class Occupancy {
  private readonly map = new Map<number, string>();
  private readonly arrows = new Map<string, Dir>();

  constructor(
    readonly cols: number,
    readonly rows: number,
    vehicles: readonly Vehicle[],
    obstacles: readonly Obstacle[] = [],
  ) {
    for (const o of obstacles) this.addObstacle(o);
    for (const v of vehicles) this.add(v);
  }

  addObstacle(o: Obstacle): void {
    this.arrows.set(o.id, o.arrow);
    for (const [x, y] of obstacleCells(o)) this.map.set(this.key(x, y), o.id);
  }

  add(v: Vehicle): void {
    for (const [x, y] of cellsOf(v)) this.map.set(this.key(x, y), v.id);
  }

  remove(v: Vehicle): void {
    for (const [x, y] of cellsOf(v)) if (this.map.get(this.key(x, y)) === v.id) this.map.delete(this.key(x, y));
  }

  private key(x: number, y: number) {
    return y * this.cols + x;
  }

  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  /** Hacia dónde desvía un obstáculo (o `undefined` si no es un obstáculo). */
  arrowOf(id: string): Dir | undefined {
    return this.arrows.get(id);
  }

  at(x: number, y: number): string | undefined {
    return this.map.get(this.key(x, y));
  }

  /**
   * Un paso en diagonal pasa "entre" dos celdas vecinas. Si ambas son del mismo
   * vehículo, es que hay otro vehículo en diagonal cruzado y no se puede pasar.
   */
  diagonalBlocker(x: number, y: number, dx: number, dy: number): string | undefined {
    if (dx === 0 || dy === 0) return undefined;
    const a = this.at(x + dx, y);
    const b = this.at(x, y + dy);
    return a !== undefined && a === b ? a : undefined;
  }
}

/** Recorrido de salida de un vehículo: por dónde pasa su frente y qué lo detiene. */
export interface ExitPath {
  /** Celdas por las que pasa el frente, empezando por la suya. */
  cells: [number, number][];
  /** Puntos de giro: índice en `cells` donde cambia de dirección, y la dirección nueva. */
  turns: { at: number; dir: Dir; obstacle: string }[];
  /** Dirección final con la que sale (o con la que choca). */
  dir: Dir;
  /** Lo que lo bloquea, o `null` si sale. */
  blocker: string | null;
}

/**
 * Recorre la salida de un vehículo. Avanza celda a celda en su dirección;
 * si llega a un obstáculo, gira hacia donde indica su flecha y sigue (puede
 * volver por donde vino). Si da vueltas sin salir, el obstáculo lo bloquea.
 */
export function exitPath(occ: Occupancy, v: Vehicle): ExitPath {
  let dir = v.dir;
  let x = v.x;
  let y = v.y;
  const cells: [number, number][] = [[x, y]];
  const turns: ExitPath['turns'] = [];
  const seen = new Set<string>();
  const deflect = (id: string): boolean => {
    const arrow = occ.arrowOf(id);
    const key = `${x},${y},${dir}`;
    if (!arrow || seen.has(key)) return false;
    seen.add(key);
    dir = arrow;
    turns.push({ at: cells.length - 1, dir, obstacle: id });
    return true;
  };
  for (;;) {
    const [dx, dy] = DIRS[dir];
    const crossing = occ.diagonalBlocker(x, y, dx, dy);
    if (crossing !== undefined && crossing !== v.id) {
      if (deflect(crossing)) continue;
      return { cells, turns, dir, blocker: crossing };
    }
    const nx = x + dx;
    const ny = y + dy;
    if (!occ.inside(nx, ny)) return { cells, turns, dir, blocker: null };
    const other = occ.at(nx, ny);
    if (other !== undefined && other !== v.id) {
      if (deflect(other)) continue;
      return { cells, turns, dir, blocker: other };
    }
    x = nx;
    y = ny;
    cells.push([x, y]);
  }
}

/**
 * ¿Puede salir este vehículo? Devuelve lo primero que lo bloquea
 * (vehículo u obstáculo), o `null` si el camino está libre.
 */
export function exitBlocker(occ: Occupancy, v: Vehicle): string | null {
  return exitPath(occ, v).blocker;
}

/**
 * Cuántas celdas libres puede avanzar el vehículo en línea recta antes de
 * chocar o de llegar a un desvío (para animar el choque justo donde ocurre).
 */
export function freeSteps(occ: Occupancy, v: Vehicle): number {
  const path = exitPath(occ, v);
  return path.turns.length ? path.turns[0].at : path.cells.length - 1;
}
