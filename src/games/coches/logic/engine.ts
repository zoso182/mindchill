import { FOG_VISIBLE, QUEUE_VISIBLE, VEHICLES, isEmergency } from '../config';
import { exitBlocker, Occupancy } from './grid';
import type { ColorId } from '../config';
import type { Vehicle } from './types';
import type { GameState, Level, Parked, Status, TapOutcome } from './types';

/** Mapa de ocupación del aparcamiento: vehículos (los dados o los del estado) y obstáculos. */
export function occupancyOf(state: GameState, lot: readonly Vehicle[] = state.lot): Occupancy {
  return new Occupancy(state.cols, state.rows, lot, state.obstacles);
}

/**
 * Qué impide salir a un vehículo: el candado (si el coche con la llave sigue
 * en el aparcamiento) o lo que tenga delante. `null` si puede salir.
 */
export function moveBlocker(occ: Occupancy, lot: readonly Vehicle[], v: Vehicle): { id: string; lock: boolean } | null {
  if (v.lockedBy && lot.some((o) => o.id === v.lockedBy)) return { id: v.lockedBy, lock: true };
  const id = exitBlocker(occ, v);
  return id === null ? null : { id, lock: false };
}

/** Estado inicial de una partida. */
export function createState(level: Level): GameState {
  const state: GameState = {
    cols: level.cols,
    rows: level.rows,
    lot: level.vehicles.map((v) => ({ ...v })),
    obstacles: level.obstacles ?? [],
    slots: Array.from({ length: level.slots }, () => null),
    queue: [...level.queue],
    arrivals: 0,
    status: 'playing',
    fog: level.fog,
    moves: 0,
  };
  return { ...state, status: computeStatus(state) };
}

/** Añade un hueco de espera vacío (ayuda cuando los huecos se llenan). */
export function addSlot(state: GameState): GameState {
  const next = { ...state, slots: [...state.slots, null] };
  return { ...next, status: computeStatus(next) };
}

/**
 * El jugador toca un vehículo del aparcamiento. `reach` = hasta qué puesto de
 * la fila pueden subir (1 = solo la primera persona; más con el Imán).
 */
export function tap(state: GameState, vehicleId: string, reach = 1, busy: readonly number[] = []): { state: GameState; outcome: TapOutcome } {
  const parked = park(state, vehicleId, busy);
  if (parked.outcome.type !== 'moved') return parked;
  const { state: next, boarded, departed } = board(parked.state, reach);
  return { state: next, outcome: { ...parked.outcome, boarded, departed } };
}

/**
 * Primera mitad de una jugada: el vehículo sale y ocupa un hueco,
 * todavía sin que suba nadie. (La interfaz la usa para animar paso a paso.)
 */
export function park(state: GameState, vehicleId: string, busy: readonly number[] = []): { state: GameState; outcome: TapOutcome } {
  const vehicle = state.lot.find((v) => v.id === vehicleId);
  if (state.status !== 'playing' || !vehicle) return { state, outcome: { type: 'ignored' } };

  const blocker = moveBlocker(occupancyOf(state), state.lot, vehicle);
  if (blocker?.lock) return { state, outcome: { type: 'locked', vehicleId, keyId: blocker.id } };
  if (blocker) return { state, outcome: { type: 'blocked', vehicleId, blockerId: blocker.id } };

  // Hueco libre; mejor uno que no tenga aún un vehículo yéndose en pantalla (`busy`).
  const free = state.slots.flatMap((p, i) => (p ? [] : [i]));
  const slot = free.find((i) => !busy.includes(i)) ?? free[0] ?? -1;
  if (slot === -1) return { state, outcome: { type: 'no-slot', vehicleId } };

  const slots = [...state.slots];
  slots[slot] = { vehicle, filled: 0, arrival: state.arrivals };
  const next: GameState = {
    ...state,
    lot: state.lot.filter((v) => v.id !== vehicleId),
    slots,
    arrivals: state.arrivals + 1,
    moves: state.moves + 1,
  };
  return { state: next, outcome: { type: 'moved', vehicleId, slot, boarded: 0, departed: [] } };
}

/**
 * Sube una sola persona, si puede: la primera de la fila (o, con `reach`,
 * la primera de los `reach` primeros puestos) que tenga un vehículo de su
 * color esperando. Devuelve `null` si nadie puede subir.
 */
