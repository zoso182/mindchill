/**
 * Generador de números aleatorios con semilla (mulberry32).
 * Con la misma semilla siempre sale la misma secuencia: así un nivel
 * generado se puede repetir exactamente (por ejemplo, el "Nivel 42").
 */
export interface Rng {
  /** Número entre 0 (incluido) y 1 (excluido). */
  next(): number;
  /** Entero entre 0 (incluido) y max (excluido). */
  int(max: number): number;
  /** Un elemento al azar de la lista. */
  pick<T>(items: readonly T[]): T;
  /** Copia de la lista mezclada. */
  shuffle<T>(items: readonly T[]): T[];
}

export function createRng(seed: number): Rng {
  let state = seed | 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number) => Math.floor(next() * max);
  return {
    next,
    int,
    pick: (items) => items[int(items.length)],
    shuffle: (items) => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}
