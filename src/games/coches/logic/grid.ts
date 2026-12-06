import { VEHICLES } from '../config';
import { DIRS, type Obstacle, type Vehicle } from './types';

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

/**
 * ¿Puede salir este vehículo en línea recta?
 * Devuelve el primer vehículo que lo bloquea, o `null` si el camino está libre.
 */
export function exitBlocker(occ: Occupancy, v: Vehicle): string | null {
  const [dx, dy] = DIRS[v.dir];
  let x = v.x;
  let y = v.y;
  for (;;) {
    const crossing = occ.diagonalBlocker(x, y, dx, dy);
    if (crossing !== undefined && crossing !== v.id) return crossing;
    x += dx;
    y += dy;
    if (!occ.inside(x, y)) return null;
    const other = occ.at(x, y);
    if (other !== undefined && other !== v.id) return other;
  }
}

/**
 * Cuántas celdas libres puede avanzar el vehículo antes de chocar
 * (para animar el choque justo donde ocurre).
 */
export function freeSteps(occ: Occupancy, v: Vehicle): number {
  const [dx, dy] = DIRS[v.dir];
  let x = v.x;
  let y = v.y;
  let steps = 0;
  for (;;) {
    const crossing = occ.diagonalBlocker(x, y, dx, dy);
    if (crossing !== undefined && crossing !== v.id) return steps;
    x += dx;
    y += dy;
    if (!occ.inside(x, y)) return steps;
    const other = occ.at(x, y);
    if (other !== undefined && other !== v.id) return steps;
    steps++;
  }
}