export function boardOne(state: GameState, reach = 1): { state: GameState; slot: number; index: number; departed: string | null } | null {
  let index = -1;
  let slot = -1;
  // Médicos y bomberos suben desde cualquier puesto que se vea.
  const seen = state.fog && !state.revealed ? FOG_VISIBLE : QUEUE_VISIBLE;
  const urgent = state.slots.some((p) => p && isEmergency(p.vehicle.kind));
  for (let i = 0; i < Math.min(Math.max(reach, urgent ? seen : 0), state.queue.length); i++) {
    const color = state.queue[i];
    if (i >= reach && color !== 'medico' && color !== 'bombero') continue;
    slot = firstMatch(state.slots, color);
    if (slot !== -1) {
      index = i;
      break;
    }
  }
  if (index === -1) return null;
  const slots = [...state.slots];
  const parked = { ...slots[slot]! };
  parked.filled++;
  let departed: string | null = null;
  if (parked.filled === VEHICLES[parked.vehicle.kind].capacity) {
    departed = parked.vehicle.id;
    slots[slot] = null;
  } else {
    slots[slot] = parked;
  }
  const next: GameState = { ...state, slots, queue: state.queue.filter((_, i) => i !== index) };
  return { state: { ...next, status: computeStatus(next) }, slot, index, departed };
}

/**
 * Suben pasajeros mientras se pueda (ver `boardOne`). Los vehículos llenos
 * se van y liberan su hueco.
 */
export function board(state: GameState, reach = 1): { state: GameState; boarded: number; departed: string[] } {
  let current = state;
  let boarded = 0;
  const departed: string[] = [];
  for (let step = boardOne(current, reach); step; step = boardOne(current, reach)) {
    current = step.state;
    boarded++;
    if (step.departed) departed.push(step.departed);
  }
  return { state: { ...current, status: computeStatus(current) }, boarded, departed };
}

function firstMatch(slots: (Parked | null)[], color: string): number {
  let best = -1;
  slots.forEach((p, i) => {
    if (!p || p.vehicle.color !== color || p.filled >= VEHICLES[p.vehicle.kind].capacity) return;
    if (best === -1 || p.arrival < slots[best]!.arrival) best = i;
  });
  return best;
}

/** ¿Se ganó, se perdió o se sigue jugando? */
export function computeStatus(state: GameState): Status {
  const slotsEmpty = state.slots.every((p) => p === null);
  if (state.lot.length === 0 && state.queue.length === 0 && slotsEmpty) return 'won';

  if (overdue(state)) return 'lost';
  const frontCanBoard = state.queue.length > 0 && firstMatch(state.slots, state.queue[0]) !== -1;
  if (frontCanBoard) return 'playing';

  const hasFreeSlot = state.slots.includes(null);
  if (!hasFreeSlot) return 'lost';

  return movableVehicles(state).length > 0 ? 'playing' : 'lost';
}

/** ¿Hay una emergencia que no salió a tiempo del aparcamiento? */
export function overdue(state: GameState): boolean {
  return state.lot.some((v) => v.deadline !== undefined && state.moves >= v.deadline);
}

/** Jugadas que le quedan a cada emergencia del aparcamiento. */
export function movesLeft(state: GameState, v: { deadline?: number }): number | null {
  return v.deadline === undefined ? null : Math.max(0, v.deadline - state.moves);
}

/** Más jugadas para las emergencias (ayuda gratis al quedarse sin plazo). */
export function extendDeadlines(state: GameState, extra: number): GameState {
  const lot = state.lot.map((v) => (v.deadline === undefined ? v : { ...v, deadline: Math.max(v.deadline, state.moves) + extra }));
  const next = { ...state, lot };
  return { ...next, status: computeStatus(next) };
}

/** Vehículos que ahora mismo pueden salir (útil para pistas y para el solucionador). */
export function movableVehicles(state: GameState): string[] {
  const occ = occupancyOf(state);
  return state.lot.filter((v) => moveBlocker(occ, state.lot, v) === null).map((v) => v.id);
}

/**
 * Poder Grúa: el vehículo elegido sale aunque esté bloqueado, sin ocupar
 * hueco, y se lleva a los primeros pasajeros de su color de la fila (los más
 * cercanos al frente) hasta llenarse. Luego sigue la subida normal.
 *
 * Siempre hay pasajeros suficientes: en cada color, los asientos que quedan
 * son exactamente los pasajeros que quedan.
 */
