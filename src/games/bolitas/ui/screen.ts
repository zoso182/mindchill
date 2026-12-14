import type { GameContext } from '../../../core/game';
import { clock } from '../../../ui/format';
import { loadSettings, saveSettings } from '../../../ui/sound';
import { wait } from '../../../ui/svg';
import { POWER_UNLOCK, POWERS, type PowerId } from '../config';
import { generateLevel } from '../logic/generator';
import { cloneTubes, isComplete, isOpen, pour } from '../logic/rules';
import { Session } from '../logic/session';
import type { Level, Tube } from '../logic/types';
import { addPower, frontier, markSeen, powers, rewardAll, saveResult, seen, unlock, unlockedPowers, type Inventory } from '../progress';
import { ballName } from './art';
import { Feedback } from './feedback';
import { ICON, stars } from './icons';
import { Scene, type SceneView } from './scene';

const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** Explicación de cada novedad, la primera vez que aparece. */
const NEWS: Record<string, { icon: string; title: string; text: string }> = {
  inicio: {
    icon: '●',
    title: 'cómo se juega',
    text: 'Toca la bolita de arriba y luego otro tubo. Cae si ese tubo está vacío o tiene el mismo color arriba, y le queda sitio.',
  },
  candado: {
    icon: '⌖',
    title: 'tubo con candado',
    text: 'Está cerrado. Se abre cuando llenes un tubo con el color del candado.',
  },
  tapada: {
    icon: '?',
    title: 'tubo tapado',
    text: 'Solo se ve la bolita de arriba. Las demás aparecen cuando llegan arriba.',
  },
};

