import type { GameContext } from '../../../core/game';
import { load, save } from '../../../core/storage';
import { COLORS } from '../config';
import { boardOne, park } from '../logic/engine';
import { generateLevel, type GeneratedLevel } from '../logic/generator';
import { hint } from '../logic/hint';
import { Session } from '../logic/session';
import type { GameState, Vehicle } from '../logic/types';
import { Feedback, loadSettings, saveSettings } from './feedback';
import { ICON, stars } from './icons';
import { Scene } from './scene';

const LEVEL_KEY = 'coches:level';

/** Pantalla de juego de Coches: une las reglas, la escena y los botones. */
export class PlayScreen {
  private el: HTMLElement;
  private scene = new Scene();
  private feedback = new Feedback(loadSettings());
  private gen!: GeneratedLevel;
  private session!: Session;
  private levelNumber = load<number>(LEVEL_KEY, 1);
  private running: Promise<void> | null = null;
  private skip = false;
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
    this.scene.root.addEventListener('pointerdown', this.onPointer);
    this.startLevel();
  }

  destroy(): void {
    this.root.removeEventListener('click', this.onClick);
    this.scene.root.removeEventListener('pointerdown', this.onPointer);
    this.feedback.destroy();
  }

  private startLevel(): void {
    this.gen = generateLevel(this.levelNumber);
    this.session = new Session(this.gen.level);
    this.el.classList.toggle('night', this.gen.night);
    this.scene.load(this.gen, this.session.state);
    this.updateHud();
    this.showStart();
  }

  private updateHud(): void {
    const d = this.gen.difficulty;
    this.el.querySelector('.level-name')!.textContent = `Nivel ${this.levelNumber}`;
    this.el.querySelector('.level-stars')!.innerHTML = stars(d.stars, d.fire, 11);
    this.el.querySelector('.people-count')!.textContent = String(this.session.state.queue.length);
    this.el.querySelector<HTMLButtonElement>('[data-action="undo"]')!.disabled = !this.session.canUndo;
  }

  // ——— Entrada ———

  private onPointer = (e: PointerEvent) => {
    if (!this.overlay.hidden) return;
    this.feedback.unlock();
    const id = this.scene.vehicleAt(e.clientX, e.clientY, this.session.state);
    if (id) void this.play(id);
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
      restart: () => void this.restart(),
      play: () => this.closeOverlay(true),
      next: () => this.nextLevel(),
      'retry-undo': () => {
        this.closeOverlay();
        void this.undo();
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

  // ——— Jugadas y animación ———

  /** Termina al instante la animación en curso (si se toca otra cosa mientras tanto). */
  private async settle(): Promise<void> {
    if (!this.running) return;
    this.skip = true;
    await this.running;
    this.skip = false;
  }

  private pause(ms: number): Promise<void> {
    return this.skip ? Promise.resolve() : new Promise((r) => setTimeout(r, ms));
  }

  private async play(vehicleId: string): Promise<void> {
    await this.settle();
    const before = this.session.state;
    const outcome = this.session.tap(vehicleId);
    if (outcome.type === 'blocked') {
      this.scene.nudge(vehicleId, outcome.blockerId);
      this.feedback.blocked();
      return;
    }
    if (outcome.type === 'no-slot') {
      this.scene.nudge(vehicleId, vehicleId);
      this.feedback.blocked();
      return;
    }
    if (outcome.type !== 'moved') return;
    if (!this.startedAt) this.startedAt = Date.now();
    this.running = this.animateMove(before, before.lot.find((v) => v.id === vehicleId)!);
    await this.running;
    this.running = null;
    this.afterMove();
  }

  private async animateMove(before: GameState, vehicle: Vehicle): Promise<void> {
    this.feedback.move();
    if (!this.skip) await this.scene.driveOut(vehicle);
    let state = park(before, vehicle.id).state;
    this.scene.render(state, this.skip);
    await this.pause(280);
    for (let step = boardOne(state); step; step = boardOne(state)) {
      state = step.state;
      this.scene.render(state, this.skip);
      this.el.querySelector('.people-count')!.textContent = String(state.queue.length);
      this.feedback.board();
      if (step.departed) {
        this.feedback.depart();
        await this.pause(160);
      }
      await this.pause(55);
    }
    this.scene.render(this.session.state, this.skip);
  }

  private afterMove(): void {
    this.updateHud();
    const { status } = this.session.state;
    if (status === 'won') setTimeout(() => this.showWin(), 450);
    if (status === 'lost') setTimeout(() => this.showLost(), 450);
  }

  private async undo(): Promise<void> {
    await this.settle();
    if (!this.session.undo()) return;
    this.scene.render(this.session.state);
    this.updateHud();
  }

  private async restart(): Promise<void> {
    await this.settle();
    this.session.restart();
    this.scene.load(this.gen, this.session.state);
    this.startedAt = Date.now();
    this.updateHud();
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

  private closeOverlay(startClock = false): void {
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    if (startClock) this.startedAt = 0;
  }

  private showStart(): void {
    const d = this.gen.difficulty;
    const { level } = this.gen;
    const colors = COLORS.filter((c) => level.vehicles.some((v) => v.color === c.id));
    this.openOverlay(`
      <p class="eyebrow">MindChill · Coches</p>
      <h2>Nivel ${this.levelNumber}</h2>
      ${stars(d.stars, d.fire, 26)}
      <p class="tier">${d.name}</p>
      <div class="chips">${colors.map((c) => `<i style="background:${c.hex}"></i>`).join('')}</div>
      <div class="facts">
        <div><b>${colors.length}</b><span>colores</span></div>
        <div><b>${level.vehicles.length}</b><span>vehículos</span></div>
        <div><b>${level.slots}</b><span>huecos</span></div>
      </div>
      <button class="primary" data-action="play">Jugar</button>`);
  }

  private showWin(): void {
    this.feedback.win();
    const secs = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    this.openOverlay(`
      <p class="eyebrow">¡Genial!</p>
      <h2>Nivel ${this.levelNumber} completado</h2>
      <div class="facts two">
        <div><b>${time}</b><span>tiempo</span></div>
        <div><b>${this.session.moves}</b><span>jugadas</span></div>
      </div>
      <button class="primary" data-action="next">Siguiente nivel</button>`);
  }

  private showLost(): void {
    this.feedback.lose();
    this.openOverlay(`
      <p class="eyebrow">Sin salida</p>
      <h2>Los huecos se llenaron</h2>
      <p class="muted">Nadie de la fila puede subir. Deshaz una jugada o vuelve a empezar.</p>
      <div class="row">
        <button class="secondary" data-action="retry-undo">Deshacer</button>
        <button class="primary" data-action="retry">Reintentar</button>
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
  }
}
