import type { GameContext } from '../../../core/game';
import { MAGNET, POWERS, SPECIALS, type PowerId } from '../config';
import { boardOne, park } from '../logic/engine';
import { generateLevel, type GeneratedLevel } from '../logic/generator';
import { hint } from '../logic/hint';
import { Session } from '../logic/session';
import type { GameState, TapOutcome } from '../logic/types';
import { addPower, frontier, powers, rewardAll, saveResult, unlock, type Inventory } from '../progress';
import { ENVIRONMENTS } from './environments';
import { Feedback, loadSettings, saveSettings } from './feedback';
import { ICON, stars } from './icons';
import { Scene } from './scene';

/** Huecos que caben en la calle (contando los extra). */
const MAX_SLOTS = 8;
/** Velocidad al mantener el dedo en una zona sin coches. */
const FAST = 2.5;
const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** Pantalla de juego de Coches: une las reglas, la escena y los botones. */
export class PlayScreen {
  private el: HTMLElement;
  private scene = new Scene();
  private feedback = new Feedback(loadSettings());
  private gen!: GeneratedLevel;
  private session!: Session;
  private levelNumber: number;
  private inventory: Inventory = powers();
  /** Las animaciones van en fila, una tras otra. */
  private chain: Promise<void> = Promise.resolve();
  private pending = 0;
  private startedAt = 0;
  private overlay: HTMLElement;
  /** Esperando que el jugador elija el coche para la grúa. */
  private choosingCrane = false;
  /** Imán: segundos que le quedan (0 = apagado). */
  private magnetLeft = 0;
  private magnetTimer = 0;
  private toastTimer = 0;
  /** Dedo apoyado fuera de los coches: acelera mientras siga ahí. */
  private holding = false;
  private holdTimer = 0;

