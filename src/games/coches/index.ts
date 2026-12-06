import type { PuzzleGame } from '../../core/game';
import { frontier, records, resetProgress } from './progress';
import { cochesCover } from './ui/cover';
import { renderLevels } from './ui/levels';
import { PlayScreen } from './ui/screen';

export const coches: PuzzleGame = {
  id: 'coches',
  name: 'Coches',
  tagline: 'Lleva a cada pasajero en el coche de su color.',
  cover: cochesCover,
  reset: resetProgress,
  summary() {
    const done = Object.keys(records()).length;
    return {
      next: `Nivel ${frontier()}`,
      progress: done ? `${done} ${done === 1 ? 'nivel superado' : 'niveles superados'}` : 'Empieza por el nivel 1',
    };
  },
  /** Rutas: #/coches (seguir), #/coches/niveles, #/coches/12 (un nivel concreto). */
  mount(root, ctx) {
    const [first] = ctx.path;
    if (first === 'niveles') return renderLevels(root, ctx);
    const level = Number(first);
    // Solo se puede jugar un nivel ya desbloqueado.
    const screen = new PlayScreen(root, ctx, Number.isInteger(level) && level >= 1 && level <= frontier() ? level : undefined);
    return () => screen.destroy();
  },
};
