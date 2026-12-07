import { load, remove, save } from './storage';

/**
 * Progreso guardado de un puzzle (en este dispositivo): nivel alcanzado,
 * récords, poderes y explicaciones ya vistas. Cada puzzle crea el suyo
 * con su prefijo, por ejemplo `createProgress('coches', …)`.
 */

export interface LevelRecord {
  /** Mejor tiempo, en segundos. */
  time: number;
  /** Menos jugadas. */
  moves: number;
}

export interface PowerSetup<P extends string> {
  ids: readonly P[];
  /** Con cuántos de cada uno se empieza. */
  starting: number;
  /** Nivel desde el que aparece cada poder. */
  unlock: Record<P, number>;
  /** Arreglos sobre lo guardado (por ejemplo, un poder que cambió de nombre). */
  migrate?: (saved: Record<string, number>) => void;
}

export type Inventory<P extends string> = Record<P, number>;

export function createProgress<P extends string>(game: string, setup: PowerSetup<P>) {
  const FRONTIER = `${game}:level`;
  const RECORDS = `${game}:records`;
  const POWERS = `${game}:powers`;
  const SEEN = `${game}:seen`;

  const frontier = (): number => load<number>(FRONTIER, 1);
  const records = (): Record<string, LevelRecord> => load<Record<string, LevelRecord>>(RECORDS, {});
  const powers = (): Inventory<P> => {
    const start = Object.fromEntries(setup.ids.map((id) => [id, setup.starting])) as Inventory<P>;
    const saved = load<Record<string, number>>(POWERS, {});
    setup.migrate?.(saved);
    const known = Object.fromEntries(Object.entries(saved).filter(([id]) => (setup.ids as readonly string[]).includes(id)));
    return { ...start, ...known };
  };
  const addPower = (id: P, amount: number): Inventory<P> => {
    const inv = powers();
    inv[id] = Math.max(0, inv[id] + amount);
    save(POWERS, inv);
    return inv;
  };
  const unlockedPowers = (level = frontier()): P[] => {
    const reached = Math.max(level, frontier());
    return setup.ids.filter((id) => setup.unlock[id] <= reached);
  };

  return {
    frontier,
    records,
    powers,
    addPower,
    unlockedPowers,
    /** Empieza desde cero: nivel 1, sin récords, poderes iniciales y explicaciones otra vez. */
    resetProgress(): void {
      for (const key of [FRONTIER, RECORDS, POWERS, SEEN]) remove(key);
    },
    unlock(level: number): void {
      if (level > frontier()) save(FRONTIER, level);
    },
    /** Guarda el resultado de un nivel superado. Devuelve el récord anterior (o `undefined`). */
    saveResult(level: number, time: number, moves: number): LevelRecord | undefined {
      const all = records();
      const old = all[level];
      all[level] = { time: Math.min(time, old?.time ?? Infinity), moves: Math.min(moves, old?.moves ?? Infinity) };
      save(RECORDS, all);
      return old;
    },
    /** Premio por superar un nivel por primera vez: uno de cada poder disponible. */
    rewardAll(ids: P[] = unlockedPowers()): Inventory<P> {
      for (const id of ids) addPower(id, 1);
      return powers();
    },
    seen(key: string): boolean {
      return load<string[]>(SEEN, []).includes(key);
    },
    markSeen(key: string): void {
      const all = load<string[]>(SEEN, []);
      if (!all.includes(key)) save(SEEN, [...all, key]);
    },
  };
}