  constructor(
    private root: HTMLElement,
    private ctx: GameContext,
    level?: number,
  ) {
    this.levelNumber = level ?? frontier();
    root.innerHTML = `
      <section class="play night">
        <header class="play-top">
          <button class="round-btn" data-action="back" aria-label="Volver">${ICON.back}</button>
          <div class="level-info">
            <span class="level-name"></span>
            <span class="level-sub"><span class="level-stars"></span><span class="people">${ICON.person}<span class="people-count"></span></span></span>
          </div>
          <div class="tools">
            <button class="tool-btn" data-action="undo" aria-label="Deshacer">${ICON.undo}</button>
            <button class="tool-btn" data-action="hint" aria-label="Pista">${ICON.hint}</button>
            <button class="tool-btn" data-action="restart" aria-label="Reiniciar">${ICON.restart}</button>
          </div>
          <button class="round-btn" data-action="settings" aria-label="Ajustes">${ICON.settings}</button>
        </header>
        <div class="stage">
          <div class="stage-note crane-note" hidden>${ICON.grua}<span>Toca un coche para la grúa</span></div>
          <div class="stage-note magnet-note" hidden>${ICON.iman}<span class="magnet-left"></span></div>
          <div class="stage-note fast-note" hidden>${ICON.fast}<span>×${FAST}</span></div>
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
    const svg = this.scene.root;
    svg.addEventListener('pointerdown', this.onPointerDown);
    svg.addEventListener('pointerup', this.onPointerUp);
    svg.addEventListener('pointercancel', this.endHold);
    svg.addEventListener('pointerleave', this.endHold);
    svg.addEventListener('contextmenu', this.prevent);
    this.startLevel();
  }

  destroy(): void {
    this.root.removeEventListener('click', this.onClick);
    const svg = this.scene.root;
    svg.removeEventListener('pointerdown', this.onPointerDown);
    svg.removeEventListener('pointerup', this.onPointerUp);
    svg.removeEventListener('pointercancel', this.endHold);
    svg.removeEventListener('pointerleave', this.endHold);
    svg.removeEventListener('contextmenu', this.prevent);
    clearTimeout(this.holdTimer);
    clearTimeout(this.toastTimer);
    clearInterval(this.magnetTimer);
    this.feedback.destroy();
  }

  private prevent = (e: Event) => e.preventDefault();

  private startLevel(): void {
    this.gen = generateLevel(this.levelNumber);
    this.session = new Session(this.gen.level);
    this.startedAt = 0;
    this.setCraneMode(false);
    this.stopMagnet();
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
    this.updatePowers();
  }

  private updatePowers(): void {
    for (const id of POWER_IDS) {
      const btn = this.el.querySelector<HTMLButtonElement>(`[data-power="${id}"]`)!;
      btn.querySelector('.power-count')!.textContent = String(this.inventory[id]);
      btn.disabled = this.inventory[id] <= 0 || !this.powerUseful(id);
    }
  }

  /** ¿Tiene sentido usar este poder ahora? */
  private powerUseful(id: PowerId): boolean {
    const st = this.session.state;
    if (st.status !== 'playing') return false;
    const parked = st.slots.some((p) => p);
    switch (id) {
      case 'hueco':
        return st.slots.length < MAX_SLOTS && st.lot.length > 0;
      case 'grua':
        return st.lot.length > 0;
      case 'ordenar':
        return st.lot.length > 1;
      case 'rellenar':
        return parked;
      case 'iman':
        return this.magnetLeft === 0 && (parked || st.lot.length > 0);
      case 'revelar':
        return !st.revealed && (st.lot.some((v) => v.hidden) || !!this.gen.level.fog);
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

  private onPointerDown = (e: PointerEvent) => {
    this.feedback.unlock();
    if (!this.overlay.hidden || this.choosingCrane) return;
    // Mantener el dedo fuera de los coches acelera las animaciones.
    if (this.scene.vehicleAt(e.clientX, e.clientY, this.session.state)) return;
    clearTimeout(this.holdTimer);
    this.holdTimer = window.setTimeout(() => {
      this.holding = true;
      this.scene.hurry(FAST);
      this.el.querySelector<HTMLElement>('.fast-note')!.hidden = false;
    }, 160);
  };

  private endHold = () => {
    clearTimeout(this.holdTimer);
    if (!this.holding) return;
    this.holding = false;
    this.scene.hurry(1);
    this.el.querySelector<HTMLElement>('.fast-note')!.hidden = true;
  };

  /**
   * La jugada se decide al soltar el dedo y en ese mismo instante: así la
   * vibración funciona en iPhone y las reglas nunca esperan a la animación.
   */
  private onPointerUp = (e: PointerEvent) => {
    const wasHolding = this.holding;
    this.endHold();
    if (!this.overlay.hidden || wasHolding) return;
    this.feedback.unlock();
    const id = this.scene.vehicleAt(e.clientX, e.clientY, this.session.state);
    if (!id) return;
    if (this.choosingCrane) {
      this.useCrane(id);
      return;
    }
    const before = this.session.state;
    const reach = this.reach;
    const outcome = this.session.tap(id, reach);
    if (outcome.type === 'ignored') return;
    this.feedback.haptic(outcome.type === 'moved' ? 8 : 20);
    if (outcome.type === 'moved' && !this.startedAt) this.startedAt = Date.now();
    this.el.querySelector<HTMLButtonElement>('[data-action="undo"]')!.disabled = !this.session.canUndo;
    this.enqueue(() => this.animate(before, outcome, reach));
  };

  /** Hasta qué puesto de la fila se puede subir ahora (más de 1 con el Imán). */
  private get reach(): number {
    return this.magnetLeft > 0 ? MAGNET.reach : 1;
  }

  private onClick = (e: Event) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    this.feedback.unlock();
    const action = target.dataset.action!;
    const actions: Record<string, () => void> = {
      back: () => this.ctx.navigate('coches/niveles'),
      home: () => this.ctx.exit(),
      levels: () => this.ctx.navigate('coches/niveles'),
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
        void this.freeSlot();
      },
      pick: () => this.pickReward(target.dataset.power as PowerId),
      retry: () => {
        this.closeOverlay();
        void this.restart();
      },
      close: () => this.closeOverlay(),
      power: () => void this.usePower(target.dataset.power as PowerId),
      'toggle-sound': () => this.toggle('sound', target),
      'toggle-haptics': () => this.toggle('haptics', target),
      skip: () => this.nextLevel(),
    };
    actions[action]?.();
  };

  // ——— Poderes ———

  private setCraneMode(on: boolean): void {
    this.choosingCrane = on;
    this.el.querySelector<HTMLElement>('.crane-note')!.hidden = !on;
    this.el.querySelector('[data-power="grua"]')?.classList.toggle('active', on);
  }

  private spend(id: PowerId, amount = 1): void {
    this.inventory = addPower(id, -amount);
    this.updatePowers();
  }

  private refund(list: (PowerId | undefined)[]): void {
    for (const id of list) if (id) this.inventory = addPower(id, 1);
    this.updatePowers();
  }

  private async usePower(id: PowerId): Promise<void> {
    if (this.inventory[id] <= 0 || !this.powerUseful(id)) return;
    if (id === 'grua') {
      this.setCraneMode(!this.choosingCrane);
      return;
    }
    this.setCraneMode(false);
    await this.settle();
    if (!this.powerUseful(id)) return;
    this.spend(id);
    this.toast(POWERS[id].name);
    if (!this.startedAt) this.startedAt = Date.now();
    const before = this.session.state;
    switch (id) {
      case 'hueco':
        this.session.addSlot();
        this.scene.sync(this.session.state);
        break;
      case 'ordenar':
        this.session.sortColors();
        this.scene.recolor(this.session.state);
        this.feedback.depart();
        break;
      case 'revelar':
        this.session.reveal();
        this.scene.showAll(this.session.state);
        this.feedback.win();
        break;
      case 'rellenar': {
        const { afterFill, taken } = this.session.fill();
        this.feedback.win();
        this.enqueue(async () => {
          await this.scene.fillRide(taken, before, afterFill);
          await this.boardAll(afterFill);
        });
        break;
      }
      case 'iman':
        this.startMagnet();
        this.session.magnet(MAGNET.reach);
        this.enqueue(() => this.boardAll(before, MAGNET.reach));
        break;
    }
    this.updateHud(this.session.state);
  }

  /** Hueco extra gratis al quedarse sin salida (no gasta poderes). */
  private async freeSlot(): Promise<void> {
    await this.settle();
    if (this.session.state.slots.length >= MAX_SLOTS) return;
    this.session.addSlot(true);
    this.scene.sync(this.session.state);
    this.updateHud(this.session.state);
  }

  private startMagnet(): void {
    this.magnetLeft = MAGNET.seconds;
    let last = Date.now();
    const note = this.el.querySelector<HTMLElement>('.magnet-note')!;
    const label = note.querySelector('.magnet-left')!;
    note.hidden = false;
    label.textContent = `Imán · ${this.magnetLeft} s`;
    clearInterval(this.magnetTimer);
    this.magnetTimer = window.setInterval(() => {
      const now = Date.now();
      // Con una ventana abierta (ajustes…) el imán espera.
      if (this.overlay.hidden) this.magnetLeft = Math.max(0, this.magnetLeft - (now - last) / 1000);
      last = now;
      label.textContent = `Imán · ${Math.ceil(this.magnetLeft)} s`;
      if (this.magnetLeft <= 0) this.stopMagnet();
    }, 200);
  }

  private stopMagnet(): void {
    clearInterval(this.magnetTimer);
    this.magnetLeft = 0;
    this.el.querySelector<HTMLElement>('.magnet-note')!.hidden = true;
    if (this.session) this.updatePowers();
  }

  private useCrane(vehicleId: string): void {
    const vehicle = this.session.state.lot.find((v) => v.id === vehicleId);
    const result = this.session.crane(vehicleId);
    this.setCraneMode(false);
    if (!vehicle || !result) return;
    this.feedback.haptic(12);
    this.spend('grua');
    if (!this.startedAt) this.startedAt = Date.now();
    const reach = this.reach;
    this.enqueue(async () => {
      this.feedback.win();
      await this.scene.craneRide(vehicle, result.taken, result.afterCrane);
      this.scene.reveal(result.afterCrane);
      this.scene.updateLocks(result.afterCrane);
      await this.boardAll(result.afterCrane, reach);
    });
  }

  // ——— Animaciones en fila ———

  private enqueue(task: () => Promise<void>): void {
    this.pending++;
    this.chain = this.chain
      .then(task)
      .catch((err) => console.error(err))
      .finally(() => {
        this.pending--;
        if (this.pending === 0) this.afterSettled();
      });
  }

  /** Termina rápido lo que se esté animando (antes de deshacer, reiniciar…). */
  private async settle(): Promise<void> {
    if (this.pending === 0) return;
    this.scene.hurry(6);
    await this.chain;
    this.scene.hurry(this.holding ? FAST : 1);
  }

  private pause(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms / this.scene.speed));
  }

  private async animate(before: GameState, outcome: TapOutcome, reach: number): Promise<void> {
    if (outcome.type === 'locked') {
      this.feedback.blocked();
      this.scene.lockBump(outcome.vehicleId, outcome.keyId);
      await this.pause(300);
      return;
    }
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
    const state = park(before, vehicle.id).state;
    this.scene.updateBadges(state);
    this.scene.reveal(state);
    this.scene.updateLocks(state);
    await this.pause(120);
    await this.boardAll(state, reach);
  }

  /** Suben pasajeros uno a uno mientras se pueda. */
  private async boardAll(start: GameState, reach = 1): Promise<void> {
    let state = start;
    for (let step = boardOne(state, reach); step; step = boardOne(state, reach)) {
      state = step.state;
      this.scene.boardOne(state, step.slot, step.departed, step.index);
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
    const undone = this.session.undo();
    if (!undone) return;
    this.refund([undone.power]);
    if (undone.power === 'iman') this.stopMagnet();
    this.scene.sync(this.session.state);
    this.updateHud(this.session.state);
  }

  private async restart(): Promise<void> {
    await this.settle();
    this.refund(this.session.restart());
    this.stopMagnet();
    this.scene.sync(this.session.state);
    this.startedAt = 0;
    this.updateHud(this.session.state);
  }

  private async showHint(): Promise<void> {
    await this.settle();
    // Tras usar un poder, el plan del generador ya no vale: solo la pista por colores.
    const id = hint(this.session.state, this.session.usedPowers ? undefined : this.gen.plan);
    if (id) this.scene.highlight(id);
  }

  private nextLevel(): void {
    this.closeOverlay();
    unlock(this.levelNumber + 1);
    this.levelNumber++;
    history.replaceState(null, '', `#/coches/${this.levelNumber}`);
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
    const place = ENVIRONMENTS[this.gen.scenery].name;
    const special = this.gen.special ? SPECIALS[this.gen.special] : null;
    const { level } = this.gen;
    const notes: string[] = [];
    if (level.vehicles.some((v) => v.hidden) && this.gen.special !== 'misterio') notes.push('Algunos coches esconden su color hasta quedar libres.');
    if (level.vehicles.some((v) => v.lockedBy)) notes.push(`${ICON.lock} Los coches con candado salen cuando se va el de la llave del mismo color.`);
    if (level.fog && this.gen.special !== 'niebla') notes.push('Hay niebla: solo ves a las primeras personas de la fila.');
    this.openOverlay(`
      <p class="eyebrow">${place}</p>
      <h2>Nivel ${this.levelNumber}</h2>
      ${stars(d.stars, d.fire, 28)}
      <p class="tier">${d.name}</p>
      ${special ? `<div class="special"><b>Nivel especial · ${special.name}</b><span>${special.description}</span></div>` : ''}
      ${notes.map((n) => `<p class="muted note">${n}</p>`).join('')}
      <button class="primary" data-action="play">Jugar</button>`);
  }

