import type { GameContext } from '../../../core/game';
import { POWERS, SPECIALS, type PowerId } from '../config';
import { levelLook } from '../logic/generator';
import { difficultyFor, specialFor } from '../logic/progression';
import { frontier, powers, records, unlockedPowers } from '../progress';
import { ENVIRONMENTS } from './environments';
import { ICON, stars } from './icons';
import { clock } from './screen';

/** Niveles bloqueados que se asoman al final de la lista. */
const PREVIEW_LOCKED = 3;

/**
 * Pantalla de niveles: continuar la aventura o repetir cualquier nivel
 * ya desbloqueado para batir su récord.
 */
export function renderLevels(root: HTMLElement, ctx: GameContext): () => void {
  const top = frontier();
  const recs = records();
  const inv = powers();
  const done = Object.keys(recs).length;
  const next = difficultyFor(top);
  const look = levelLook(top);
  const env = ENVIRONMENTS[look.scenery].name;

  const tile = (n: number) => {
    const d = difficultyFor(n);
    const special = specialFor(n);
    const rec = recs[n];
    const locked = n > top;
    const cls = ['level-tile', `tier-${d.stars}${d.fire ? 'f' : ''}`, locked ? 'locked' : '', n === top ? 'current' : '', rec ? 'done' : ''].join(' ');
    const label = locked ? `Nivel ${n}, bloqueado` : `Nivel ${n}, ${d.name}${special ? `, especial: ${SPECIALS[special].name}` : ''}${rec ? `, récord ${clock(rec.time)}` : ''}`;
    return `
      <button class="${cls}" ${locked ? 'disabled' : `data-level="${n}"`} aria-label="${label}">
        ${special && !locked ? ICON.special : ''}
        <span class="tile-num">${n}</span>
        ${locked ? `<span class="tile-lock">${ICON.lock}</span>` : stars(d.stars, d.fire, 10)}
        <span class="tile-foot">${rec ? `${ICON.check}${clock(rec.time)}` : n === top ? 'Jugar' : '&nbsp;'}</span>
      </button>`;
  };

  root.innerHTML = `
    <section class="screen levels">
      <header class="topbar">
        <button class="icon-btn" data-go="" aria-label="Volver a la portada">${ICON.back}</button>
        <h1>Coches</h1>
        <span class="spacer"></span>
      </header>

      <button class="continue-card tier-${next.stars}${next.fire ? 'f' : ''}" data-level="${top}">
        <span class="continue-text">
          <small>${done ? 'Continuar' : 'Empezar'} · ${env}</small>
          <strong>Nivel ${top}</strong>
          <span>${stars(next.stars, next.fire, 13)} ${next.name}</span>
        </span>
        <span class="continue-play">${ICON.play}</span>
      </button>

      <div class="stats">
        <div class="done"><b>${done}</b><span>niveles<br />superados</span></div>
        <div class="inv" aria-label="Poderes">
          ${unlockedPowers().map((id: PowerId) => `<span class="stat-power power-${id}" title="${POWERS[id].name}" aria-label="${POWERS[id].name}: ${inv[id]}">${ICON[id]}${inv[id]}</span>`).join('')}
        </div>
      </div>

      <h2 class="section-title">Todos los niveles</h2>
      <p class="section-note">Repite cualquiera para batir tu récord. ${ICON.special} = nivel especial.</p>
      <div class="level-grid">
        ${Array.from({ length: top + PREVIEW_LOCKED }, (_, i) => tile(i + 1)).join('')}
      </div>
    </section>`;

  // Que el nivel actual quede a la vista.
  if (top > 24) requestAnimationFrame(() => root.querySelector('.level-tile.current')?.scrollIntoView({ block: 'center' }));

  const onClick = (e: Event) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-level],[data-go]');
    if (!el) return;
    if (el.dataset.level) ctx.navigate(`coches/${el.dataset.level}`);
    else ctx.navigate(el.dataset.go ?? '');
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
