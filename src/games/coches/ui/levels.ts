import type { GameContext } from '../../../core/game';
import { renderLevels as render } from '../../../ui/levels';
import { POWERS, SPECIALS } from '../config';
import { levelLook } from '../logic/generator';
import { difficultyFor, specialFor } from '../logic/progression';
import { frontier, powers, records, unlockedPowers } from '../progress';
import { ENVIRONMENTS } from './environments';
import { ICON } from './icons';

/** Pantalla de niveles de Coches. */
export function renderLevels(root: HTMLElement, ctx: GameContext): () => void {
  const inv = powers();
  return render(root, ctx, {
    id: 'coches',
    title: 'Coches',
    frontier: frontier(),
    records: records(),
    difficultyFor,
    specialName: (n) => {
      const s = specialFor(n);
      return s ? SPECIALS[s].name : null;
    },
    placeName: (n) => ENVIRONMENTS[levelLook(n).scenery].name,
    powers: unlockedPowers().map((id) => ({ id, name: POWERS[id].name, icon: ICON[id], count: inv[id] })),
  });
}
