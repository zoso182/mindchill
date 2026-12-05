import type { PuzzleGame } from '../../core/game';
import { COLORS, DIFFICULTIES } from './config';

const star = (filled: boolean) =>
  `<svg class="star${filled ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>`;
const fire =
  '<svg class="fire" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.5 5.5 4.5 10.5a4.5 4.5 0 01-9 0c0-2 1-3.4 2-4.4 0 1.7.8 2.9 2 3.4C11 8.5 11 5 12 2z"/></svg>';

/** Pantalla provisional: el juego en sí llega en las fases 1 y 2. */
export const coches: PuzzleGame = {
  id: 'coches',
  name: 'Coches',
  tagline: 'Vacía el aparcamiento llevando a cada pasajero en el coche de su color.',
  mount(root, ctx) {
    root.innerHTML = `
      <section class="screen">
        <header class="topbar">
          <button class="icon-btn" data-action="back" aria-label="Volver al menú">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <h1>Coches</h1>
          <span class="spacer"></span>
        </header>
        <p class="lead">En construcción. Así quedarán las dificultades:</p>
        <ul class="tiers">
          ${DIFFICULTIES.map(
            (d) => `
            <li>
              <span class="tier-name">${d.name}</span>
              <span class="stars">${[0, 1, 2, 3, 4].map((i) => star(i < d.stars)).join('')}${d.fire ? fire : ''}</span>
              <span class="chips">${COLORS.slice(0, d.colors)
                .map((c) => `<i style="background:${c.hex}"></i>`)
                .join('')}</span>
            </li>`,
          ).join('')}
        </ul>
      </section>`;
    const back = root.querySelector<HTMLButtonElement>('[data-action="back"]');
    const onBack = () => ctx.exit();
    back?.addEventListener('click', onBack);
    return () => back?.removeEventListener('click', onBack);
  },
};