export function crane(state: GameState, vehicleId: string): { state: GameState; taken: number[] } | null {
  const vehicle = state.lot.find((v) => v.id === vehicleId);
  if (state.status !== 'playing' || !vehicle) return null;
  const capacity = VEHICLES[vehicle.kind].capacity;
  const taken: number[] = [];
  state.queue.forEach((c, i) => {
    if (c === vehicle.color && taken.length < capacity) taken.push(i);
  });
  const skip = new Set(taken);
  const next: GameState = {
    ...state,
    lot: state.lot.filter((v) => v.id !== vehicleId),
    queue: state.queue.filter((_, i) => !skip.has(i)),
  };
  return { state: { ...next, status: computeStatus(next) }, taken };
}

/**
 * Poder Ordenar: reparte de nuevo los colores entre vehículos del mismo tipo
 * (así cada color conserva sus asientos). Los vehículos que antes pueden
 * salir reciben los colores que la fila necesita antes.
 */
export function sortColors(state: GameState): GameState {
  if (state.status !== 'playing' || state.lot.length === 0) return state;
  // Capas: 0 = puede salir ya, 1 = sale cuando se vaya la capa 0, etc.
  const layer = new Map<string, number>();
  let rest = [...state.lot];
  for (let depth = 0; rest.length; depth++) {
    const occ = occupancyOf(state, rest);
    const free = rest.filter((v) => moveBlocker(occ, rest, v) === null);
    if (!free.length) {
      for (const v of rest) layer.set(v.id, depth);
      break;
    }
    for (const v of free) layer.set(v.id, depth);
    const gone = new Set(free.map((v) => v.id));
    rest = rest.filter((v) => !gone.has(v.id));
  }
  const order = [...state.lot].sort((a, b) => layer.get(a.id)! - layer.get(b.id)! || a.y - b.y || a.x - b.x);

  // Colores disponibles por tipo y asientos ya cubiertos por color.
  const pools = new Map<string, ColorId[]>();
  for (const v of state.lot) pools.set(v.kind, [...(pools.get(v.kind) ?? []), v.color]);
  const covered = new Map<ColorId, number>();
  for (const p of state.slots) {
    if (p) covered.set(p.vehicle.color, (covered.get(p.vehicle.color) ?? 0) + VEHICLES[p.vehicle.kind].capacity - p.filled);
  }
  /** Posición en la fila del primer pasajero de este color que aún no tiene asiento. */
  const nextNeed = (color: ColorId): number => {
    let skip = covered.get(color) ?? 0;
    for (let i = 0; i < state.queue.length; i++) {
      if (state.queue[i] !== color) continue;
      if (skip === 0) return i;
      skip--;
    }
    return Infinity;
  };
  const recolor = new Map<string, ColorId>();
  for (const v of order) {
    const pool = pools.get(v.kind)!;
    let best = 0;
    for (let i = 1; i < pool.length; i++) if (nextNeed(pool[i]) < nextNeed(pool[best])) best = i;
    const color = pool.splice(best, 1)[0];
    recolor.set(v.id, color);
    covered.set(color, (covered.get(color) ?? 0) + VEHICLES[v.kind].capacity);
  }
  const lot: Vehicle[] = state.lot.map((v) => ({ ...v, color: recolor.get(v.id)! }));
  const next = { ...state, lot };
  return { ...next, status: computeStatus(next) };
}

/**
 * Poder Rellenar: cada vehículo de los huecos se lleva a los pasajeros de su
 * color que le faltan (los más cercanos al frente) y se va. Quedan libres
 * todos los huecos. Devuelve qué puestos de la fila subieron y a qué hueco.
 */
export function fillParked(state: GameState): { state: GameState; taken: { index: number; slot: number }[] } {
  const taken: { index: number; slot: number }[] = [];
  const used = new Set<number>();
  const order = state.slots
    .map((p, slot) => ({ p, slot }))
    .filter((x): x is { p: Parked; slot: number } => x.p !== null)
    .sort((a, b) => a.p.arrival - b.p.arrival);
  for (const { p, slot } of order) {
    let need = VEHICLES[p.vehicle.kind].capacity - p.filled;
    for (let i = 0; i < state.queue.length && need > 0; i++) {
      if (used.has(i) || state.queue[i] !== p.vehicle.color) continue;
      used.add(i);
      taken.push({ index: i, slot });
      need--;
    }
  }
  const next: GameState = {
    ...state,
    slots: state.slots.map(() => null),
    queue: state.queue.filter((_, i) => !used.has(i)),
  };
  return { state: { ...next, status: computeStatus(next) }, taken };
}

/** Poder Revelar: se ven los ocultos y se va la niebla. */
export function revealAll(state: GameState): GameState {
  return { ...state, revealed: true };
}
