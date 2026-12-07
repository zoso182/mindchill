import type { GameContext } from '../../../core/game';
import { renderLevels as render } from '../../../ui/levels';
import { ENVIRONMENTS, POWERS, SPECIALS } from '../config';
import { difficultyFor, environmentFor, specialFor } from '../logic/generator';
import { frontier, powers, records, unlockedPowers } from '../progress';
import { ICON } from './icons';

/** Pantalla de niveles de Tuberías. */
export function renderLevels(root: HTMLElement, ctx: GameContext): () => void {
  const inv = powers();
  return render(root, ctx, {
    id: 'tuberias',
    title: 'Tuberías',
    frontier: frontier(),
    records: records(),
    difficultyFor,
    specialName: (n) => {
      const s = specialFor(n);
      return s ? SPECIALS[s].name : null;
    },
    placeName: (n) => ENVIRONMENTS[environmentFor(n)].name,
    // La Válvula llega más adelante.
    powers: unlockedPowers()
      .filter((id) => id !== 'valvula')
      .map((id) => ({ id, name: POWERS[id].name, icon: ICON[id], count: inv[id] })),
  });
}
