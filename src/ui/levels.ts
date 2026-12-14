import type { GameContext } from '../core/game';
import type { DifficultyBase } from '../core/difficulty';
import type { LevelRecord } from '../core/progress';
import { clock } from './format';
import { ICON, stars } from './icons';

/** Niveles bloqueados que se asoman al final de la lista. */
const PREVIEW_LOCKED = 3;

/** Lo que cada puzzle le da a la pantalla de niveles. */
export interface LevelsSource<P extends string> {
  /** Ruta del puzzle, por ejemplo "coches". */
  id: string;
  title: string;
  frontier: number;
  records: Record<string, LevelRecord>;
  difficultyFor(level: number): DifficultyBase;
  /** Nombre del nivel especial, o `null`. */
  specialName(level: number): string | null;
  /** Ambiente del nivel (se muestra en "Continuar"). */
  placeName(level: number): string;
  /** Si es falso, no se menciona el nivel especial: este puzzle no los tiene. */
  showSpecials?: boolean;
  powers: { id: P; name: string; icon: string; count: number }[];
}

/**
 * Pantalla de niveles, igual en todos los puzzles: continuar la aventura
 * o repetir cualquier nivel ya desbloqueado para batir su récord.
 */
export function renderLevels<P extends string>(root: HTMLElement, ctx: GameContext, src: LevelsSource<P>): () => void {
  const top = src.frontier;
  const recs = src.records;
  const done = Object.keys(recs).length;
  const next = src.difficultyFor(top);

  const tile = (n: number) => {
    const d = src.difficultyFor(n);
    const special = src.specialName(n);
    const rec = recs[n];
    const locked = n > top;
    const cls = ['level-tile', `tier-${d.stars}${d.fire ? 'f' : ''}`, locked ? 'locked' : '', n === top ? 'current' : '', rec ? 'done' : ''].join(' ');
    const label = locked ? `Nivel ${n}, bloqueado` : `Nivel ${n}, ${d.name}${special ? `, especial: ${special}` : ''}${rec ? `, récord ${clock(rec.time)}` : ''}`;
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
        <h1>${src.title}</h1>
        <span class="spacer"></span>
      </header>

      <button class="continue-card tier-${next.stars}${next.fire ? 'f' : ''}" data-level="${top}">
        <span class="continue-text">
          <small>${done ? 'Continuar' : 'Empezar'} · ${src.placeName(top)}</small>
          <strong>Nivel ${top}</strong>
          <span>${stars(next.stars, next.fire, 13)} ${next.name}</span>
        </span>
        <span class="continue-play">${ICON.play}</span>
      </button>

      <div class="stats">
        <div class="done"><b>${done}</b><span>niveles<br />superados</span></div>
        <div class="inv" aria-label="Poderes">
          ${src.powers.map((p) => `<span class="stat-power power-${p.id}" title="${p.name}" aria-label="${p.name}: ${p.count}">${p.icon}${p.count}</span>`).join('')}
        </div>
      </div>

      <h2 class="section-title">Todos los niveles</h2>
      <p class="section-note">Repite cualquiera para batir tu récord.${src.showSpecials === false ? '' : ` ${ICON.special} = nivel especial.`}</p>
      <div class="level-grid">
        ${Array.from({ length: top + PREVIEW_LOCKED }, (_, i) => tile(i + 1)).join('')}
      </div>
    </section>`;

  // Que el nivel actual quede a la vista.
  if (top > 24) requestAnimationFrame(() => root.querySelector('.level-tile.current')?.scrollIntoView({ block: 'center' }));

  const onClick = (e: Event) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-level],[data-go]');
    if (!el) return;
    if (el.dataset.level) ctx.navigate(`${src.id}/${el.dataset.level}`);
    else ctx.navigate(el.dataset.go ?? '');
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
