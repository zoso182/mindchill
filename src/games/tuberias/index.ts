import type { PuzzleGame } from '../../core/game';
import { frontier, records, resetProgress } from './progress';
import { tuberiasCover } from './ui/cover';
import { renderLevels } from './ui/levels';
import { PlayScreen } from './ui/screen';

export const tuberias: PuzzleGame = {
  id: 'tuberias',
  name: 'Tuberías',
  tagline: 'Gira las tuberías y lleva el agua a su destino.',
  cover: tuberiasCover,
  reset: resetProgress,
  summary() {
    const done = Object.keys(records()).length;
    return {
      next: `Nivel ${frontier()}`,
      progress: done ? `${done} ${done === 1 ? 'nivel superado' : 'niveles superados'}` : 'Empieza por el nivel 1',
    };
  },
  /** Rutas: #/tuberias (seguir), #/tuberias/niveles, #/tuberias/12 (un nivel concreto). */
  mount(root, ctx) {
    const [first] = ctx.path;
    if (first === 'niveles') return renderLevels(root, ctx);
    const level = Number(first);
    const screen = new PlayScreen(root, ctx, Number.isInteger(level) && level >= 1 && level <= frontier() ? level : undefined);
    return () => screen.destroy();
  },
};
