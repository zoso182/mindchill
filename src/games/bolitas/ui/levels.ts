import type { GameContext } from '../../../core/game';
import { renderLevels as render } from '../../../ui/levels';
import { POWERS } from '../config';
import { difficultyFor } from '../logic/generator';
import { frontier, powers, records, unlockedPowers } from '../progress';
import { ICON } from './icons';

/** Pantalla de niveles de Bolitas. */
export function renderLevels(root: HTMLElement, ctx: GameContext): () => void {
  const inv = powers();
  return render(root, ctx, {
    id: 'bolitas',
    title: 'Bolitas',
    frontier: frontier(),
    records: records(),
    difficultyFor,
    specialName: () => null,
    placeName: () => 'El estante',
    showSpecials: false,
    powers: unlockedPowers().map((id) => ({ id, name: POWERS[id].name, icon: ICON[id], count: inv[id] })),
  });
}
