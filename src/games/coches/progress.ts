import { load, remove, save } from '../../core/storage';
import { POWER_UNLOCK, POWERS, STARTING_POWERS, type PowerId } from './config';

/** Lo que se guarda del progreso en Coches (en este dispositivo). */

const FRONTIER_KEY = 'coches:level';
const RECORDS_KEY = 'coches:records';
const POWERS_KEY = 'coches:powers';
const SEEN_KEY = 'coches:seen';

/** Empieza Coches desde cero: nivel 1, sin récords, poderes iniciales y explicaciones otra vez. */
export function resetProgress(): void {
  for (const key of [FRONTIER_KEY, RECORDS_KEY, POWERS_KEY, SEEN_KEY]) remove(key);
}

export interface LevelRecord {
  /** Mejor tiempo, en segundos. */
  time: number;
  /** Menos jugadas. */
  moves: number;
}

/** Nivel más alto desbloqueado (el siguiente por jugar en la aventura). */
export function frontier(): number {
  return load<number>(FRONTIER_KEY, 1);
}

export function unlock(level: number): void {
  if (level > frontier()) save(FRONTIER_KEY, level);
}

export function records(): Record<string, LevelRecord> {
  return load<Record<string, LevelRecord>>(RECORDS_KEY, {});
}

/**
 * Guarda el resultado de un nivel superado. Devuelve el récord anterior
 * (o `undefined` si es la primera vez).
 */
export function saveResult(level: number, time: number, moves: number): LevelRecord | undefined {
  const all = records();
  const old = all[level];
  all[level] = { time: Math.min(time, old?.time ?? Infinity), moves: Math.min(moves, old?.moves ?? Infinity) };
  save(RECORDS_KEY, all);
  return old;
}

export type Inventory = Record<PowerId, number>;

export function powers(): Inventory {
  const start = Object.fromEntries(Object.keys(POWERS).map((id) => [id, STARTING_POWERS])) as Inventory;
  const saved = load<Partial<Inventory> & { vip?: number }>(POWERS_KEY, {});
  // El VIP pasó a llamarse Grúa: se conservan los que había.
  if (saved.vip !== undefined && saved.grua === undefined) saved.grua = saved.vip;
  delete saved.vip;
  return { ...start, ...saved };
}

/** Suma (o resta, con negativo) a un poder. */
export function addPower(id: PowerId, amount: number): Inventory {
  const inv = powers();
  inv[id] = Math.max(0, inv[id] + amount);
  save(POWERS_KEY, inv);
  return inv;
}

/** Poderes disponibles: van apareciendo según el nivel alcanzado. */
export function unlockedPowers(level = frontier()): PowerId[] {
  const reached = Math.max(level, frontier());
  return (Object.keys(POWERS) as PowerId[]).filter((id) => POWER_UNLOCK[id] <= reached);
}

/** Premio por superar un nivel por primera vez: uno de cada poder disponible. (Al repetirlo, se elige uno con `addPower`.) */
export function rewardAll(ids: PowerId[] = unlockedPowers()): Inventory {
  for (const id of ids) addPower(id, 1);
  return powers();
}

/** Explicaciones ya vistas (poderes y novedades), para mostrarlas solo una vez. */
export function seen(key: string): boolean {
  return load<string[]>(SEEN_KEY, []).includes(key);
}

export function markSeen(key: string): void {
  const all = load<string[]>(SEEN_KEY, []);
  if (!all.includes(key)) save(SEEN_KEY, [...all, key]);
}
