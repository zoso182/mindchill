import { describe, expect, it } from 'vitest';
import { COLORS, DIFFICULTIES, VEHICLES } from './config';

describe('configuración de Coches', () => {
  it('las capacidades son múltiplos de 4', () => {
    for (const v of Object.values(VEHICLES)) expect(v.capacity % 4).toBe(0);
  });

  it('hay 12 colores sin repetir', () => {
    expect(COLORS).toHaveLength(12);
    expect(new Set(COLORS.map((c) => c.hex)).size).toBe(12);
  });

  it('la dificultad nunca baja de un nivel al siguiente', () => {
    for (let i = 1; i < DIFFICULTIES.length; i++) {
      const prev = DIFFICULTIES[i - 1];
      const cur = DIFFICULTIES[i];
      expect(cur.colors).toBeGreaterThanOrEqual(prev.colors);
      expect(cur.slots).toBeLessThanOrEqual(prev.slots);
      expect(cur.tangle).toBeGreaterThanOrEqual(prev.tangle);
      expect(cur.visibleQueue).toBeGreaterThanOrEqual(prev.visibleQueue);
    }
  });

  it('cada dificultad usa como máximo los colores que existen', () => {
    for (const d of DIFFICULTIES) expect(d.colors).toBeLessThanOrEqual(COLORS.length);
  });
});
