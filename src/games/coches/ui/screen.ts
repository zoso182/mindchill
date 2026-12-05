import type { GameContext } from '../../../core/game';
import { load, save } from '../../../core/storage';
import { boardOne, park } from '../logic/engine';
import { generateLevel, type GeneratedLevel } from '../logic/generator';
import { hint } from '../logic/hint';
import { Session } from '../logic/session';
import type { GameState, TapOutcome } from '../logic/types';
import { ENVIRONMENTS } from './environments';
import { Feedback, loadSettings, saveSettings } from './feedback';
import { ICON, stars } from './icons';
import { Scene } from './scene';

const LEVEL_KEY = 'coches:level';
const RECORDS_KEY = 'coches:records';
/** Huecos que caben en la calle (contando los que se desbloquean). */
const MAX_SLOTS = 8;

interface LevelRecord {
  /** Mejor tiempo, en segundos. */
  time: number;
  /** Menos jugadas. */
  moves: number;
}

/** Pantalla de juego de Coches: une las reglas, la escena y los botones. */
export class PlayScreen {
  private el: HTMLElement;
  private scene = new Scene();
  private feedback = new Feedback(loadSettings());
  private gen!: GeneratedLevel;
  private session!: Session;
  private levelNumber = load<number>(LEVEL_KEY, 1);
  /** Las animaciones van en fila, una tras otra; si se acumulan, se aceleran. */
  private chain: Promise<void> = Promise.resolve();
  private pending = 0;
  private startedAt = 0;
  private overlay: HTMLElement;

  constructor(
    private root: HTMLElement,
    private ctx: GameContext,
  ) {
    root.innerHTML = `
      <section class="play">
        <header class="play-top">
          <button class="round-btn" data-action="back" aria-label="Volver al menú">${ICON.back}</button>
          <div class="pill level-pill"><span class="level-name"></span><span class="level-stars"></span></div>
          <div class="pill people-pill">${ICON.person}<span class="people-count"></span></div>
          <button class="round-btn" data-action="settings" aria-label="Ajustes">${ICON.settings}</button>
        </header>
        <div class="stage"></div>
        <footer class="play-bottom">
          <button class="tool-btn" data-action="undo">${ICON.undo}<span>Deshacer</span></button>
          <button class="tool-btn" data-action="hint">${ICON.hint}<span>Pista</span></button>
          <button class="tool-btn" data-action="restart">${ICON.restart}<span>Reiniciar</span></button>
        </footer>
        <div class="overlay" hidden></div>
      </section>`;
    this.el = root.querySelector('.play')!;
    this.overlay = root.querySelector('.overlay')!;
    root.querySelector('.stage')!.appendChild(this.scene.root);
    root.addEventListener('click', this.onClick);
    this.scene.root.addEventListener('pointerdown', this.onPointerDown);
    this.scene.root.addEventListener('pointerup', this.onPointerUp);
    this.startLevel();
  }

  destroy(): void {
    this.root.removeEventListener('click', this.onClick);
    this.scene.root.removeEventListener('pointerdown', this.onPointerDown);
    this.scene.root.removeEventListener('pointerup', this.onPointerUp);
    this.feedback.destroy();
  }

  private startLevel(): void {
    this.gen = generateLevel(this.levelNumber);
    this.session = new Session(this.gen.level);
    this.startedAt = 0;
    this.el.classList.toggle('night', this.gen.night);
    const stage = this.el.querySelector('.stage')!.getBoundingClientRect();
    this.scene.load(this.gen, this.session.state, stage.width ? stage.height / Math.min(stage.width, 520) : 1.7);
    this.updateHud(this.session.state);
    this.showStart();
  }

  private updateHud(state: GameState): void {
    const d = this.gen.difficulty;
    this.el.querySelector('.level-name')!.textContent = `Nivel ${this.levelNumber}`;
    this.el.querySelector('.level-stars')!.innerHTML = stars(d.stars, d.fire, 11);
    this.el.querySelector('.people-count')!.textContent = String(state.queue.length);
    this.el.querySelector<HTMLButtonElement>('[data-action="undo"]')!.disabled = !this.session.canUndo;
  }

