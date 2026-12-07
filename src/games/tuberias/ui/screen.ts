import type { GameContext } from '../../../core/game';
import { createRng } from '../../../core/rng';
import { clock } from '../../../ui/format';
import { ENVIRONMENTS, POWER_UNLOCK, POWERS, PRESSURE_SECONDS, SPECIALS, type PowerId } from '../config';
import { computeFlow } from '../logic/flow';
import { generateLevel } from '../logic/generator';
import { Session } from '../logic/session';
import type { Level } from '../logic/types';
import { addPower, frontier, markSeen, powers, rewardAll, saveResult, seen, unlock, unlockedPowers, type Inventory } from '../progress';
import { loadSettings, saveSettings } from '../../../ui/sound';
import { Feedback } from './feedback';
import { ICON, stars } from './icons';
import { Scene } from './scene';

/** La Válvula llega más adelante (T5): por ahora no se muestra. */
const POWER_IDS: readonly PowerId[] = (Object.keys(POWERS) as PowerId[]).filter((id) => id !== 'valvula');
const DROP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c3.2 4 5.5 7.2 5.5 10a5.5 5.5 0 01-11 0c0-2.8 2.3-6 5.5-10z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;

/** Explicación de cada novedad, la primera vez que aparece en un nivel. */
const NEWS: Record<string, { icon: string; title: string; text: string }> = {
  inicio: { icon: '↻', title: 'cómo se juega', text: 'Toca una tubería para girarla. Lleva el agua desde la fuente hasta su destino.' },
  ocupadas: { icon: '✕', title: 'casillas ocupadas', text: 'Algunas casillas tienen cosas enterradas: no se pueden usar, hay que rodearlas.' },
  ramas: { icon: 'T', title: 'tuberías en T', text: 'Una T reparte el agua por dos lados: así un color puede llegar a dos destinos.' },
  colores: { icon: '●', title: 'varios colores', text: 'Cada color va a su destino. Si dos colores se tocan, el agua se detiene ahí.' },
  puentes: { icon: '⌒', title: 'puentes', text: 'Un puente deja que dos colores se crucen sin mezclarse.' },
  lados: { icon: '↔', title: 'por los costados', text: 'El agua también puede entrar o salir por los lados del tablero.' },
  dentro: { icon: '◎', title: 'dentro del tablero', text: 'Algunas fuentes y destinos están en medio del tablero: llega a ellos por el lado de su tubería.' },
};

/** Pantalla de juego de Tuberías: une las reglas, la escena y los botones. */
export class PlayScreen {
  private el: HTMLElement;
  private scene = new Scene();
  private feedback = new Feedback(loadSettings());
  private level!: Level;
  private session!: Session;
  private levelNumber: number;
  private inventory: Inventory = powers();
  private available: PowerId[] = [];
  private startedAt = 0;
  private overlay: HTMLElement;
  /** Esperando que el jugador elija la tubería del Giro automático. */
  private choosingGiro = false;
  /** Presión en curso. */
  private pressure = 0;
  private toastTimer = 0;
  private winTimer = 0;
  private tourSteps: PowerId[] = [];
  private news: string[] = [];

  constructor(
    private root: HTMLElement,
    private ctx: GameContext,
    level?: number,
  ) {
    this.levelNumber = level ?? frontier();
    root.innerHTML = `
      <section class="play tub-play">
        <header class="play-top">
          <button class="round-btn" data-action="back" aria-label="Volver">${ICON.back}</button>
          <div class="level-info">
            <span class="level-name"></span>
            <span class="level-sub"><span class="level-stars"></span><span class="people">${DROP}<span class="people-count"></span></span></span>
          </div>
          <div class="tools">
            <button class="tool-btn" data-action="undo" aria-label="Deshacer">${ICON.undo}</button>
            <button class="tool-btn" data-action="hint" aria-label="Pista">${ICON.hint}</button>
            <button class="tool-btn" data-action="restart" aria-label="Reiniciar">${ICON.restart}</button>
          </div>
          <button class="round-btn" data-action="settings" aria-label="Ajustes">${ICON.settings}</button>
        </header>
        <div class="stage">
          <div class="stage-note giro-note" hidden>${ICON.giro}<span>Toca una tubería</span></div>
          <div class="stage-note pressure-note" hidden>${ICON.presion}<span>Presión</span></div>
          <div class="stage-note toast" hidden></div>
        </div>
        <div class="powers" role="toolbar" aria-label="Poderes">
          ${POWER_IDS.map((id) => `<button class="power-btn power-${id}" data-action="power" data-power="${id}" aria-label="${POWERS[id].name}">${ICON[id]}<b class="power-count"></b></button>`).join('')}
        </div>
        <div class="overlay" hidden></div>
      </section>`;
    this.el = root.querySelector('.play')!;
    this.overlay = root.querySelector('.overlay')!;
    root.querySelector('.stage')!.appendChild(this.scene.root);
    root.addEventListener('click', this.onClick);
    this.scene.root.addEventListener('pointerup', this.onPointerUp);
    this.scene.root.addEventListener('contextmenu', this.prevent);
    this.startLevel();
  }

