import type { PuzzleGame } from '../../core/game';
import { PlayScreen } from './ui/screen';

export const coches: PuzzleGame = {
  id: 'coches',
  name: 'Coches',
  tagline: 'Vacía el aparcamiento llevando a cada pasajero en el coche de su color.',
  mount(root, ctx) {
    const screen = new PlayScreen(root, ctx);
    return () => screen.destroy();
  },
};