  // ——— Entrada ———

  private onPointerDown = () => {
    this.feedback.unlock();
  };

  /**
   * La jugada se decide al soltar el dedo y en ese mismo instante: así la
   * vibración funciona en iPhone y las reglas nunca esperan a la animación.
   */
  private onPointerUp = (e: PointerEvent) => {
    if (!this.overlay.hidden) return;
    this.feedback.unlock();
    const id = this.scene.vehicleAt(e.clientX, e.clientY, this.session.state);
    if (!id) return;
    const before = this.session.state;
    const outcome = this.session.tap(id);
    if (outcome.type === 'ignored') return;
    this.feedback.haptic(outcome.type === 'moved' ? 8 : 20);
    if (outcome.type === 'moved' && !this.startedAt) this.startedAt = Date.now();
    this.el.querySelector<HTMLButtonElement>('[data-action="undo"]')!.disabled = !this.session.canUndo;
    this.enqueue(() => this.animate(before, outcome));
  };

  private onClick = (e: Event) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    this.feedback.unlock();
    const action = target.dataset.action!;
    const actions: Record<string, () => void> = {
      back: () => this.ctx.exit(),
      settings: () => this.showSettings(),
      undo: () => void this.undo(),
      hint: () => void this.showHint(),
      restart: () => this.showRestart(),
      'restart-yes': () => {
        this.closeOverlay();
        void this.restart();
      },
      play: () => this.closeOverlay(),
      next: () => this.nextLevel(),
      'retry-undo': () => {
        this.closeOverlay();
        void this.undo();
      },
      'add-slot': () => {
        this.closeOverlay();
        void this.addSlot();
      },
      retry: () => {
        this.closeOverlay();
        void this.restart();
      },
      close: () => this.closeOverlay(),
      'toggle-sound': () => this.toggle('sound', target),
      'toggle-haptics': () => this.toggle('haptics', target),
      skip: () => this.nextLevel(),
    };
    actions[action]?.();
  };

  // ——— Animaciones en fila ———

  private enqueue(task: () => Promise<void>): void {
    this.pending++;
    if (this.pending > 1) this.scene.hurry(3);
    this.chain = this.chain
      .then(task)
      .catch((err) => console.error(err))
      .finally(() => {
        this.pending--;
        if (this.pending === 0) {
          this.scene.hurry(1);
          this.afterSettled();
        }
      });
  }

  /** Termina rápido lo que se esté animando (antes de deshacer, reiniciar…). */
  private async settle(): Promise<void> {
    if (this.pending === 0) return;
    this.scene.hurry(6);
    await this.chain;
  }

  private pause(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms / this.scene.speed));
  }

  private async animate(before: GameState, outcome: TapOutcome): Promise<void> {
    if (outcome.type === 'blocked' || outcome.type === 'no-slot') {
      const v = before.lot.find((x) => x.id === outcome.vehicleId);
      if (!v) return;
      this.feedback.blocked();
      await this.scene.bump(v, outcome.type === 'blocked' ? outcome.blockerId : null, before);
      return;
    }
    if (outcome.type !== 'moved') return;
    const vehicle = before.lot.find((v) => v.id === outcome.vehicleId)!;
    this.feedback.move();
    await this.scene.driveToBay(vehicle, outcome.slot, before.slots.length);
    let state = park(before, vehicle.id).state;
    this.scene.updateBadges(state);
    await this.pause(120);
    for (let step = boardOne(state); step; step = boardOne(state)) {
      state = step.state;
      this.scene.boardOne(state, step.slot, step.departed);
      this.el.querySelector('.people-count')!.textContent = String(state.queue.length);
      this.feedback.board();
      if (step.departed) {
        setTimeout(() => this.feedback.depart(), 380 / this.scene.speed);
        await this.pause(160);
      }
      await this.pause(150);
    }
    await this.pause(250);
  }

  private afterSettled(): void {
    this.updateHud(this.session.state);
    const { status } = this.session.state;
    if (status === 'won') setTimeout(() => this.showWin(), 350);
    if (status === 'lost') setTimeout(() => this.showLost(), 350);
  }

  private async undo(): Promise<void> {
    await this.settle();
    if (!this.session.undo()) return;
    this.scene.sync(this.session.state);
    this.updateHud(this.session.state);
  }

  private async restart(): Promise<void> {
    await this.settle();
    this.session.restart();
    this.scene.sync(this.session.state);
    this.startedAt = 0;
    this.updateHud(this.session.state);
  }

  private async addSlot(): Promise<void> {
    await this.settle();
    this.session.addSlot();
    this.scene.sync(this.session.state);
    this.updateHud(this.session.state);
  }

  private async showHint(): Promise<void> {
    await this.settle();
    const id = hint(this.session.state, this.gen.plan);
    if (id) this.scene.highlight(id);
  }

  private nextLevel(): void {
    this.closeOverlay();
    this.levelNumber++;
    save(LEVEL_KEY, this.levelNumber);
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
    const d = this.gen.difficulty;
    const place = `${ENVIRONMENTS[this.gen.scenery].name} · ${this.gen.night ? 'noche' : 'día'}`;
    this.openOverlay(`
      <p class="eyebrow">${place}</p>
      <h2>Nivel ${this.levelNumber}</h2>
      ${stars(d.stars, d.fire, 28)}
      <p class="tier">${d.name}</p>
      <button class="primary" data-action="play">Jugar</button>`);
  }

  private showWin(): void {
    this.feedback.win();
    const secs = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    const moves = this.session.moves;
    const records = load<Record<string, LevelRecord>>(RECORDS_KEY, {});
    const old = records[this.levelNumber];
    const best: LevelRecord = { time: Math.min(secs, old?.time ?? Infinity), moves: Math.min(moves, old?.moves ?? Infinity) };
    records[this.levelNumber] = best;
    save(RECORDS_KEY, records);
    const isRecord = old && (secs < old.time || moves < old.moves);
    const note = !old ? '' : isRecord ? '<p class="record">¡Nuevo récord!</p>' : `<p class="muted">Tu récord: ${clock(old.time)} · ${old.moves} jugadas</p>`;
    this.openOverlay(`
      <p class="eyebrow">¡Genial!</p>
      <h2>Nivel ${this.levelNumber} completado</h2>
      <div class="facts two">
        <div><b>${clock(secs)}</b><span>tiempo</span></div>
        <div><b>${moves}</b><span>jugadas</span></div>
      </div>
      ${note}
      <button class="primary" data-action="next">Siguiente nivel</button>`);
  }

  private showLost(): void {
    this.feedback.lose();
    const canAdd = this.session.state.slots.length < MAX_SLOTS;
    this.openOverlay(`
      <p class="eyebrow">Sin salida</p>
      <h2>Se llenaron los huecos</h2>
      <p class="muted">Nadie de la fila puede subir.</p>
      ${canAdd ? '<button class="primary" data-action="add-slot">Desbloquear un hueco más</button>' : ''}
      <div class="row">
        <button class="secondary" data-action="retry-undo">Deshacer</button>
        <button class="secondary" data-action="retry">Reintentar</button>
      </div>`);
  }

  private showRestart(): void {
    if (!this.session.canUndo) return;
    this.openOverlay(`
      <h2>¿Reiniciar el nivel?</h2>
      <p class="muted">Se pierden las jugadas que llevas.</p>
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
      <button class="secondary" data-action="back">Volver al menú</button>
      <button class="primary" data-action="close">Seguir jugando</button>`);
  }

  private toggle(key: 'sound' | 'haptics', button: HTMLElement): void {
    const settings = { ...this.feedback.settings, [key]: !this.feedback.settings[key] };
    this.feedback.settings = settings;
    saveSettings(settings);
    button.setAttribute('aria-pressed', String(settings[key]));
    if (key === 'sound' && settings.sound) {
      this.feedback.unlock();
      this.feedback.move();
    }
    if (key === 'haptics' && settings.haptics) this.feedback.haptic(15);
  }
}

function clock(secs: number): string {
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}