  destroy(): void {
    this.root.removeEventListener('click', this.onClick);
    this.scene.root.removeEventListener('pointerup', this.onPointerUp);
    this.scene.root.removeEventListener('contextmenu', this.prevent);
    clearTimeout(this.toastTimer);
    clearTimeout(this.winTimer);
    clearTimeout(this.pressure);
    this.feedback.destroy();
  }

  private prevent = (e: Event) => e.preventDefault();

  private get ratio(): number {
    const stage = this.el.querySelector('.stage')!.getBoundingClientRect();
    return stage.width ? stage.height / Math.min(stage.width, 520) : 1.7;
  }

  private startLevel(): void {
    clearTimeout(this.winTimer);
    this.level = generateLevel(this.levelNumber);
    this.session = new Session(this.level);
    this.startedAt = 0;
    this.setGiroMode(false);
    this.stopPressure();
    this.available = unlockedPowers(this.levelNumber).filter((id) => POWER_IDS.includes(id));
    this.redraw();
    this.showStart();
  }

  /** Vuelve a dibujar todo el tablero (al empezar o reiniciar). */
  private redraw(): void {
    this.scene.load(this.level, this.session.board, this.session.flow, this.ratio);
    this.updateHud();
  }

  private updateHud(): void {
    const d = this.level.difficulty;
    const { filled } = this.session.flow;
    this.el.querySelector('.level-name')!.textContent = `Nivel ${this.levelNumber}`;
    this.el.querySelector('.level-stars')!.innerHTML = stars(d.stars, d.fire, 11);
    this.el.querySelector('.people-count')!.textContent = `${filled.filter(Boolean).length}/${filled.length}`;
    this.el.querySelector<HTMLButtonElement>('[data-action="undo"]')!.disabled = !this.session.canUndo;
    this.el.querySelector<HTMLButtonElement>('[data-action="restart"]')!.disabled = this.session.won;
    this.updatePowers();
  }

  private updatePowers(): void {
    for (const id of POWER_IDS) {
      const btn = this.el.querySelector<HTMLButtonElement>(`[data-power="${id}"]`)!;
      btn.hidden = !this.available.includes(id);
      btn.querySelector('.power-count')!.textContent = String(this.inventory[id]);
      btn.disabled = this.inventory[id] <= 0 || !this.powerUseful(id);
    }
  }

  /** ¿Tiene sentido usar este poder ahora? */
  private powerUseful(id: PowerId): boolean {
    if (this.session.won) return false;
    switch (id) {
      case 'giro':
      case 'fontanero':
        return this.session.wrongPieces().length > 0;
      case 'presion':
        return !this.pressure;
      case 'valvula':
        return false;
    }
  }

