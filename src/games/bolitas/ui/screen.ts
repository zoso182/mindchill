import type { GameContext } from '../../../core/game';
import { clock } from '../../../ui/format';
import { loadSettings, saveSettings } from '../../../ui/sound';
import { wait } from '../../../ui/svg';
import { GUIA_SECONDS, POWER_UNLOCK, POWERS, type PowerId } from '../config';
import { generateLevel } from '../logic/generator';
import { cloneTubes, isComplete, isOpen, pour } from '../logic/rules';
import { Session } from '../logic/session';
import type { Level, Tube } from '../logic/types';
import { addPower, frontier, markSeen, powers, rewardAll, saveResult, seen, unlock, unlockedPowers, type Inventory } from '../progress';
import { ballName } from './art';
import { Feedback } from './feedback';
import { ICON, stars } from './icons';
import { Scene } from './scene';

const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** Explicación de cada novedad, la primera vez que aparece. */
const NEWS: Record<string, { icon: string; title: string; text: string }> = {
  inicio: {
    icon: '●',
    title: 'cómo se juega',
    text: 'Toca la bolita de arriba y luego el tubo donde cae. Para elegir otra, toca el mismo tubo y vuelve a entrar.',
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
  private hideLift = false;
  private hideTop: number | null = null;
  private animating = false;
  private guiaUntil = 0;
  private guiaTimer = 0;
  private guiaPauseAt = 0;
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
          <div class="stage-note guia-note" hidden>${ICON.guia}<span>Guía</span></div>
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
    this.observer = new ResizeObserver(() => {
      if (!this.animating) this.render();
    });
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
    this.stopGuia();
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
    this.hideLift = false;
    this.hideTop = null;
    this.busy = false;
    this.stopGuia();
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
      hideLift: this.hideLift,
      hideTop: this.hideTop,
      targets: this.guiaOn() && lift !== null && tubes === this.session.tubes ? this.session.destinations(lift) : [],
      hint: this.hintTube,
      hop: this.hop,
      shake: this.shake,
      key: this.key,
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
    if (id === 'guia') return !this.guiaOn();
    return this.session.hasCovered;
  }

  private guiaOn(): boolean {
    return this.guiaUntil > performance.now();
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
    if (this.lift !== null) {
      if (index < 0) return;
      if (index === this.lift) {
        void this.putBack();
        return;
      }
      if (this.session.destinations(this.lift).includes(index)) {
        void this.playPour(this.lift, index);
        return;
      }
      void this.refuse(index);
      return;
    }
    if (index < 0) return;
    const tube = this.session.tubes[index];
    if (tube && !this.session.isOpen(index)) {
      this.flashLock(index, tube.lock);
      return;
    }
    if (this.session.canLift(index)) {
      void this.liftBall(index);
      return;
    }
    if (tube && tube.balls.length) this.toast('No hay sitio para esa bolita');
  };

  /** La bolita sale del tubo y se queda flotando encima. */
  private async liftBall(index: number): Promise<void> {
    if (this.busy) return;
    const color = this.topColor(index);
    if (color === null) return;
    this.busy = true;
    this.animating = true;
    this.hintTube = null;
    this.lift = index;
    this.hideLift = true;
    this.render();
    this.feedback.lift();
    this.feedback.haptic(6);
    const slot = this.session.tubes[index].balls.length - 1;
    await this.scene.glide({ color, from: this.scene.slotPose(index, slot), to: this.scene.hoverPose(index) });
    this.hideLift = false;
    this.animating = false;
    this.busy = false;
    if (!this.alive) return;
    this.render();
  }

  /** La bolita baja otra vez al mismo tubo. */
  private async putBack(): Promise<void> {
    if (this.lift === null) return;
    const owns = !this.busy;
    const index = this.lift;
    const color = this.topColor(index);
    if (color === null) return;
    if (owns) {
      this.busy = true;
      this.animating = true;
    }
    this.hideLift = true;
    this.render();
    await this.scene.glide({
      color,
      from: this.scene.hoverPose(index),
      to: this.scene.slotPose(index, this.session.tubes[index].balls.length - 1),
      drop: true,
    });
    this.lift = null;
    this.hideLift = false;
    if (!owns) return;
    this.animating = false;
    this.busy = false;
    if (!this.alive) return;
    this.render();
  }

  /** El tubo no vale: la bolita se acerca, niega y vuelve a flotar. */
  private async refuse(index: number): Promise<void> {
    if (this.lift === null || this.busy) return;
    const from = this.lift;
    const color = this.topColor(from);
    if (color === null) return;
    this.busy = true;
    this.animating = true;
    this.hideLift = true;
    const tube = this.session.tubes[index];
    if (tube && !this.session.isOpen(index)) this.markLock(index, tube.lock);
    this.render();
    this.feedback.locked();
    this.feedback.haptic(12);
    const back = this.scene.hoverPose(from);
    await this.scene.glide({ color, from: back, to: this.scene.hoverPose(index), shake: true });
    await this.scene.glide({ color, from: this.scene.hoverPose(index), to: back });
    this.hideLift = false;
    this.animating = false;
    this.busy = false;
    if (!this.alive) return;
    this.render();
  }

  private flashLock(index: number, key: number | null): void {
    this.feedback.locked();
    this.feedback.haptic(14);
    this.markLock(index, key);
    if (!this.animating) this.render();
  }

  private markLock(index: number, key: number | null): void {
    this.shake = index;
    this.key = key;
    this.toast(key !== null ? `Se abre con el ${ballName(key).toLowerCase()}` : 'Está cerrado');
    clearTimeout(this.keyTimer);
    this.keyTimer = window.setTimeout(() => {
      this.shake = null;
      this.key = null;
      if (this.alive && !this.animating) this.render();
    }, 900);
  }

  private topColor(index: number): number | null {
    const balls = this.session.tubes[index]?.balls;
    return balls?.length ? balls[balls.length - 1] : null;
  }

  /** Vierte una bolita y, si el tubo se llena, lo celebra. */
  private async playPour(from: number, to: number): Promise<void> {
    if (this.busy) return;
    const color = this.topColor(from);
    if (color === null) return;
    const cap = this.level.capacity;
    const before = cloneTubes(this.session.tubes);
    const beforeDone = completed(before, cap);
    const beforeOpen = before.map((_, i) => isOpen(before, i, cap));
    this.busy = true;
    this.animating = true;
    this.hideLift = true;
    this.render();
    const land = before[to].balls.length;
    await this.scene.glide({
      color,
      from: this.scene.hoverPose(from),
      over: this.scene.hoverPose(to),
      to: this.scene.slotPose(to, land),
      drop: true,
    });
    if (!this.session.pour(from, to)) {
      this.hideLift = false;
      this.animating = false;
      this.busy = false;
      if (this.alive) this.render();
      return;
    }
    if (!this.startedAt) this.startedAt = Date.now();
    const frame = ++this.frame;
    this.lift = null;
    this.hideLift = false;
    this.hintTube = null;
    this.animating = false;
    this.feedback.pour();
    this.feedback.haptic(10);
    this.hop = null;
    this.busy = false;
    if (!this.alive) return;
    this.render();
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
    if (id === 'guia') {
      if (!this.session.guide()) return;
      this.spend(id);
      this.feedback.haptic(12);
      this.guiaUntil = performance.now() + GUIA_SECONDS * 1000;
      this.guiaPauseAt = 0;
      this.kickGuia();
      this.render();
      return;
    }
    if (id === 'tubo') {
      void this.playExtraTube();
      return;
    }
    void this.playBolitas();
  }

  private kickGuia(): void {
    clearTimeout(this.guiaTimer);
    const tick = () => {
      if (!this.alive) return;
      const paused = !this.overlay.hidden || !!this.el.querySelector('.coach');
      if (paused) {
        if (!this.guiaPauseAt) this.guiaPauseAt = performance.now();
        this.guiaTimer = window.setTimeout(tick, 200);
        return;
      }
      if (this.guiaPauseAt) {
        this.guiaUntil += performance.now() - this.guiaPauseAt;
        this.guiaPauseAt = 0;
      }
      const left = this.guiaUntil - performance.now();
      const note = this.el.querySelector<HTMLElement>('.guia-note')!;
      if (left <= 0) {
        note.hidden = true;
        this.guiaUntil = 0;
        this.updatePowers();
        if (!this.animating) this.render();
        return;
      }
      note.hidden = false;
      note.querySelector('span')!.textContent = `Guía · ${Math.ceil(left / 1000)}`;
      this.guiaTimer = window.setTimeout(tick, 200);
    };
    tick();
  }

  private stopGuia(): void {
    clearTimeout(this.guiaTimer);
    this.guiaUntil = 0;
    this.guiaPauseAt = 0;
    this.el.querySelector<HTMLElement>('.guia-note')?.setAttribute('hidden', '');
    const note = this.el.querySelector<HTMLElement>('.guia-note');
    if (note) note.hidden = true;
  }

  private async playExtraTube(): Promise<void> {
    if (this.busy || !this.session.extraRoom) return;
    this.busy = true;
    this.animating = true;
    try {
      if (this.lift !== null) await this.putBack();
      this.render();
      if (!this.session.addTube()) return;
      this.spend('tubo');
      this.feedback.haptic(12);
      this.scene.armSlide();
    } finally {
      this.animating = false;
      this.busy = false;
      if (this.alive) this.render();
    }
  }

  private async playBolitas(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.animating = true;
    if (this.lift !== null) await this.putBack();
    const cap = this.level.capacity;
    const before = cloneTubes(this.session.tubes);
    const moves = this.session.bolitas();
    if (!moves.length) {
      this.animating = false;
      this.busy = false;
      if (this.alive) this.render();
      return;
    }
    this.spend('bolitas');
    this.animating = true;
    let tubes = before;
    let done = completed(tubes, cap);
    let open = tubes.map((_, i) => isOpen(tubes, i, cap));
    const reduce = prefersReduced();
    try {
      for (const move of moves) {
        const color = tubes[move.from].balls[tubes[move.from].balls.length - 1];
        const next = cloneTubes(tubes);
        if (!pour(next, move.from, move.to, cap)) break;
        this.hideTop = move.from;
        this.render(tubes);
        await this.scene.glide({
          color,
          from: this.scene.slotPose(move.from, tubes[move.from].balls.length - 1),
          over: this.scene.hoverPose(move.to),
          to: this.scene.slotPose(move.to, next[move.to].balls.length - 1),
          drop: true,
        });
        this.hideTop = null;
        this.feedback.pour();
        const fresh = [...completed(next, cap)].filter((i) => !done.has(i));
        const opened = next.some((t, i) => t.lock !== null && !open[i] && isOpen(next, i, cap));
        this.hop = fresh.length ? fresh[fresh.length - 1] : null;
        this.render(next);
        if (fresh.length) {
          fresh.forEach((_, i) => this.feedback.complete(done.size + i));
          await wait(reduce ? 0 : 420);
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
      this.hideTop = null;
      this.hop = null;
      this.animating = false;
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

  private async undo(): Promise<void> {
    if (this.busy || !this.session.canUndo) return;
    this.busy = true;
    this.animating = true;
    try {
      if (this.lift !== null) await this.putBack();
      const before = cloneTubes(this.session.tubes);
      const undone = this.session.undo();
      if (!undone) return;
      if (undone.power) this.inventory = addPower(undone.power, 1);
      if (undone.power === 'guia') this.stopGuia();
      this.hintTube = null;
      this.feedback.undo();
      this.feedback.haptic(8);
      let visual = before;
      for (const move of [...undone.moves].reverse()) {
        const leaving = visual[move.to];
        const color = leaving?.balls[leaving.balls.length - 1];
        if (color === undefined) break;
        const next = cloneTubes(visual);
        const landing = next[move.from];
        const mark = next[move.to].hidden?.pop();
        const ball = next[move.to].balls.pop();
        if (!landing || ball === undefined) break;
        landing.balls.push(ball);
        if (mark !== undefined) {
          if (!landing.hidden) landing.hidden = landing.balls.slice(0, -1).map(() => false);
          landing.hidden.push(mark);
        }
        this.hideTop = move.to;
        this.render(visual);
        await this.scene.glide({
          color,
          from: this.scene.slotPose(move.to, leaving.balls.length - 1),
          over: this.scene.hoverPose(move.from),
          to: this.scene.slotPose(move.from, next[move.from].balls.length - 1),
          drop: true,
        });
        this.hideTop = null;
        visual = next;
      }
      if (!undone.moves.length) this.scene.armSlide();
    } finally {
      this.hideTop = null;
      this.animating = false;
      this.busy = false;
      if (this.alive) this.render();
    }
  }

  private restart(): void {
    const used = this.session.restart();
    for (const id of used) this.inventory = addPower(id, 1);
    if (used.includes('guia')) this.stopGuia();
    this.startedAt = 0;
    this.lift = null;
    this.hideLift = false;
    this.hintTube = null;
    this.setRevealMode(false);
    this.render();
    this.feedback.undo();
  }

  private showHint(): void {
    const hint = this.session.hint();
    if (!hint || this.busy) return;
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