/** Pantalla de juego de Bolitas: une las reglas, la escena y los botones. */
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
  private lift: number | null = null;
  private choosingReveal = false;
  private hintTube: number | null = null;
  private shake: number | null = null;
  private key: number | null = null;
  private hop: number | null = null;
  private flight: SceneView['flight'] = null;
  private busy = false;
  private alive = true;
  private frame = 0;
  private toastTimer = 0;
  private winTimer = 0;
  private keyTimer = 0;
  private tourSteps: PowerId[] = [];
  private news: string[] = [];
  private observer: ResizeObserver;

  constructor(
    private root: HTMLElement,
    private ctx: GameContext,
    level?: number,
  ) {
    this.levelNumber = level ?? frontier();
    root.innerHTML = `
      <section class="play bolitas-play">
        <header class="play-top">
          <button class="round-btn" data-action="back" aria-label="Volver">${ICON.back}</button>
          <div class="level-info">
            <span class="level-name"></span>
            <span class="level-sub"><span class="level-stars"></span><span class="people">${ICON.ball}<span class="people-count"></span></span></span>
          </div>
          <div class="tools">
            <button class="tool-btn" data-action="undo" aria-label="Deshacer">${ICON.undo}</button>
            <button class="tool-btn" data-action="hint" aria-label="Pista">${ICON.hint}</button>
            <button class="tool-btn" data-action="restart" aria-label="Reiniciar">${ICON.restart}</button>
          </div>
          <button class="round-btn" data-action="settings" aria-label="Ajustes">${ICON.settings}</button>
        </header>
        <div class="stage">
          <div class="stage-note reveal-note" hidden>${ICON.descubrir}<span>Toca un tubo tapado</span></div>
          <div class="stage-note toast" hidden></div>
        </div>
        <div class="powers" role="toolbar" aria-label="Poderes">
          ${POWER_IDS.map((id) => `<button class="power-btn power-${id}" data-action="power" data-power="${id}" aria-label="${POWERS[id].name}">${ICON[id]}<b class="power-count"></b></button>`).join('')}
        </div>
        <div class="overlay" hidden></div>
      </section>`;
    this.el = root.querySelector('.play')!;
    this.overlay = root.querySelector('.overlay')!;
    const stage = root.querySelector('.stage')!;
    stage.appendChild(this.scene.root);
    this.observer = new ResizeObserver(() => this.render());
    this.observer.observe(stage);
    root.addEventListener('click', this.onClick);
    this.scene.root.addEventListener('pointerup', this.onPointerUp);
    this.scene.root.addEventListener('contextmenu', this.prevent);
    this.startLevel();
  }

  destroy(): void {
    this.alive = false;
    this.root.removeEventListener('click', this.onClick);
    this.scene.root.removeEventListener('pointerup', this.onPointerUp);
    this.scene.root.removeEventListener('contextmenu', this.prevent);
    this.observer.disconnect();
    clearTimeout(this.toastTimer);
    clearTimeout(this.winTimer);
    clearTimeout(this.keyTimer);
    this.feedback.destroy();
  }

  private prevent = (e: Event) => e.preventDefault();

  private startLevel(): void {
    clearTimeout(this.winTimer);
    this.level = generateLevel(this.levelNumber);
    this.session = new Session(this.level);
    this.startedAt = 0;
    this.lift = null;
    this.hintTube = null;
    this.hop = null;
    this.flight = null;
    this.busy = false;
    this.setRevealMode(false);
    this.available = unlockedPowers(this.levelNumber);
    this.render();
    this.showStart();
  }

  private stageSize(): { width: number; height: number } {
    const stage = this.el.querySelector('.stage')!.getBoundingClientRect();
    return { width: Math.min(stage.width, 520), height: stage.height };
  }

  private render(tubes: readonly Tube[] = this.session.tubes): void {
    const { width, height } = this.stageSize();
    if (width < 20 || height < 20) return;
    const lift = this.lift;
    this.scene.show({
      tubes,
      capacity: this.level.capacity,
      lift,
      targets: lift !== null && tubes === this.session.tubes ? this.session.destinations(lift) : [],
      hint: this.hintTube,
      hop: this.hop,
      shake: this.shake,
      key: this.key,
      flight: this.flight,
    }, width, height);
    this.updateHud();
  }

  private updateHud(): void {
    const d = this.level.difficulty;
    const done = this.session.tubes.filter((t) => isComplete(t, this.level.capacity)).length;
    this.el.querySelector('.level-name')!.textContent = `Nivel ${this.levelNumber}`;
    this.el.querySelector('.level-stars')!.innerHTML = stars(d.stars, d.fire, 11);
    this.el.querySelector('.people-count')!.textContent = `${done}/${this.level.colors}`;
    this.el.querySelector<HTMLButtonElement>('[data-action="undo"]')!.disabled = !this.session.canUndo || this.busy;
    this.el.querySelector<HTMLButtonElement>('[data-action="restart"]')!.disabled = !this.session.canUndo;
    this.updatePowers();
  }

  private updatePowers(): void {
    for (const id of POWER_IDS) {
      const btn = this.el.querySelector<HTMLButtonElement>(`[data-power="${id}"]`)!;
      btn.hidden = !this.available.includes(id);
      btn.querySelector('.power-count')!.textContent = String(this.inventory[id]);
      btn.disabled = this.inventory[id] <= 0 || !this.powerUseful(id);
      btn.classList.toggle('active', id === 'descubrir' && this.choosingReveal);
    }
  }

  private powerUseful(id: PowerId): boolean {
    if (this.session.won || this.busy) return false;
    if (id === 'tubo') return this.session.extraRoom;
    if (id === 'bolitas') return this.session.hasMove();
    return this.session.hasCovered;
  }

  private toast(text: string): void {
    const el = this.el.querySelector<HTMLElement>('.toast')!;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (el.hidden = true), 1600);
  }

  private onPointerUp = (e: PointerEvent) => {
    this.feedback.unlock();
    if (this.busy || !this.overlay.hidden || this.session.won) return;
    const index = this.scene.tubeAt(e.target);
    if (this.choosingReveal) {
      this.revealTube(index);
      return;
    }
    if (index < 0) {
      this.dropLift();
      return;
    }
    if (this.lift !== null && this.session.destinations(this.lift).includes(index)) {
      this.playPour(this.lift, index, true);
      return;
    }
    if (this.lift === index) {
      this.dropLift();
      return;
    }
    const tube = this.session.tubes[index];
    if (tube && !this.session.isOpen(index)) {
      this.feedback.locked();
      this.feedback.haptic(14);
      this.shake = index;
      this.key = tube.lock;
      this.lift = null;
      this.render();
      this.toast(tube.lock !== null ? `Se abre con el ${ballName(tube.lock).toLowerCase()}` : 'Está cerrado');
      clearTimeout(this.keyTimer);
      this.keyTimer = window.setTimeout(() => {
        this.shake = null;
        this.key = null;
        this.render();
      }, 900);
      return;
    }
    if (this.session.canLift(index)) {
      this.lift = index;
      this.hintTube = null;
      this.feedback.lift();
      this.feedback.haptic(6);
      this.render();
      return;
    }
    if (tube && tube.balls.length) this.toast('No hay sitio para esa bolita');
  };

  private dropLift(): void {
    if (this.lift === null) return;
    this.lift = null;
    this.render();
  }

  /** Vierte una bolita y, si el tubo se llena, lo celebra. */
  private playPour(from: number, to: number, lifted: boolean): void {
    const cap = this.level.capacity;
    const before = cloneTubes(this.session.tubes);
    const beforeDone = completed(before, cap);
    const beforeOpen = this.session.tubes.map((_, i) => isOpen(before, i, cap));
    if (!this.session.pour(from, to)) return;
    if (!this.startedAt) this.startedAt = Date.now();
    const frame = ++this.frame;
    this.lift = null;
    this.hintTube = null;
    this.feedback.pour();
    this.feedback.haptic(10);
    this.flight = { from, to, lifted };
    this.hop = null;
    this.render();
    this.flight = null;
    this.celebrate(beforeDone, beforeOpen, frame);
  }

  private celebrate(beforeDone: Set<number>, beforeOpen: boolean[], frame: number): void {
    const cap = this.level.capacity;
    const tubes = this.session.tubes;
    const fresh = [...completed(tubes, cap)].filter((i) => !beforeDone.has(i));
    const opened = tubes.some((t, i) => t.lock !== null && !beforeOpen[i] && isOpen(tubes, i, cap));
    const reduce = prefersReduced();
    window.setTimeout(() => {
      if (!this.alive || frame !== this.frame) return;
      if (fresh.length) {
        this.hop = fresh[fresh.length - 1];
        fresh.forEach((_, i) => this.feedback.complete(beforeDone.size + i));
        this.feedback.haptic(16);
        this.render();
        this.hop = null;
      }
      if (opened) {
        this.feedback.opened();
        this.toast('Se abrió un tubo');
      }
      this.updateHud();
      if (this.session.won) {
        clearTimeout(this.winTimer);
        this.winTimer = window.setTimeout(() => this.showWin(), reduce ? 200 : 700);
      }
    }, reduce ? 0 : 230);
  }

  private onClick = (e: Event) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target || this.busy) return;
    this.feedback.unlock();
    const actions: Record<string, () => void> = {
      back: () => this.ctx.navigate('bolitas/niveles'),
      home: () => this.ctx.exit(),
      levels: () => this.ctx.navigate('bolitas/niveles'),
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

  private spend(id: PowerId): void {
    this.inventory = addPower(id, -1);
    this.feedback.power();
    if (!this.startedAt) this.startedAt = Date.now();
    this.updatePowers();
  }

  private usePower(id: PowerId): void {
    if (this.inventory[id] <= 0 || !this.powerUseful(id)) return;
    if (id === 'descubrir') {
      this.setRevealMode(!this.choosingReveal);
      return;
    }
    this.setRevealMode(false);
    this.hintTube = null;
    if (id === 'tubo') {
      if (!this.session.addTube()) return;
      this.spend(id);
      this.lift = null;
      this.feedback.haptic(12);
      this.render();
      return;
    }
    void this.playBolitas();
  }

  private async playBolitas(): Promise<void> {
    const cap = this.level.capacity;
    const before = cloneTubes(this.session.tubes);
    const moves = this.session.bolitas();
    if (!moves.length) return;
    this.spend('bolitas');
    this.busy = true;
    this.lift = null;
    this.updateHud();
    let tubes = before;
    let done = completed(tubes, cap);
    let open = tubes.map((_, i) => isOpen(tubes, i, cap));
    const reduce = prefersReduced();
    try {
      for (const move of moves) {
        const next = cloneTubes(tubes);
        if (!pour(next, move.from, move.to, cap)) break;
        this.flight = { from: move.from, to: move.to, lifted: false };
        this.hop = null;
        this.render(next);
        this.feedback.pour();
        await wait(reduce ? 0 : 240);
        const fresh = [...completed(next, cap)].filter((i) => !done.has(i));
        const opened = next.some((t, i) => t.lock !== null && !open[i] && isOpen(next, i, cap));
        if (fresh.length) {
          this.flight = null;
          this.hop = fresh[fresh.length - 1];
          fresh.forEach((_, i) => this.feedback.complete(done.size + i));
          this.render(next);
          await wait(reduce ? 0 : 460);
          this.hop = null;
        }
        if (opened) {
          this.feedback.opened();
          this.toast('Se abrió un tubo');
        }
        tubes = next;
        done = completed(tubes, cap);
        open = tubes.map((_, i) => isOpen(tubes, i, cap));
      }
    } finally {
      this.flight = null;
      this.hop = null;
      this.busy = false;
      if (!this.alive) return;
      this.render();
      if (this.session.won) this.winTimer = window.setTimeout(() => this.showWin(), reduce ? 200 : 500);
    }
  }

  private setRevealMode(on: boolean): void {
    this.choosingReveal = on;
    this.el.querySelector<HTMLElement>('.reveal-note')!.hidden = !on;
    this.updatePowers();
  }

  private revealTube(index: number): void {
    this.setRevealMode(false);
    const tube = this.session.tubes[index];
    if (!tube?.covered || !this.session.reveal(index)) {
      if (index >= 0) this.toast('Ese tubo ya se ve');
      return;
    }
    this.spend('descubrir');
    this.feedback.haptic(10);
    this.render();
  }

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

  private undo(): void {
    const undone = this.session.undo();
    if (!undone) return;
    if (undone.power) this.inventory = addPower(undone.power, 1);
    this.lift = null;
    this.hintTube = null;
    this.feedback.undo();
    this.feedback.haptic(8);
    this.render();
  }

  private restart(): void {
    for (const id of this.session.restart()) this.inventory = addPower(id, 1);
    this.startedAt = 0;
    this.lift = null;
    this.hintTube = null;
    this.setRevealMode(false);
    this.render();
    this.feedback.undo();
  }

  private showHint(): void {
    const hint = this.session.hint();
    if (!hint) return;
    this.lift = null;
    this.hintTube = hint.from;
    const color = this.session.tubes[hint.from]?.balls.at(-1);
    this.toast(color === undefined ? 'Mueve esa bolita' : `Mueve la bolita ${ballName(color).toLowerCase()}`);
    this.render();
  }

  private nextLevel(): void {
    this.closeOverlay();
    unlock(this.levelNumber + 1);
    this.levelNumber++;
    history.replaceState(null, '', `#/bolitas/${this.levelNumber}`);
    this.startLevel();
  }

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
    const features: [string, boolean][] = [
      ['inicio', true],
      ['candado', this.level.tubes.some((t) => t.lock !== null)],
      ['tapada', this.level.tubes.some((t) => t.covered)],
    ];
    this.news = features.filter(([key, present]) => present && !seen(`novedad:${key}`)).map(([key]) => key);
    this.openOverlay(`
      <p class="eyebrow">El estante</p>
      <h2>Nivel ${this.levelNumber}</h2>
      ${stars(d.stars, d.fire, 28)}
      <p class="tier">${d.name}</p>
      ${this.news.map((key) => NEWS[key]).map((n) => `<div class="news"><span class="news-ico">${n.icon}</span><span><b>Nuevo: ${n.title}</b>${n.text}</span></div>`).join('')}
      <button class="primary" data-action="play">Jugar</button>`);
  }

  private showWin(): void {
    this.feedback.win();
    const secs = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    const moves = this.session.moves;
    const old = saveResult(this.levelNumber, secs, moves);
    unlock(this.levelNumber + 1);
    const ids = unlockedPowers(this.levelNumber);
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
    this.feedback.complete();
  }

  private showRestart(): void {
    if (!this.session.canUndo) return;
    this.openOverlay(`
      <h2>¿Empezar de nuevo?</h2>
      <p class="muted">Las bolitas vuelven a como estaban. Los poderes usados se devuelven.</p>
      <div class="row">
        <button class="secondary" data-action="close">No, seguir</button>
        <button class="primary" data-action="restart-yes">Empezar de nuevo</button>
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
      this.feedback.pour();
    }
    if (key === 'haptics' && settings.haptics) this.feedback.haptic(15);
  }
}

function completed(tubes: readonly Tube[], capacity: number): Set<number> {
  const done = new Set<number>();
  tubes.forEach((tube, index) => {
    if (isComplete(tube, capacity)) done.add(index);
  });
  return done;
}

function prefersReduced(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
