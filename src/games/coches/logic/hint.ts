import { VEHICLES } from '../config';
import { moveBlocker, occupancyOf } from './engine';
import type { Occupancy } from './grid';
import type { GameState, Vehicle } from './types';

/**
 * Pista: el vehículo que conviene sacar ahora.
 *
 * Recorre la fila buscando el primer color que no tiene asiento esperándolo.
 * Si hay un vehículo de ese color que puede salir, es la pista. Si están todos
 * bloqueados, sigue la cadena de bloqueos hasta el vehículo que hay que
 * quitar primero.
 *
 * Si se conoce el plan con el que se construyó el nivel, se prefiere el
 * siguiente vehículo del plan: siempre puede salir, y si vienes siguiendo
 * las pistas, el nivel se resuelve.
 */
export function hint(state: GameState, plan?: readonly string[]): string | null {
  if (state.status !== 'playing' || state.lot.length === 0) return null;
  const inLot = new Set(state.lot.map((v) => v.id));
  const nextInPlan = plan?.find((id) => inLot.has(id));
  // ¿Vienes siguiendo el plan al pie de la letra? Entonces el siguiente es seguro.
  if (plan && nextInPlan) {
    const done = plan.length - state.lot.length;
    if (plan.indexOf(nextInPlan) === done) return nextInPlan;
  }
  const occ = occupancyOf(state);
  const byId = new Map(state.lot.map((v) => [v.id, v]));

  const covered = new Map<string, number>();
  for (const p of state.slots) {
    if (!p) continue;
    const free = VEHICLES[p.vehicle.kind].capacity - p.filled;
    covered.set(p.vehicle.color, (covered.get(p.vehicle.color) ?? 0) + free);
  }

  // Una emergencia con poco plazo va primero.
  for (const v of state.lot) {
    if (v.deadline === undefined) continue;
    const chain = unblockChain(occ, state.lot, byId, v);
    if (chain && v.deadline - state.moves <= chain.steps + 3) return chain.id;
  }

  const needed = neededColors(state, new Map(covered));
  if (nextInPlan) {
    const color = state.lot.find((v) => v.id === nextInPlan)!.color;
    if (needed.slice(0, 3).includes(color)) return nextInPlan;
  }

  const tried = new Set<string>();
  for (const color of state.queue) {
    const left = covered.get(color) ?? 0;
    if (left > 0) {
      covered.set(color, left - 1);
      continue;
    }
    if (tried.has(color)) continue;
    tried.add(color);
    const candidates = state.lot.filter((v) => v.color === color);
    let best: { id: string; steps: number } | null = null;
    for (const v of candidates) {
      const chain = unblockChain(occ, state.lot, byId, v);
      if (chain && (!best || chain.steps < best.steps)) best = chain;
    }
    if (best) return best.id;
  }
  return state.lot.find((v) => moveBlocker(occ, state.lot, v) === null)?.id ?? null;
}

/** Sigue "quién bloquea a quién" (o quién tiene la llave) hasta un vehículo que sí puede salir. */
function unblockChain(occ: Occupancy, lot: readonly Vehicle[], byId: Map<string, Vehicle>, start: Vehicle): { id: string; steps: number } | null {
  const seen = new Set<string>();
  let current = start;
  for (let steps = 0; ; steps++) {
    if (seen.has(current.id)) return null;
    seen.add(current.id);
    const blocker = moveBlocker(occ, lot, current);
    if (blocker === null) return { id: current.id, steps };
    const next = byId.get(blocker.id);
    if (!next) return null;
    current = next;
  }
}

/** Colores que la fila va a necesitar y que todavía no tienen asiento esperando, en orden. */
function neededColors(state: GameState, covered: Map<string, number>): string[] {
  const out: string[] = [];
  for (const color of state.queue) {
    const left = covered.get(color) ?? 0;
    if (left > 0) covered.set(color, left - 1);
    else if (!out.includes(color)) out.push(color);
  }
  return out;
}
