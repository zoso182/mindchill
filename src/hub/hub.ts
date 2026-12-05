import type { PuzzleGame } from '../core/game';

const PLAY = `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico fill"><path d="M8 5.5v13a1 1 0 001.5.9l10.4-6.5a1 1 0 000-1.8L9.5 4.6A1 1 0 008 5.5z"/></svg>`;
const GRID = `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>`;

/** Formas de los puzzles que vendrán: solo una pista visual, sin nombre aún. */
const SOON = [
  `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="8" width="22" height="22" rx="6" fill="#F2C7B6"/><rect x="34" y="8" width="22" height="22" rx="6" fill="#C9DAEC"/><rect x="8" y="34" width="22" height="22" rx="6" fill="#C7E2D1"/><rect x="34" y="34" width="22" height="22" rx="6" fill="#F3DFB2"/></svg>`,
  `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="22" cy="24" r="12" fill="#D6CEEE"/><circle cx="42" cy="24" r="12" fill="#F2C7B6"/><circle cx="32" cy="42" r="12" fill="#C7E2D1"/></svg>`,
];

/** Portada de MindChill: el puzzle destacado con su progreso, y los que vendrán. */
export function renderHub(root: HTMLElement, games: readonly PuzzleGame[], go: (path: string) => void): () => void {
  const hour = new Date().getHours();
  const greeting = hour < 6 ? 'Buenas noches' : hour < 13 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
  root.innerHTML = `
    <section class="screen hub">
      <header class="hub-header">
        <img class="hub-logo" src="${import.meta.env.BASE_URL}icon.svg" alt="" width="48" height="48" />
        <div>
          <p class="hub-greeting">${greeting}</p>
          <h1>MindChill</h1>
        </div>
      </header>
      <p class="hub-intro">Puzzles para relajar la mente. Sin anuncios, sin prisas.</p>
      <ul class="game-list">
        ${games
          .map((g) => {
            const s = g.summary();
            return `
          <li class="game-card" data-id="${g.id}">
            <div class="game-cover"></div>
            <div class="game-body">
              <div class="game-title">
                <h2>${g.name}</h2>
                <span class="game-progress">${s.progress}</span>
              </div>
              <p class="game-tagline">${g.tagline}</p>
              <div class="game-actions">
                <button class="primary" data-go="${g.id}">${PLAY}<span>${s.next}</span></button>
                <button class="secondary" data-go="${g.id}/niveles">${GRID}<span>Niveles</span></button>
              </div>
            </div>
          </li>`;
          })
          .join('')}
      </ul>
      <h2 class="section-title">Próximamente</h2>
      <ul class="soon-list">
        ${SOON.map((art) => `<li class="soon-card">${art}<span>Nuevo puzzle</span></li>`).join('')}
      </ul>
      <p class="hub-foot">Hecho con calma · Tu progreso se guarda en este dispositivo</p>
    </section>`;
  for (const g of games) root.querySelector(`[data-id="${g.id}"] .game-cover`)!.appendChild(g.cover());
  const onClick = (e: Event) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-go]');
    if (btn) go(btn.dataset.go!);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
