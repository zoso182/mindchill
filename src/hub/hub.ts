import type { PuzzleGame } from '../core/game';

/** Menú principal: una tarjeta por puzzle y huecos para los que vendrán. */
export function renderHub(root: HTMLElement, games: readonly PuzzleGame[], open: (id: string) => void): () => void {
  root.innerHTML = `
    <section class="screen hub">
      <header class="hub-header">
        <h1>MindChill</h1>
        <p>Puzzles para relajar la mente. Sin anuncios.</p>
      </header>
      <ul class="game-list">
        ${games
          .map(
            (g) => `
          <li>
            <button class="game-card" data-game="${g.id}">
              <span class="game-name">${g.name}</span>
              <span class="game-tagline">${g.tagline}</span>
            </button>
          </li>`,
          )
          .join('')}
        <li><div class="game-card soon"><span class="game-name">Próximamente</span><span class="game-tagline">Más puzzles en camino.</span></div></li>
      </ul>
    </section>`;
  const onClick = (e: Event) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-game]');
    if (btn?.dataset.game) open(btn.dataset.game);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