  private showWin(): void {
    this.feedback.win();
    const secs = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    const moves = this.session.moves;
    const old = saveResult(this.levelNumber, secs, moves);
    unlock(this.levelNumber + 1);
    // Primera vez que se supera: uno más de cada poder. Al repetirlo: eliges uno.
    if (!old) this.inventory = rewardAll();
    const isRecord = old && (secs < old.time || moves < old.moves);
    const record = !old ? '' : isRecord ? '<p class="record">¡Nuevo récord!</p>' : `<p class="muted">Tu récord: ${clock(old.time)} · ${old.moves} jugadas</p>`;
    const note = !old
      ? `<div class="reward">${POWER_IDS.map((id) => `<span class="power-${id}">${ICON[id]}+1</span>`).join('')}</div><p class="muted">Ganaste un poder de cada tipo.</p>`
      : `${record}<p class="muted">Elige un poder de premio:</p><div class="reward pick">${POWER_IDS.map((id) => `<button class="power-${id}" data-action="pick" data-power="${id}" aria-label="${POWERS[id].name}">${ICON[id]}+1</button>`).join('')}</div>`;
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

  /** Premio al repetir un nivel: el jugador elige qué poder gana. */
  private pickReward(id: PowerId): void {
    const box = this.overlay.querySelector('.reward.pick');
    if (!box || box.classList.contains('done')) return;
    this.inventory = addPower(id, 1);
    box.classList.add('done');
    box.querySelector(`[data-power="${id}"]`)?.classList.add('chosen');
    this.feedback.board();
  }

  private showLost(): void {
    this.feedback.lose();
    const canAdd = this.session.state.slots.length < MAX_SLOTS;
    const stuck = this.session.state.slots.every((p) => p);
    this.openOverlay(`
      <p class="eyebrow">Sin salida</p>
      <h2>${stuck ? 'Se llenaron los huecos' : 'No queda ninguna jugada'}</h2>
      <p class="muted">Nadie de la fila puede subir.</p>
      ${canAdd && stuck ? `<button class="primary" data-action="add-slot">${ICON.hueco} Añadir un hueco (gratis)</button>` : ''}
      <div class="row">
        <button class="secondary" data-action="retry-undo">Deshacer</button>
        <button class="secondary" data-action="retry">Reintentar</button>
      </div>`);
  }

  private showRestart(): void {
    if (!this.session.canUndo) return;
    this.openOverlay(`
      <h2>¿Reiniciar el nivel?</h2>
      <p class="muted">Se pierden las jugadas que llevas. Los poderes usados se devuelven.</p>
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
      <p class="muted">Mantén el dedo en una zona sin coches para acelerar.</p>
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
      this.feedback.move();
    }
    if (key === 'haptics' && settings.haptics) this.feedback.haptic(15);
  }
}

export function clock(secs: number): string {
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}
