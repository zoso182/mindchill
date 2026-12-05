import { VEHICLES } from '../config';
import { exitBlocker, Occupancy } from './grid';
import type { GameState, Level, Parked, Status, TapOutcome } from './types';

/** Estado inicial de una partida. */
export function createState(level: Level): GameState {
  const state: GameState = {
    cols: level.cols,
    rows: level.rows,
    lot: level.vehicles.map((v) => ({ ...v })),
    slots: Array.from({ length: level.slots }, () => null),
    queue: [...level.queue],
    arrivals: 0,
    status: 'playing',
  };
  return { ...state, status: computeStatus(state) };
}

/** Añade un hueco de espera vacío (ayuda cuando los huecos se llenan). */
export function addSlot(state: GameState): GameState {
  const next = { ...state, slots: [...state.slots, null] };
  return { ...next, status: computeStatus(next) };
}

/** El jugador toca un vehículo del aparcamiento. */
export function tap(state: GameState, vehicleId: string): { state: GameState; outcome: TapOutcome } {
  const parked = park(state, vehicleId);
  if (parked.outcome.type !== 'moved') return parked;
  const { state: next, boarded, departed } = board(parked.state);
  return { state: next, outcome: { ...parked.outcome, boarded, departed } };
}

/**
 * Primera mitad de una jugada: el vehículo sale y ocupa un hueco,
 * todavía sin que suba nadie. (La interfaz la usa para animar paso a paso.)
 */
export function park(state: GameState, vehicleId: string): { state: GameState; outcome: TapOutcome } {
  const vehicle = state.lot.find((v) => v.id === vehicleId);
  if (state.status !== 'playing' || !vehicle) return { state, outcome: { type: 'ignored' } };

  const blockerId = exitBlocker(new Occupancy(state.cols, state.rows, state.lot), vehicle);
  if (blockerId) return { state, outcome: { type: 'blocked', vehicleId, blockerId } };

  const slot = state.slots.indexOf(null);
  if (slot === -1) return { state, outcome: { type: 'no-slot', vehicleId } };

  const slots = [...state.slots];
  slots[slot] = { vehicle, filled: 0, arrival: state.arrivals };
  const next: GameState = {
    ...state,
    lot: state.lot.filter((v) => v.id !== vehicleId),
    slots,
    arrivals: state.arrivals + 1,
  };
  return { state: next, outcome: { type: 'moved', vehicleId, slot, boarded: 0, departed: [] } };
}

/**
 * Sube una sola persona, si puede. Devuelve `null` si la primera de la fila
 * no tiene vehículo de su color esperando.
 */
export function boardOne(state: GameState): { state: GameState; slot: number; departed: string | null } | null {
  if (state.queue.length === 0) return null;
  const index = firstMatch(state.slots, state.queue[0]);
  if (index === -1) return null;
  const slots = [...state.slots];
  const parked = { ...slots[index]! };
  parked.filled++;
  let departed: string | null = null;
  if (parked.filled === VEHICLES[parked.vehicle.kind].capacity) {
    departed = parked.vehicle.id;
    slots[index] = null;
  } else {
    slots[index] = parked;
  }
  const next: GameState = { ...state, slots, queue: state.queue.slice(1) };
  return { state: { ...next, status: computeStatus(next) }, slot: index, departed };
}

/**
 * Suben pasajeros mientras la primera persona de la fila tenga un vehículo
 * de su color esperando. Los vehículos llenos se van y liberan su hueco.
 */
export function board(state: GameState): { state: GameState; boarded: number; departed: string[] } {
  let current = state;
  let boarded = 0;
  const departed: string[] = [];
  for (let step = boardOne(current); step; step = boardOne(current)) {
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

  const frontCanBoard = state.queue.length > 0 && firstMatch(state.slots, state.queue[0]) !== -1;
  if (frontCanBoard) return 'playing';

  const hasFreeSlot = state.slots.includes(null);
  if (!hasFreeSlot) return 'lost';

  const occ = new Occupancy(state.cols, state.rows, state.lot);
  const anyCanLeave = state.lot.some((v) => exitBlocker(occ, v) === null);
  return anyCanLeave ? 'playing' : 'lost';
}

/** Vehículos que ahora mismo pueden salir (útil para pistas y para el solucionador). */
export function movableVehicles(state: GameState): string[] {
  const occ = new Occupancy(state.cols, state.rows, state.lot);
  return state.lot.filter((v) => exitBlocker(occ, v) === null).map((v) => v.id);
}
