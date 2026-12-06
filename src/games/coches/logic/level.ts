import type { Rng } from '../../../core/rng';
import { ALL_COLORS, EMERGENCY, VEHICLES, type ColorId } from '../config';
import { cellsOf, obstacleCells, Occupancy } from './grid';
import { DIRS, type Level, type Vehicle } from './types';

const COLOR_IDS = new Set<string>(ALL_COLORS.map((c) => c.id));

/** Asientos por color: cuántos pasajeros de cada color hacen falta. */
export function seatsByColor(vehicles: readonly Vehicle[]): Map<ColorId, number> {
  const seats = new Map<ColorId, number>();
  for (const v of vehicles) seats.set(v.color, (seats.get(v.color) ?? 0) + VEHICLES[v.kind].capacity);
  return seats;
}

/**
 * Revisa que un nivel sea correcto. Devuelve la lista de problemas
 * (vacía si todo está bien).
 */
export function validateLevel(level: Level): string[] {
  const errors: string[] = [];
  if (level.slots < 1) errors.push('Debe haber al menos un hueco de espera.');

  const ids = new Set<string>();
  const taken = new Map<string, string>();
  for (const o of level.obstacles ?? []) {
    for (const [x, y] of obstacleCells(o)) {
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) errors.push(`${o.id}: se sale del aparcamiento.`);
      taken.set(`${x},${y}`, o.id);
    }
  }
  for (const v of level.vehicles) {
    if (ids.has(v.id)) errors.push(`Id repetido: ${v.id}.`);
    ids.add(v.id);
    if (!COLOR_IDS.has(v.color)) errors.push(`${v.id}: color desconocido "${v.color}".`);
    const fixed = (EMERGENCY as Record<string, string>)[v.kind];
    if (fixed && v.color !== fixed) errors.push(`${v.id}: una emergencia debe ser de color ${fixed}.`);
    if (v.lockedBy && !level.vehicles.some((o) => o.id === v.lockedBy)) errors.push(`${v.id}: su llave (${v.lockedBy}) no existe.`);
    for (const [x, y] of cellsOf(v)) {
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) errors.push(`${v.id}: se sale del aparcamiento.`);
      const key = `${x},${y}`;
      const other = taken.get(key);
      if (other) errors.push(`${v.id} se superpone con ${other} en (${x}, ${y}).`);
      taken.set(key, v.id);
    }
  }

  // Dos vehículos en diagonal no pueden cruzarse en X.
  const occ = new Occupancy(level.cols, level.rows, level.vehicles, level.obstacles);
  for (const v of level.vehicles) {
    const [dx, dy] = DIRS[v.dir];
    const cells = cellsOf(v);
    for (let i = 0; i < cells.length - 1; i++) {
      const [x, y] = cells[i];
      const crossing = occ.diagonalBlocker(x, y, -dx, -dy);
      if (crossing && crossing !== v.id) errors.push(`${v.id} se cruza en diagonal con ${crossing}.`);
    }
  }

  const seats = seatsByColor(level.vehicles);
  const riders = new Map<ColorId, number>();
  for (const c of level.queue) riders.set(c, (riders.get(c) ?? 0) + 1);
  for (const color of new Set([...seats.keys(), ...riders.keys()])) {
    const s = seats.get(color) ?? 0;
    const r = riders.get(color) ?? 0;
    if (s !== r) errors.push(`Color ${color}: ${s} asientos pero ${r} pasajeros.`);
  }
  return [...new Set(errors)];
}

/**
 * Arma una fila con exactamente los pasajeros que caben en los vehículos,
 * en bloques de 4 del mismo color, mezclados al azar.
 * (El generador de la fase 3 la hará más inteligente.)
 */
export function balancedQueue(vehicles: readonly Vehicle[], rng: Rng, block = 4): ColorId[] {
  const blocks: ColorId[][] = [];
  for (const [color, seats] of seatsByColor(vehicles)) {
    for (let i = 0; i < seats; i += block) blocks.push(Array(Math.min(block, seats - i)).fill(color));
  }
  return rng.shuffle(blocks).flat();
}
