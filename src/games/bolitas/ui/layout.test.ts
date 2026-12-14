import { describe, expect, it } from 'vitest';
import { measure } from './layout';

describe('medidas de Bolitas', () => {
  it('en un iPhone los tubos se pueden tocar y las bolitas se leen', () => {
    const cases: [tubes: number, capacity: number][] = [
      [5, 3],
      [5, 4],
      [7, 4],
      [9, 4],
      [11, 5],
      [14, 5],
    ];
    for (const [tubes, capacity] of cases) {
      const box = measure(390, 630, tubes, capacity);
      expect(box.tube, `${tubes} tubos`).toBeGreaterThanOrEqual(40);
      expect(box.ball, `${tubes} tubos`).toBeGreaterThanOrEqual(28);
      expect(box.boxes).toHaveLength(tubes);
      for (const tube of box.boxes) {
        expect(tube.x).toBeGreaterThanOrEqual(0);
        expect(tube.x + tube.w).toBeLessThanOrEqual(390.5);
        expect(tube.y + tube.h).toBeLessThanOrEqual(630);
      }
    }
  });

  it('en un teléfono estrecho los tubos de una fila siguen pudiéndose tocar', () => {
    const box = measure(320, 640, 7, 4);
    expect(box.tube).toBeGreaterThanOrEqual(40);
    expect(box.ball).toBeGreaterThanOrEqual(28);
  });
});