  private toast(text: string): void {
    const el = this.el.querySelector<HTMLElement>('.toast')!;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (el.hidden = true), 1600);
  }

  // ——— Entrada ———

  /** El giro se decide al soltar el dedo: así la vibración funciona en iPhone. */
  private onPointerUp = (e: PointerEvent) => {
    this.feedback.unlock();
    if (!this.overlay.hidden || this.session.won) return;
    const cell = this.scene.cellAt(e.clientX, e.clientY);
    if (cell < 0 || !this.session.canTap(cell)) return;
    if (this.choosingGiro) {
      this.useGiro(cell);
      return;
    }
    this.session.tap(cell);
    if (!this.startedAt) this.startedAt = Date.now();
    this.feedback.rotate();
    this.feedback.haptic(8);
    this.scene.clearHint();
    this.changed(cell, 1);
  };

  /** Tras cualquier cambio en el tablero: dibuja, suena y mira si se ganó. */
  private changed(cell: number | undefined, turns: number, force: number[] = []): void {
    const result = this.scene.update(this.session.board, this.session.flow, cell, force);
    if (cell !== undefined) this.scene.turn(this.session.board, cell, turns);
    if (result.wet) this.feedback.flow();
    if (result.blocked) {
      this.feedback.blocked();
      this.feedback.haptic(20);
    }
    result.filled.forEach((k, n) => setTimeout(() => this.feedback.fill(k + n), Math.min(result.delay, 900) + n * 140));
    this.updateHud();
    if (this.session.won) {
      this.setGiroMode(false);
      this.stopPressure();
      this.scene.clearHint();
      this.el.querySelector<HTMLElement>('.toast')!.hidden = true;
      const wait = Math.min(result.delay, 1400) + 300;
      this.winTimer = window.setTimeout(() => {
        this.scene.celebrate();
        this.winTimer = window.setTimeout(() => this.showWin(), 900);
      }, wait);
    }
  }

  private onClick = (e: Event) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    this.feedback.unlock();
    const actions: Record<string, () => void> = {
      back: () => this.ctx.navigate('tuberias/niveles'),
      home: () => this.ctx.exit(),
      levels: () => this.ctx.navigate('tuberias/niveles'),
      settings: () => this.showSettings(),
      undo: () => this.undo(),
      hint: () => this.showHint(),
      restart: () => this.showRestart(),
      'restart-yes': () => {
        this.closeOverlay();
        this.restart();
      },
      play: () => {
        this.closeOverlay();
        for (const key of this.news) markSeen(`novedad:${key}`);
        this.tour();
      },
      'tour-next': () => this.nextTourStep(),
      next: () => this.nextLevel(),
      pick: () => this.pickReward(target.dataset.power as PowerId),
      close: () => this.closeOverlay(),
      power: () => this.usePower(target.dataset.power as PowerId),
      'toggle-sound': () => this.toggle('sound', target),
      'toggle-haptics': () => this.toggle('haptics', target),
      skip: () => this.nextLevel(),
    };
    actions[target.dataset.action!]?.();
  };

  // ——— Poderes ———

  private setGiroMode(on: boolean): void {
    this.choosingGiro = on;
    this.el.querySelector<HTMLElement>('.giro-note')!.hidden = !on;
    this.el.querySelector('[data-power="giro"]')?.classList.toggle('active', on);
  }

  private spend(id: PowerId): void {
    this.inventory = addPower(id, -1);
    this.feedback.power();
    if (!this.startedAt) this.startedAt = Date.now();
    this.updatePowers();
  }

  private usePower(id: PowerId): void {
    if (this.inventory[id] <= 0 || !this.powerUseful(id)) return;
    if (id === 'giro') {
      this.setGiroMode(!this.choosingGiro);
      return;
    }
    this.setGiroMode(false);
    this.scene.clearHint();
    if (id === 'fontanero') {
      const before = this.session.board.cells.map((c) => (c.kind === 'pipe' ? c.rot : 0));
      const cells = this.session.plumber(createRng(Date.now()));
      if (!cells.length) return;
      this.spend(id);
      this.toast(POWERS[id].name);
      this.changed(undefined, 0, cells);
      for (const cell of cells) {
        const c = this.session.board.cells[cell];
        if (c.kind === 'pipe') this.scene.turn(this.session.board, cell, (c.rot - before[cell] + 4) % 4 || 0);
      }
    } else if (id === 'presion') {
      this.spend(id);
      const solved = this.session.solvedBoard();
      this.scene.ghost(solved, computeFlow(solved), this.level.path, PRESSURE_SECONDS * 1000);
      this.el.querySelector<HTMLElement>('.pressure-note')!.hidden = false;
      this.pressure = window.setTimeout(() => this.stopPressure(), PRESSURE_SECONDS * 1000);
      this.updatePowers();
    }
  }

  private stopPressure(): void {
    clearTimeout(this.pressure);
    this.pressure = 0;
    this.el.querySelector<HTMLElement>('.pressure-note')!.hidden = true;
    if (this.session) this.updatePowers();
  }

  /** Giro automático: la tubería tocada se coloca bien y queda fija, con candado. */
  private useGiro(cell: number): void {
    this.setGiroMode(false);
    const turns = this.session.autoRotate(cell);
    if (turns < 0) return;
    if (!turns) this.toast('Esa ya estaba bien');
    this.spend('giro');
    this.feedback.haptic(12);
    this.scene.clearHint();
    this.changed(cell, turns);
  }

  // ——— Recorrido de los poderes (la primera vez que aparece cada uno) ———

  private tour(): void {
    this.tourSteps = this.available.filter((id) => !seen(`poder:${id}`));
    this.nextTourStep();
  }

  private nextTourStep(): void {
    this.el.querySelector('.coach')?.remove();
    const id = this.tourSteps.shift();
    if (!id) return;
    markSeen(`poder:${id}`);
    const btn = this.el.querySelector<HTMLElement>(`[data-power="${id}"]`)!;
    btn.scrollIntoView({ inline: 'center', block: 'nearest' });
    const r = btn.getBoundingClientRect();
    const box = this.el.getBoundingClientRect();
    const left = this.tourSteps.length;
    const coach = document.createElement('div');
    coach.className = 'coach';
    coach.innerHTML = `
      <div class="coach-spot power-${id}" style="left:${r.left - box.left - 6}px;top:${r.top - box.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>
      <div class="coach-bubble power-${id}" style="bottom:${box.bottom - r.top + 18}px">
        <span class="coach-ico">${ICON[id]}</span>
        <b>${POWER_UNLOCK[id] > 1 ? 'Nuevo poder: ' : ''}${POWERS[id].name}</b>
        <p>${POWERS[id].description}</p>
        <p class="coach-count">Tienes ${this.inventory[id]}. ${POWER_UNLOCK[id] > 1 ? 'Ganas más al superar niveles.' : 'Ganas más al superar niveles, y pronto llegarán otros poderes.'}</p>
        <button class="primary" data-action="tour-next">${left ? `Siguiente (${left} más)` : 'Entendido'}</button>
      </div>`;
    this.el.appendChild(coach);
  }

  // ——— Herramientas ———

  private undo(): void {
    const cell = this.session.undo();
    if (cell === null) return;
    this.feedback.undo();
    this.scene.clearHint();
    this.changed(cell, -1);
  }

  private restart(): void {
    this.session.restart();
    this.startedAt = 0;
    this.stopPressure();
    this.setGiroMode(false);
    this.redraw();
    this.feedback.undo();
  }

  private showHint(): void {
    const h = this.session.hint();
    if (!h) return;
    this.scene.highlight(h.cell);
    this.toast(h.taps === 1 ? 'Gírala una vez' : `Gírala ${h.taps} veces`);
  }

  private nextLevel(): void {
    this.closeOverlay();
    unlock(this.levelNumber + 1);
    this.levelNumber++;
    history.replaceState(null, '', `#/tuberias/${this.levelNumber}`);
    this.startLevel();
  }

  // ——— Ventanas ———

  private openOverlay(html: string): void {
    this.overlay.innerHTML = `<div class="sheet">${html}</div>`;
    this.overlay.hidden = false;
  }

  private closeOverlay(): void {
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
  }

  private showStart(): void {
    const d = this.level.difficulty;
    const place = ENVIRONMENTS[this.level.environment].name;
    const special = this.level.special ? SPECIALS[this.level.special] : null;
    const { board } = this.level;
    const pipes = board.cells.flatMap((c) => (c.kind === 'pipe' ? [c.shape] : []));
    const features: [key: string, present: boolean][] = [
      ['inicio', true],
      ['ocupadas', board.cells.some((c) => c.kind === 'object')],
      ['ramas', board.drains.length > board.sources.length],
      ['colores', board.sources.length > 1],
      ['puentes', pipes.includes('puente')],
      ['lados', [...board.sources, ...board.drains].some((p) => !p.inside && (p.side === 2 || p.side === 8))],
      ['dentro', board.cells.some((c) => c.kind === 'port')],
    ];
    this.news = features.filter(([key, present]) => present && !seen(`novedad:${key}`)).map(([key]) => key);
    this.openOverlay(`
      <p class="eyebrow">${place}</p>
      <h2>Nivel ${this.levelNumber}</h2>
      ${stars(d.stars, d.fire, 28)}
      <p class="tier">${d.name}</p>
      ${special ? `<div class="special"><b>Nivel especial · ${special.name}</b><span>${special.description}</span></div>` : ''}
      ${this.news.map((key) => NEWS[key]).map((n) => `<div class="news"><span class="news-ico">${n.icon}</span><span><b>Nuevo: ${n.title}</b>${n.text}</span></div>`).join('')}
      <button class="primary" data-action="play">Jugar</button>`);
  }

  private showWin(): void {
    this.feedback.win();
    const secs = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    const moves = this.session.moves;
    const old = saveResult(this.levelNumber, secs, moves);
    unlock(this.levelNumber + 1);
    // Primera vez que se supera: uno más de cada poder. Al repetirlo: eliges uno.
    const ids = unlockedPowers(this.levelNumber).filter((id) => POWER_IDS.includes(id));
    if (!old) this.inventory = rewardAll(ids);
    this.updatePowers();
    const isRecord = old && (secs < old.time || moves < old.moves);
    const record = !old ? '' : isRecord ? '<p class="record">¡Nuevo récord!</p>' : `<p class="muted">Tu récord: ${clock(old.time)} · ${old.moves} jugadas</p>`;
    const note = !old
      ? `<div class="reward">${ids.map((id) => `<span class="power-${id}">${ICON[id]}+1</span>`).join('')}</div><p class="muted">${ids.length > 1 ? 'Ganaste un poder de cada tipo.' : 'Ganaste un poder.'}</p>`
      : `${record}<p class="muted">Elige un poder de premio:</p><div class="reward pick">${ids.map((id) => `<button class="power-${id}" data-action="pick" data-power="${id}" aria-label="${POWERS[id].name}">${ICON[id]}+1</button>`).join('')}</div>`;
    this.openOverlay(`
      <p class="eyebrow">¡Genial!</p>
      <h2>Nivel ${this.levelNumber} completado</h2>
      <div class="facts">
        <div><b>${clock(secs)}</b><span>tiempo</span></div>
        <div><b>${moves}</b><span>jugadas</span></div>
      </div>
      ${note}
      <button class="primary" data-action="next">Siguiente nivel</button>
      <button class="secondary" data-action="levels">Ver niveles</button>`);
  }

  private pickReward(id: PowerId): void {
    const box = this.overlay.querySelector('.reward.pick');
    if (!box || box.classList.contains('done')) return;
    this.inventory = addPower(id, 1);
    this.updatePowers();
    box.classList.add('done');
    box.querySelector(`[data-power="${id}"]`)?.classList.add('chosen');
    this.feedback.fill();
  }

  private showRestart(): void {
    if (!this.session.moves || this.session.won) return;
    this.openOverlay(`
      <h2>¿Reiniciar el nivel?</h2>
      <p class="muted">Las tuberías vuelven a como estaban. Las que tienen candado se quedan bien.</p>
      <div class="row">
        <button class="secondary" data-action="close">No, seguir</button>
        <button class="primary" data-action="restart-yes">Reiniciar</button>
      </div>`);
  }

  private showSettings(): void {
    const s = this.feedback.settings;
    const sw = (key: string, label: string, on: boolean) =>
      `<button class="switch-row" data-action="toggle-${key}" aria-pressed="${on}"><span>${label}</span><i></i></button>`;
    this.openOverlay(`
      <h2>Ajustes</h2>
      ${sw('sound', 'Sonido', s.sound)}
      ${sw('haptics', 'Vibración', s.haptics)}
      <button class="secondary" data-action="skip">Saltar al siguiente nivel</button>
      <button class="secondary" data-action="levels">Ver niveles</button>
      <button class="secondary" data-action="home">Menú principal</button>
      <button class="primary" data-action="close">Seguir jugando</button>`);
  }

  private toggle(key: 'sound' | 'haptics', button: HTMLElement): void {
    const settings = { ...this.feedback.settings, [key]: !this.feedback.settings[key] };
    this.feedback.settings = settings;
    saveSettings(settings);
    button.setAttribute('aria-pressed', String(settings[key]));
    if (key === 'sound' && settings.sound) {
      this.feedback.unlock();
      this.feedback.rotate();
    }
    if (key === 'haptics' && settings.haptics) this.feedback.haptic(15);
  }
}
