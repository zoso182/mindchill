import { ALL_COLORS, FOG_VISIBLE, isEmergency, QUEUE_VISIBLE, VEHICLES } from '../config';
import { cellsOf, exitBlocker, exitPath, freeSteps, Occupancy } from '../logic/grid';
import type { GeneratedLevel } from '../logic/generator';
import { DIRS, type GameState, type Obstacle, type Vehicle } from '../logic/types';
import { ART_SIZE, drawPerson, drawSeated, drawVehicle, headMark, MYSTERY, type Seat } from './art';
import { drawObstacle } from './obstacles';
import { drawEnvironment } from './environments';
import { LAYOUT, setSceneHeight } from './layout';
import { heading, pathLength, smoothPath, spaced, unwrap, type Pt } from './route';
import { place, poseTransform, svg, type Pose } from '../../../ui/svg';

const HEX = new Map<string, string>(ALL_COLORS.map((c) => [c.id, c.hex]));
const ANGLE: Record<string, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
const { bays: BAY, lot: LOT, lanes: LANES, laneY } = LAYOUT;

/** Velocidades, en unidades del dibujo por segundo. */
const SPEED = { drive: 560, leave: 420 };

interface VehicleEl {
  v: Vehicle;
  /** Cómo se está dibujando ahora (color, u oculto). */
  look: string;
  g: SVGGElement;
  art: SVGGElement;
  halo: SVGRectElement;
  /** Asientos del dibujo y cuántos van ocupados. */
  seats: Seat[];
  seated: number;
  seatLayer: SVGGElement;
  /** Candado o llave encima del coche. */
  tag?: SVGGElement;
}

/** Colores de cada pareja candado/llave (para saber qué llave abre qué). */
const PAIR_COLORS = ['#F2CF4A', '#E9EDF3', '#6CC6F0'];

interface QueueSpot {
  x: number;
  y: number;
  angle: number;
}

/**
 * Dibuja una partida y la anima. No conoce las reglas: la pantalla le pasa
 * estados y le pide animaciones concretas (llegar al hueco, subir, irse…).
 */
export class Scene {
  readonly root: SVGSVGElement;
  private bg = svg('g');
  private baysLayer = svg('g');
  private lotLayer = svg('g');
  private people = svg('g');
  private moving = svg('g');
  private top = svg('g');
  private palette!: ReturnType<typeof drawEnvironment>;
  private tail!: { g: SVGGElement; text: SVGTextElement };
  private vehicles = new Map<string, VehicleEl>();
  /** Ocultos que ya mostraron su color (no se vuelven a tapar). */
  private revealed = new Set<string>();
  /** Identificador de cada persona de la fila, alineado con `state.queue`. */
  private queueIds: number[] = [];
  private persons = new Map<number, SVGGElement>();
  /** Cómo se dibuja cada persona (su color, o gris con niebla). */
  private personLook = new Map<number, string>();
  private obstacleEls = new Map<string, SVGGElement>();
  /** Pareja de cada candado y de cada llave. */
  private pairOf = new Map<string, number>();
  private fog = false;
  private mist = svg('g', { class: 'mist' });
  private spots: QueueSpot[] = [];
  private cell = 20;
  private vscale = 0.5;
  private origin = { x: 0, y: 0 };
  private bayCount = 0;
  private rate = 1;
  private anims = new Set<Animation>();

  constructor() {
    this.root = svg('svg', { viewBox: `0 0 ${LAYOUT.width} ${LAYOUT.height}`, class: 'scene', preserveAspectRatio: 'xMidYMid meet' });
    this.root.append(this.bg, this.baysLayer, this.lotLayer, this.people, this.mist, this.moving, this.top);
    this.spots = queueSpots().slice(0, QUEUE_VISIBLE);
  }

  // ——— Preparación ———

  /** `aspect` = alto / ancho del espacio disponible en pantalla. */
  load(gen: GeneratedLevel, state: GameState, aspect: number): void {
    const { level } = gen;
    setSceneHeight(LAYOUT.width * aspect);
    this.root.setAttribute('viewBox', `0 0 ${LAYOUT.width} ${LAYOUT.height}`);
    for (const layer of [this.bg, this.baysLayer, this.lotLayer, this.people, this.mist, this.moving, this.top]) layer.replaceChildren();
    this.cancelAll();
    this.vehicles.clear();
    this.persons.clear();
    this.personLook.clear();
    this.revealed.clear();
    this.obstacleEls.clear();
    this.pairOf.clear();
    this.bayCount = 0;
    this.fog = !!level.fog;
    level.vehicles.filter((v) => v.lockedBy).forEach((v, i) => {
      this.pairOf.set(v.id, i);
      this.pairOf.set(v.lockedBy!, i);
    });

    this.palette = drawEnvironment(this.bg, gen.scenery, gen.night);
    this.cell = Math.min(LOT.w / level.cols, LOT.h / level.rows, LAYOUT.maxCell);
    this.vscale = (this.cell * 0.68) / 32;
    this.origin = {
      x: LOT.x + (LOT.w - this.cell * level.cols) / 2,
      y: LOT.y + (LOT.h - this.cell * level.rows) / 2,
    };
    svg('rect', {
      x: this.origin.x - 4,
      y: this.origin.y - 4,
      width: this.cell * level.cols + 8,
      height: this.cell * level.rows + 8,
      rx: 10,
      fill: 'none',
      stroke: this.palette.lotLine,
      'stroke-width': 1.5,
      'stroke-dasharray': '5 5',
    }, this.bg);

    for (const o of level.obstacles ?? []) this.drawObstacleAt(o);
    if (this.fog) this.drawMist();

    const tailG = svg('g', { class: 'tail' }, this.top);
    svg('rect', { x: -15, y: -9, width: 30, height: 18, rx: 9, fill: this.palette.label }, tailG);
    const text = svg('text', { y: 3.5, 'text-anchor': 'middle', fill: this.palette.ground }, tailG);
    tailG.setAttribute('transform', `translate(${LAYOUT.door.x} ${LAYOUT.door.y - 18})`);
    this.tail = { g: tailG, text };

    this.sync(state);
  }

  private drawObstacleAt(o: Obstacle): void {
    const g = drawObstacle(o.kind, o.w * this.cell, o.h * this.cell, o.arrow, this.cell);
    const wrap = svg('g', { transform: `translate(${this.origin.x + o.x * this.cell} ${this.origin.y + o.y * this.cell})` }, this.bg);
    wrap.appendChild(g);
    this.obstacleEls.set(o.id, g);
  }

  /** Niebla sobre la fila, más allá de las primeras personas. */
  private drawMist(): void {
    const blobs: [number, number, number, number][] = [
      [90, 82, 120, 26], [250, 78, 140, 28], [70, 112, 110, 22], [300, 110, 120, 24], [180, 100, 150, 30], [330, 140, 70, 18],
    ];
    for (const [cx, cy, rx, ry] of blobs) svg('ellipse', { cx, cy, rx, ry, fill: 'rgba(210,218,230,.13)' }, this.mist);
  }

  private layoutBays(count: number): void {
    if (count === this.bayCount) return;
    this.bayCount = count;
    this.baysLayer.replaceChildren();
    for (let i = 0; i < count; i++) {
      const { x, y } = this.bayCenter(i);
      svg('rect', {
        x: -BAY.w / 2,
        y: -BAY.h / 2,
        width: BAY.w,
        height: BAY.h,
        rx: 6,
        fill: 'none',
        stroke: this.palette.bay,
        'stroke-width': 1.6,
        'stroke-dasharray': '4 3',
        transform: `translate(${x} ${y}) rotate(${BAY.tilt})`,
      }, this.baysLayer);
    }
  }

  private bayCenter(i: number): Pt {
    const total = (this.bayCount - 1) * BAY.step;
    return { x: LAYOUT.width / 2 - total / 2 + i * BAY.step, y: BAY.cy };
  }

  private bayPose(i: number): Pose {
    const { x, y } = this.bayCenter(i);
    return { x, y, angle: BAY.tilt, sx: BAY.scale, sy: BAY.scale };
  }

  /** Punto delante del hueco, sobre su eje, desde donde se entra o se sale. */
  private bayApproach(i: number): Pt {
    const b = this.bayCenter(i);
    const a = (BAY.tilt * Math.PI) / 180;
    return { x: b.x - Math.sin(a) * 30, y: b.y + Math.cos(a) * 30 };
  }

  private cellCenter(x: number, y: number): Pt {
    return { x: this.origin.x + (x + 0.5) * this.cell, y: this.origin.y + (y + 0.5) * this.cell };
  }

  private lotPose(v: Vehicle): Pose {
    const cells = cellsOf(v);
    const f = this.cellCenter(...cells[0]);
    const b = this.cellCenter(...cells[cells.length - 1]);
    return { x: (f.x + b.x) / 2, y: (f.y + b.y) / 2, angle: ANGLE[v.dir], sx: this.vscale, sy: this.vscale };
  }

  private lookOf(v: Vehicle): string {
    return v.hidden && !this.revealed.has(v.id) ? '?' : v.color;
  }

  private ensureVehicle(v: Vehicle): VehicleEl {
    let el = this.vehicles.get(v.id);
    if (!el) {
      const g = svg('g', { class: 'vehicle', 'data-id': v.id });
      el = { v, g, art: svg('g'), halo: svg('rect'), look: '', seats: [], seated: 0, seatLayer: svg('g') };
      this.vehicles.set(v.id, el);
    }
    el.v = v;
    this.paint(el);
    // Candados y llaves: solo en el aparcamiento (los pone `sync`).
    return el;
  }

  /** Candado (en el coche que espera) o llave (en el que la tiene), del color de su pareja. */
  private drawTag(v: Vehicle): SVGGElement {
    const color = PAIR_COLORS[this.pairOf.get(v.id)! % PAIR_COLORS.length];
    const g = svg('g', { class: v.lockedBy ? 'tag lock-tag' : 'tag key-tag', transform: `rotate(${-ANGLE[v.dir]})` });
    const inner = svg('g', {}, g);
    svg('circle', { r: 12.5, fill: 'rgba(20,24,32,.82)', stroke: color, 'stroke-width': 2.2 }, inner);
    if (v.lockedBy) {
      svg('path', { d: 'M-4.2 -1.5v-3a4.2 4.2 0 018.4 0v3', fill: 'none', stroke: color, 'stroke-width': 2.2, class: 'shackle' }, inner);
      svg('rect', { x: -6, y: -2, width: 12, height: 9, rx: 2, fill: color }, inner);
    } else {
      svg('circle', { cx: -3.5, cy: 0, r: 3.6, fill: 'none', stroke: color, 'stroke-width': 2.2 }, inner);
      svg('path', { d: 'M0 0h7.5M5 0v3M7.5 0v2.4', fill: 'none', stroke: color, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, inner);
    }
    return g;
  }

  /** Quita (con una animación) los candados cuya llave ya salió del aparcamiento. */
  updateLocks(state: GameState, animate = true): void {
    const inLot = new Set(state.lot.map((v) => v.id));
    for (const v of state.lot) {
      const el = this.vehicles.get(v.id);
      if (!el?.tag || !v.lockedBy || inLot.has(v.lockedBy)) continue;
      const tag = el.tag;
      el.tag = undefined;
      if (!animate) {
        tag.remove();
        continue;
      }
      const shackle = tag.querySelector('.shackle');
      shackle?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }], { duration: 250, fill: 'forwards' });
      tag.firstElementChild!.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 1, offset: 0.5 }, { transform: 'scale(0.2)', opacity: 0 }], { duration: 650, delay: 200, fill: 'forwards' })
        .finished.then(() => tag.remove(), () => tag.remove());
    }
    // La llave ya abrió: deja de tapar los asientos del que salió.
    for (const el of this.vehicles.values()) {
      if (!el.tag || el.v.lockedBy || inLot.has(el.v.id)) continue;
      const tag = el.tag;
      el.tag = undefined;
      if (!animate) tag.remove();
      else tag.firstElementChild!.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.3)' }], { duration: 250, fill: 'forwards' }).finished.then(() => tag.remove(), () => tag.remove());
    }
  }

  /**
   * Aviso al empezar: cada ambulancia o camión de bomberos se agranda y
   * vuelve dos veces, con ondas rojas y azules, para que se note que está.
   */
  alertEmergencies(state: GameState): void {
    state.lot.filter((v) => isEmergency(v.kind)).forEach((v, i) => {
      const el = this.vehicles.get(v.id);
      if (!el) return;
      const delay = 250 + i * 200;
      // Encima de todo mientras crece; luego vuelve al aparcamiento (si sigue ahí).
      const home = el.g.parentNode;
      if (home === this.lotLayer) this.top.appendChild(el.g);
      const zoom = el.art.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.8)', offset: 0.2 },
          { transform: 'scale(1)', offset: 0.45 },
          { transform: 'scale(1.6)', offset: 0.65 },
          { transform: 'scale(1)' },
        ],
        { duration: 2000, delay, easing: 'ease-in-out' },
      );
      const { w, l } = ART_SIZE[v.kind];
      ['#E5484D', '#4D7BE0', '#E5484D', '#4D7BE0'].forEach((color, k) => {
        const ring = svg('ellipse', { rx: w * 0.8, ry: l * 0.62, fill: 'none', stroke: color, 'stroke-width': 3 }, el.g);
        ring.style.opacity = '0';
        ring.animate([{ transform: 'scale(0.6)', opacity: 0.9 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 700, delay: delay + k * 380, easing: 'ease-out' })
          .finished.then(() => ring.remove(), () => ring.remove());
      });
      zoom.finished.then(
        () => {
          if (home === this.lotLayer && el.g.parentNode === this.top) this.lotLayer.appendChild(el.g);
        },
        () => undefined,
      );
    });
  }

  /** Cuenta atrás sobre cada emergencia del aparcamiento (jugadas que le quedan). */
  updateDeadlines(state: GameState): void {
    const inLot = new Set(state.lot.map((v) => v.id));
    for (const el of this.vehicles.values()) {
      const old = el.g.querySelector('.deadline');
      if (el.v.deadline === undefined || !inLot.has(el.v.id)) {
        old?.remove();
        continue;
      }
      const v = state.lot.find((x) => x.id === el.v.id)!;
      const left = Math.max(0, v.deadline! - state.moves);
      const g = (old as SVGGElement | null) ?? svg('g', { class: 'deadline', transform: `rotate(${-ANGLE[v.dir]})` }, el.g);
      if (!old) {
        const inner = svg('g', {}, g);
        svg('circle', { r: 13, fill: '#D9402F', stroke: '#fff', 'stroke-width': 2.4 }, inner);
        svg('text', { y: 5.5, 'text-anchor': 'middle', fill: '#fff' }, inner);
      }
      const text = g.querySelector('text')!;
      if (old && text.textContent !== String(left)) {
        g.firstElementChild!.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 380 });
      }
      text.textContent = String(left);
      g.classList.toggle('urgent', left <= 2);
    }
  }

  /** Coche con candado: se sacude el candado y brilla el coche que tiene la llave. */
  lockBump(vehicleId: string, keyId: string): void {
    const el = this.vehicles.get(vehicleId);
    el?.tag?.firstElementChild?.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-18deg)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(0)' }],
      { duration: 420 },
    );
    const key = this.vehicles.get(keyId);
    key?.halo.animate([{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], { duration: 600, iterations: 2 });
    key?.tag?.firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 400, iterations: 2 });
  }

  /** Dibuja (o redibuja) el vehículo si cambió su color o si dejó de estar oculto. */
  private paint(el: VehicleEl, animate = false): void {
    const look = this.lookOf(el.v);
    if (look === el.look) return;
    const first = !el.look;
    el.look = look;
    const { art, halo, seats } = drawVehicle(el.v.kind, HEX.get(el.v.color) ?? '#999', look === '?');
    el.art.replaceWith(art);
    if (!el.art.parentNode) el.g.appendChild(art);
    el.art = art;
    el.halo = halo;
    el.seats = seats;
    el.seatLayer = svg('g', {}, art);
    const seated = el.seated;
    el.seated = 0;
    this.seatEl(el, seated, false);
    if (animate && !first) {
      art.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(0.2,1.15)' }, { transform: 'scale(1,1)' }], { duration: 360, easing: 'ease-out' });
    }
  }

  /** Muestra el color de los ocultos que ya no tienen nada delante (o de todos, con Revelar). */
  reveal(state: GameState, animate = true): void {
    const occ = new Occupancy(state.cols, state.rows, state.lot, state.obstacles);
    for (const v of state.lot) {
      if (!v.hidden || this.revealed.has(v.id)) continue;
      if (!state.revealed && exitBlocker(occ, v) !== null) continue;
      this.revealed.add(v.id);
      const el = this.vehicles.get(v.id);
      if (el) this.paint(el, animate);
    }
  }

  /** Poder Revelar: se ven todos los ocultos y se va la niebla. */
  showAll(state: GameState): void {
    this.reveal(state, true);
    this.renderQueue(state, false);
  }

  /** Poder Ordenar: cada vehículo cambia a su nuevo color con un giro. */
  recolor(state: GameState): void {
    state.lot.forEach((v, i) => {
      const el = this.vehicles.get(v.id);
      if (!el || el.v.color === v.color) return;
      el.v = { ...v, lockedBy: el.v.lockedBy };
      const delay = i * 25;
      setTimeout(() => this.paint(el, true), delay / this.rate);
    });
  }

  /** Coloca todo al instante según el estado (al empezar, deshacer o reiniciar). */
  sync(state: GameState): void {
    this.cancelAll();
    this.releaseAll();
    this.layoutBays(state.slots.length);
    const present = new Set<string>();
    // Al deshacer, lo que se había revelado puede volver a ocultarse.
    if (!state.revealed) {
      const occ = new Occupancy(state.cols, state.rows, state.lot, state.obstacles);
      for (const v of state.lot) if (exitBlocker(occ, v) !== null) this.revealed.delete(v.id);
    }
    this.reveal(state, false);
    for (const v of state.lot) {
      const el = this.ensureVehicle(v);
      this.lotLayer.appendChild(el.g);
      place(el.g, this.lotPose(v), true);
      present.add(v.id);
    }
    state.slots.forEach((p, i) => {
      if (!p) return;
      const el = this.ensureVehicle(p.vehicle);
      this.moving.appendChild(el.g);
      place(el.g, this.bayPose(i), true);
      present.add(p.vehicle.id);
    });
    for (const [id, el] of this.vehicles) {
      if (present.has(id)) continue;
      el.g.remove();
      this.vehicles.delete(id);
    }
    // Candados: vuelven si la llave volvió al aparcamiento (deshacer).
    const inLot = new Set(state.lot.map((v) => v.id));
    for (const v of state.lot) {
      const el = this.vehicles.get(v.id)!;
      el.tag?.remove();
      el.tag = undefined;
      if (v.lockedBy && !inLot.has(v.lockedBy)) continue;
      if (this.pairOf.has(v.id)) {
        el.tag = this.drawTag(v);
        el.g.appendChild(el.tag);
      }
    }
    for (const el of this.vehicles.values()) if (!inLot.has(el.v.id)) {
      el.tag?.remove();
      el.tag = undefined;
    }
    this.updateDeadlines(state);
    this.updateSeats(state);
    for (const g of this.persons.values()) g.remove();
    this.persons.clear();
    this.personLook.clear();
    this.queueIds = state.queue.map((_, i) => i);
    this.renderQueue(state, true);
  }

  /** Sienta en cada vehículo aparcado a los que ya subieron. */
  updateSeats(state: GameState): void {
    for (const p of state.slots) if (p) this.seat(p.vehicle.id, p.filled, false);
  }

  private seat(vehicleId: string, n: number, animate = true): void {
    const el = this.vehicles.get(vehicleId);
    if (el) this.seatEl(el, n, animate);
  }

  /** Deja `n` pasajeros sentados en el vehículo (los nuevos aparecen en su asiento). */
  private seatEl(el: VehicleEl, n: number, animate = true): void {
    n = Math.min(n, el.seats.length);
    while (el.seated > n) {
      el.seatLayer.lastElementChild?.remove();
      el.seated--;
    }
    const color = HEX.get(el.v.color) ?? '#999';
    const role = el.v.color === 'medico' || el.v.color === 'bombero' ? el.v.color : undefined;
    for (; el.seated < n; el.seated++) {
      const p = drawSeated(color, el.seats[el.seated], role);
      el.seatLayer.appendChild(p);
      if (animate) {
        const { x, y } = el.seats[el.seated];
        p.style.transformOrigin = `${x}px ${y}px`;
        p.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'ease-out' });
      }
    }
  }

  // ——— Animaciones ———

  get speed(): number {
    return this.rate;
  }

  /** Acelera las animaciones en curso (cuando el jugador ya tocó otra cosa). */
  hurry(rate: number): void {
    this.rate = rate;
    this.root.style.setProperty('--rate', String(rate));
    for (const a of this.anims) a.playbackRate = rate;
  }

  private cancelAll(): void {
    for (const a of this.anims) a.cancel();
    this.anims.clear();
  }

  /** Anima una pieza con fotogramas de pose; al terminar queda en la última. */
  private animate(el: SVGGraphicsElement, frames: (Pose & { offset?: number; opacity?: number })[], duration: number, opts: KeyframeAnimationOptions = {}): Promise<void> {
    const keyframes: Keyframe[] = frames.map((f) => ({
      transform: poseTransform(f),
      ...(f.offset !== undefined ? { offset: f.offset } : {}),
      ...(f.opacity !== undefined ? { opacity: f.opacity } : {}),
    }));
    const last = frames[frames.length - 1];
    el.style.transition = 'none';
    el.style.transform = poseTransform(last);
    const anim = el.animate(keyframes, { duration, fill: 'backwards', ...opts });
    anim.playbackRate = this.rate;
    this.anims.add(anim);
    const done = () => {
      this.anims.delete(anim);
      el.style.transition = '';
    };
    return anim.finished.then(done, done);
  }

  /** Fotogramas para recorrer un camino de frente (o marcha atrás), escalando de `s0` a `s1`. */
  private along(points: Pt[], s0: number, s1: number, reverse = false): (Pose & { offset: number })[] {
    const total = pathLength(points) || 1;
    const angles: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, Math.max(1, i))];
      angles.push(heading(b.x - a.x, b.y - a.y) + (reverse ? 180 : 0));
    }
    const smooth = unwrap(angles);
    let acc = 0;
    return points.map((p, i) => {
      if (i > 0) acc += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
      const t = acc / total;
      const s = s0 + (s1 - s0) * t;
      return { x: p.x, y: p.y, angle: smooth[i], sx: s, sy: s, offset: t };
    });
  }

  /**
   * Camino del centro del vehículo dentro del aparcamiento: sale de frente
   * y, si llega a un desvío, gira hacia su flecha (o da media vuelta).
   * Termina donde choca (si algo lo bloquea) o en su último punto dentro, con
   * la dirección con la que sale.
   */
  private lotRoute(v: Vehicle, state: GameState): { points: Pt[]; dx: number; dy: number; turned: boolean } {
    const path = exitPath(new Occupancy(state.cols, state.rows, state.lot, state.obstacles), v);
    const start = this.lotPose(v);
    const half = (ART_SIZE[v.kind].l * this.vscale) / 2;
    const unit = (d: string) => {
      const [x, y] = DIRS[d as keyof typeof DIRS];
      const n = Math.hypot(x, y);
      return { x: x / n, y: y / n };
    };
    const points: Pt[] = [{ x: start.x, y: start.y }];
    let incoming = unit(v.dir);
    let turned = false;
    for (const t of path.turns) {
      const out = unit(t.dir);
      if (out.x === incoming.x && out.y === incoming.y) continue;
      // El frente llega al borde de la celda de giro (junto al obstáculo).
      const c = this.cellCenter(...path.cells[t.at]);
      const reach = this.cell * 0.42 - half;
      const p = { x: c.x + incoming.x * reach, y: c.y + incoming.y * reach };
      points.push(p);
      if (out.x === -incoming.x && out.y === -incoming.y) {
        // Media vuelta: un giro en U hacia el lado.
        const side = { x: -incoming.y, y: incoming.x };
        const w = this.cell * 0.55;
        points.push({ x: p.x + incoming.x * w * 0.6 + side.x * w, y: p.y + incoming.y * w * 0.6 + side.y * w });
        points.push({ x: p.x + side.x * w * 2, y: p.y + side.y * w * 2 });
      }
      incoming = out;
      turned = true;
    }
    if (path.blocker !== null && turned) {
      // Termina donde choca: el frente toca el borde de su última celda.
      const c = this.cellCenter(...path.cells[path.cells.length - 1]);
      const reach = this.cell * 0.45 - half;
      points.push({ x: c.x + incoming.x * reach, y: c.y + incoming.y * reach });
    }
    return { points, dx: incoming.x, dy: incoming.y, turned };
  }

  /** Bahía ocupada por un vehículo que todavía no se fue: los que llegan esperan. */
  private bayHolds = new Map<number, (() => void)[]>();
  private bayWaits = new Map<number, Promise<void>>();

  /** Lo que hay que esperar para entrar en el hueco `slot` ahora mismo. */
  waitForBay(slot: number): Promise<void> {
    return this.bayWaits.get(slot) ?? Promise.resolve();
  }

  /** El vehículo del hueco `slot` se irá (cuando suba su gente): el siguiente espera. */
  holdBay(slot: number): void {
    let release!: () => void;
    const before = this.waitForBay(slot);
    const mine = new Promise<void>((r) => (release = r));
    this.bayWaits.set(slot, before.then(() => mine));
    this.bayHolds.set(slot, [...(this.bayHolds.get(slot) ?? []), release]);
  }

  /** Huecos con un vehículo que todavía no se fue en pantalla. */
  busyBays(): number[] {
    return [...this.bayHolds].flatMap(([slot, list]) => (list.length ? [slot] : []));
  }

  private releaseBay(slot: number, after: number): void {
    const release = this.bayHolds.get(slot)?.shift();
    if (release) setTimeout(release, after / this.rate);
  }

  private releaseAll(): void {
    for (const list of this.bayHolds.values()) for (const r of list) r();
    this.bayHolds.clear();
    this.bayWaits.clear();
  }

  /**
   * El vehículo sale del aparcamiento (siguiendo los desvíos) y da la vuelta
   * por los carriles hasta su hueco. Si el hueco aún tiene un vehículo que se
   * está yendo, espera en el carril.
   */
  async driveToBay(v: Vehicle, slot: number, slotCount: number, state: GameState, bayFree: Promise<void> = Promise.resolve()): Promise<void> {
    this.layoutBays(slotCount);
    const el = this.ensureVehicle(v);
    this.moving.appendChild(el.g);
    const start = this.lotPose(v);
    const inside = this.lotRoute(v, state);
    const outside = this.routeToBay(inside.points[inside.points.length - 1], inside.dx, inside.dy, slot);
    const approach = outside.splice(outside.length - 2, 2);
    const route = smoothPath([...inside.points, ...outside], 18);
    const frames = this.along(route, this.vscale, BAY.scale * 0.95);
    // Se mantiene el ángulo de partida (los primeros puntos son rectos).
    frames[0].angle = start.angle + Math.round((frames[1].angle - start.angle) / 360) * 360;
    const length = pathLength(route);
    await this.animate(el.g, frames, Math.min(2300, Math.max(750, (length / SPEED.drive) * 1000)), { easing: 'ease-in-out' });
    await bayFree;
    const last = frames[frames.length - 1];
    const enter = this.along(smoothPath([{ x: last.x, y: last.y }, ...approach], 10), BAY.scale * 0.95, BAY.scale);
    enter[0].angle = last.angle;
    const turned = unwrap(enter.map((f) => f.angle));
    enter.forEach((f, i) => (f.angle = turned[i]));
    await this.animate(el.g, enter, 380, { easing: 'ease-out' });
  }

  /** Desde que sale del aparcamiento (punto y dirección) hasta su hueco, por los carriles. */
  private routeToBay(start: Pt, dx: number, dy: number, slot: number): Pt[] {
    const left = this.origin.x - 6;
    const right = LAYOUT.width - left;
    const top = LOT.y - 8;
    const bottom = LOT.y + LOT.h + 6;
    const tx = dx > 0 ? (right - start.x) / dx : dx < 0 ? (left - start.x) / dx : Infinity;
    const ty = dy > 0 ? (bottom - start.y) / dy : dy < 0 ? (top - start.y) / dy : Infinity;
    const at = (t: number): Pt => ({ x: start.x + dx * t, y: start.y + dy * t });
    const pts: Pt[] = [];
    if (ty <= tx && dy < 0) {
      // Sale por arriba: directo al carril de la calle.
      const p = at((laneY - start.y) / dy);
      pts.push({ x: Math.min(LANES.right, Math.max(LANES.left, p.x)), y: laneY });
    } else if (ty <= tx && dy > 0) {
      // Sale por abajo: carril de abajo y luego el lateral más cercano al hueco.
      const p = at((LANES.bottom - start.y) / dy);
      const x = Math.min(LANES.right, Math.max(LANES.left, p.x));
      pts.push({ x, y: LANES.bottom });
      const side = this.bayCenter(slot).x < x ? LANES.left : LANES.right;
      pts.push({ x: side, y: LANES.bottom }, { x: side, y: laneY });
    } else {
      // Sale por un lado: carril lateral hacia arriba.
      const side = dx < 0 ? LANES.left : LANES.right;
      const p = at((side - start.x) / dx);
      pts.push({ x: side, y: Math.min(LANES.bottom, Math.max(laneY + 30, p.y)) }, { x: side, y: laneY });
    }
    const approach = this.bayApproach(slot);
    const from = pts[pts.length - 1];
    const towards = Math.sign(approach.x - from.x) || 1;
    pts.push({ x: approach.x - towards * 4, y: laneY }, approach, this.bayCenter(slot));
    return pts;
  }

  /** Vehículo lleno: retrocede, gira y se va por la calle. */
  depart(vehicleId: string, slot: number, delay = 0): void {
    const el = this.vehicles.get(vehicleId);
    if (!el) return;
    this.vehicles.delete(vehicleId);
    const b = this.bayCenter(slot);
    const a = this.bayApproach(slot);
    const s = BAY.scale;
    const r = { x: a.x - 16, y: laneY };
    const out = { x: LAYOUT.width + 50, y: laneY };
    const legs = [Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(r.x - a.x, r.y - a.y), out.x - r.x];
    const total = legs[0] + legs[1] + legs[2];
    const frames = [
      { x: b.x, y: b.y, angle: BAY.tilt, sx: s, sy: s, offset: 0 },
      { x: a.x, y: a.y, angle: BAY.tilt, sx: s, sy: s, offset: legs[0] / total },
      { x: r.x, y: r.y, angle: 90, sx: s, sy: s, offset: (legs[0] + legs[1]) / total },
      { x: out.x, y: out.y, angle: 90, sx: s, sy: s, offset: 1 },
    ];
    const duration = (total / SPEED.leave) * 1000 + 250;
    // El hueco queda libre cuando el vehículo ya salió de él.
    this.releaseBay(slot, delay + duration * ((legs[0] + legs[1]) / total) * 0.8);
    void this.animate(el.g, frames, duration, { delay, easing: 'ease-in' }).then(() => el.g.remove());
  }

  /**
   * Sube al vehículo del hueco `slot` la persona del puesto `index` de la
   * fila (la primera, salvo con el Imán). `state` es el estado después de subir.
   */
  boardOne(state: GameState, slot: number, departedId: string | null, index = 0): number {
    const id = this.queueIds.splice(index, 1)[0] ?? -1;
    const person = this.persons.get(id);
    const walk = index > 0 ? 520 : 380;
    if (person) {
      this.persons.delete(id);
      const from = this.spots[Math.min(index, this.spots.length - 1)];
      const to = this.bayCenter(slot);
      this.walkTo(person, from, to, walk);
    }
    this.renderQueue(state, false);
    // La persona se sienta cuando llega.
    const parked = state.slots[slot];
    const el = this.vehicles.get(departedId ?? parked?.vehicle.id ?? '');
    if (el) {
      const n = departedId ? VEHICLES[el.v.kind].capacity : parked!.filled;
      setTimeout(() => this.seatEl(el, n), walk / this.rate);
    }
    if (departedId) this.depart(departedId, slot, walk);
    return walk;
  }

  /**
   * Poder Grúa: baja el gancho, levanta el vehículo por encima de los demás,
   * lo deja en la parada de la calle, suben los pasajeros de su color y se va.
   * `state` es el estado justo después de que se lleva a su gente.
   */
  async craneRide(v: Vehicle, taken: number[], state: GameState): Promise<void> {
    const el = this.ensureVehicle(v);
    this.revealed.add(v.id);
    this.paint(el, true);
    el.tag?.remove();
    el.tag = undefined;
    this.moving.appendChild(el.g);
    const start = this.lotPose(v);
    const stop = { x: 356, y: BAY.cy + 4, angle: 90, sx: BAY.scale, sy: BAY.scale };
    const lift = this.vscale * 1.7;
    const end = stop.angle + Math.round((start.angle - stop.angle) / 360) * 360;
    // El gancho baja desde arriba hasta el coche.
    const hook = this.drawHook();
    const above = { x: start.x, y: -40, angle: 0 };
    await this.animate(hook, [above, { x: start.x, y: start.y, angle: 0 }], 520, { easing: 'ease-out' });
    el.halo.animate([{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], { duration: 1100 });
    const path = [
      { ...start },
      { x: start.x, y: start.y - 30, angle: start.angle, sx: lift, sy: lift, offset: 0.3 },
      { x: (start.x + stop.x) / 2, y: (start.y + stop.y) / 2 - 40, angle: (start.angle + end) / 2, sx: lift, sy: lift, offset: 0.65 },
      { ...stop, angle: end },
    ];
    void this.animate(hook, path.map((f) => ({ ...f, angle: 0, sx: 1, sy: 1 })), 1100, { easing: 'ease-in-out' });
    await this.animate(el.g, path, 1100, { easing: 'ease-in-out' });
    // Suelta el coche y el gancho sube.
    void this.animate(hook, [{ x: stop.x, y: stop.y, angle: 0 }, { x: stop.x, y: -60, angle: 0 }], 500, { easing: 'ease-in' }).then(() => hook.remove());
    // Suben los de su color: cada uno camina desde su sitio en la fila.
    const shown = Math.min(this.spots.length, this.queueIds.length);
    const ids = new Set(taken.map((i) => this.queueIds[i]));
    let last = 0;
    taken.forEach((index, k) => {
      const id = this.queueIds[index];
      const person = this.persons.get(id);
      if (!person || index >= shown) return;
      this.persons.delete(id);
      last = k * 70;
      this.walkTo(person, this.spots[index], stop, 520, last);
      setTimeout(() => this.seatEl(el, el.seated + 1), (last + 520) / this.rate);
    });
    this.queueIds = this.queueIds.filter((id) => !ids.has(id));
    await new Promise<void>((r) => setTimeout(r, (last + 520) / this.rate));
    this.renderQueue(state, false);
    this.vehicles.delete(v.id);
    void this.animate(el.g, [{ ...stop }, { ...stop, x: LAYOUT.width + 60 }], 700, { easing: 'ease-in' }).then(() => el.g.remove());
    await new Promise<void>((r) => setTimeout(r, 300 / this.rate));
  }

  /** Gancho de la grúa con su cable (el punto 0,0 es donde engancha). */
  private drawHook(): SVGGElement {
    const g = svg('g', { class: 'hook' }, this.top);
    svg('line', { x1: 0, y1: -900, x2: 0, y2: -14, stroke: '#C9CED8', 'stroke-width': 2 }, g);
    svg('rect', { x: -6, y: -22, width: 12, height: 9, rx: 2, fill: '#F2CF4A' }, g);
    svg('path', { d: 'M0 -13v7a5 5 0 105-5', fill: 'none', stroke: '#E9EDF3', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    return g;
  }

  /**
   * Poder Rellenar: las personas que faltan caminan desde la fila hasta los
   * coches de los huecos, y estos se van llenos. `state` = después de llenarse.
   */
  async fillRide(taken: { index: number; slot: number }[], before: GameState, state: GameState): Promise<void> {
    const shown = Math.min(this.spots.length, this.queueIds.length);
    const ids = new Set(taken.map((t) => this.queueIds[t.index]));
    let last = 0;
    taken.forEach(({ index, slot }, k) => {
      const id = this.queueIds[index];
      const person = this.persons.get(id);
      if (!person || index >= shown) return;
      this.persons.delete(id);
      last = Math.min(k * 45, 1400);
      this.walkTo(person, this.spots[index], this.bayCenter(slot), 560, last);
    });
    this.queueIds = this.queueIds.filter((id) => !ids.has(id));
    this.renderQueue(state, false);
    await new Promise<void>((r) => setTimeout(r, (last + 560) / this.rate));
    before.slots.forEach((p, i) => {
      if (!p) return;
      this.seat(p.vehicle.id, VEHICLES[p.vehicle.kind].capacity);
      this.depart(p.vehicle.id, i, 150 + i * 90);
    });
    await new Promise<void>((r) => setTimeout(r, 500 / this.rate));
    this.updateSeats(state);
  }

  /** Una persona camina hasta un vehículo y sube (se achica y desaparece). */
  private walkTo(person: SVGGElement, from: QueueSpot, to: Pt, ms: number, delay = 0): void {
    const ps = LAYOUT.personScale;
    const angle = heading(to.x - from.x, to.y - from.y);
    void this.animate(person, [
      { x: from.x, y: from.y, angle: from.angle, sx: ps, sy: ps, opacity: 1 },
      { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, angle, sx: ps, sy: ps, opacity: 1, offset: 0.55 },
      { x: to.x, y: to.y, angle, sx: 0.5, sy: 0.5, opacity: 0 },
    ], ms, { easing: 'ease-in', delay }).then(() => person.remove());
  }

  private renderQueue(state: GameState, instant: boolean): void {
    const shown = Math.min(this.spots.length, state.queue.length);
    const ps = LAYOUT.personScale;
    const visible = new Set(this.queueIds.slice(0, shown));
    const fog = this.fog && !state.revealed;
    this.mist.style.display = fog ? '' : 'none';
    for (let i = 0; i < shown; i++) {
      const id = this.queueIds[i];
      const spot = this.spots[i];
      const pose = { x: spot.x, y: spot.y, angle: spot.angle, sx: ps, sy: ps };
      const look = fog && i >= FOG_VISIBLE ? MYSTERY : state.queue[i];
      let g = this.persons.get(id);
      if (!g) {
        g = svg('g', { class: 'person' });
        g.appendChild(personArt(look));
        this.people.appendChild(g);
        this.persons.set(id, g);
        place(g, pose, true);
        // Los nuevos aparecen suavemente al final de la fila, junto a la puerta.
        if (!instant) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      } else {
        place(g, pose, instant);
        if (this.personLook.get(id) !== look) {
          // Sale de la niebla: se ve su color.
          const art = personArt(look);
          g.firstElementChild!.replaceWith(art);
          if (!instant) art.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 400 });
        }
      }
      this.personLook.set(id, look);
      g.classList.toggle('fogged', look === MYSTERY);
    }
    for (const [id, g] of this.persons) {
      if (!visible.has(id)) {
        g.remove();
        this.persons.delete(id);
        this.personLook.delete(id);
      }
    }
    const rest = state.queue.length - shown;
    this.tail.text.textContent = `+${rest}`;
    this.tail.g.style.display = rest > 0 ? '' : 'none';
  }

  /**
   * Vehículo bloqueado: avanza hasta donde choca, rebota y vuelve.
   * El que estorba se sacude.
   */
  async bump(v: Vehicle, blockerId: string | null, state: GameState): Promise<void> {
    const el = this.vehicles.get(v.id);
    if (!el) return;
    if (blockerId) {
      const route = this.lotRoute(v, state);
      if (route.turned) return this.bumpAlong(el, route.points, blockerId);
    }
    const [dx, dy] = DIRS[v.dir];
    const step = this.cell * Math.hypot(dx, dy);
    const k = freeSteps(new Occupancy(state.cols, state.rows, state.lot, state.obstacles), v);
    const n = VEHICLES[v.kind].length;
    const half = (ART_SIZE[v.kind].l * this.vscale) / 2;
    const frontGap = half - ((n - 1) / 2) * step;
    // Sin vehículo delante (no hay hueco libre): solo un amago corto.
    const d = blockerId ? Math.max(3, (k + 1) * step - this.cell * 0.4 - frontGap) : 6;
    const local = d / this.vscale;
    const duration = 260 + d * 3.2;
    const hit = (duration * 0.55) / this.rate;
    const anim = el.art.animate(
      [
        { transform: 'translate(0,0)', easing: 'ease-in' },
        { transform: `translate(0,${-local}px)`, offset: 0.55, easing: 'ease-out' },
        { transform: `translate(0,${-local + 4 / this.vscale}px)`, offset: 0.68, easing: 'ease-in-out' },
        { transform: 'translate(0,0)' },
      ],
      { duration },
    );
    anim.playbackRate = this.rate;
    this.anims.add(anim);
    const blocker = blockerId ? (this.vehicles.get(blockerId)?.art ?? this.obstacleEls.get(blockerId)) : undefined;
    if (blocker) {
      const shake = blocker.animate(
        [{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }],
        { duration: 240, delay: hit },
      );
      this.anims.add(shake);
    }
    await new Promise<void>((r) => setTimeout(r, hit));
    void anim.finished.finally(() => this.anims.delete(anim));
  }

  /** Choque tras un desvío: recorre el camino hasta donde choca y vuelve marcha atrás. */
  private async bumpAlong(el: VehicleEl, points: Pt[], blockerId: string): Promise<void> {
    const path = smoothPath(points, 12, 3);
    const go = this.along(path, this.vscale, this.vscale);
    const back = this.along([...path].reverse(), this.vscale, this.vscale, true);
    const start = this.lotPose(el.v);
    go[0].angle = start.angle + Math.round((go[1].angle - start.angle) / 360) * 360;
    const angles = unwrap([...go, ...back].map((f) => f.angle));
    const frames = [...go.map((f) => ({ ...f, offset: f.offset * 0.5 })), ...back.map((f) => ({ ...f, offset: 0.5 + f.offset * 0.5 }))];
    frames.forEach((f, i) => (f.angle = angles[i]));
    frames[frames.length - 1].angle = go[0].angle;
    const length = pathLength(path);
    const duration = Math.min(2200, 500 + length * 5);
    const done = this.animate(el.g, frames, duration, { easing: 'ease-in-out' });
    const hit = (duration * 0.5) / this.rate;
    const blocker = this.vehicles.get(blockerId)?.art ?? this.obstacleEls.get(blockerId);
    blocker?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }], { duration: 240, delay: hit });
    await new Promise<void>((r) => setTimeout(r, hit));
    void done.then(() => place(el.g, this.lotPose(el.v), true));
  }

  /** Resalta un vehículo (pista). */
  highlight(vehicleId: string): void {
    const el = this.vehicles.get(vehicleId);
    el?.halo.animate([{ opacity: 0 }, { opacity: 0.95 }, { opacity: 0 }], { duration: 700, iterations: 3 });
  }

  /** ¿Qué vehículo del aparcamiento está bajo el dedo? El más cercano a su eje. */
  vehicleAt(clientX: number, clientY: number, state: GameState): string | null {
    const ctm = this.root.getScreenCTM();
    if (!ctm) return null;
    const pt = this.root.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    let best: { id: string; d: number } | null = null;
    for (const v of state.lot) {
      const pose = this.lotPose(v);
      const half = (ART_SIZE[v.kind].l * this.vscale) / 2;
      const a = (pose.angle * Math.PI) / 180;
      const ux = Math.sin(a);
      const uy = -Math.cos(a);
      const t = Math.max(-half, Math.min(half, (p.x - pose.x) * ux + (p.y - pose.y) * uy));
      const d = Math.hypot(p.x - (pose.x + ux * t), p.y - (pose.y + uy * t)) - (ART_SIZE[v.kind].w * this.vscale) / 2;
      if (d < this.cell * 0.45 && (!best || d < best.d)) best = { id: v.id, d };
    }
    return best?.id ?? null;
  }
}

/**
 * Sitios de la fila, empezando por la primera persona (frente a los huecos,
 * mirando al aparcamiento). Sube en vertical y luego zigzaguea hasta la puerta.
 */
function queueSpots(): QueueSpot[] {
  const pts: Pt[] = [];
  const line = (x: number, y: number) => {
    const from = pts[pts.length - 1] ?? { x, y };
    const n = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y)));
    for (let i = pts.length ? 1 : 0; i <= n; i++) pts.push({ x: from.x + ((x - from.x) * i) / n, y: from.y + ((y - from.y) * i) / n });
  };
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    const n = Math.ceil((Math.abs(a1 - a0) * r * Math.PI) / 180);
    for (let i = 1; i <= n; i++) {
      const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
      pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  };
  const { queueHead: h, door } = LAYOUT;
  const L = 32;
  const R = 358;
  line(h.x, h.y);
  line(h.x, 152);
  arc(h.x + 12, 152, 12, 180, 270);
  line(R, 140);
  arc(R, 129, 11, 90, -90);
  line(L, 118);
  arc(L, 107, 11, 90, 270);
  line(R, 96);
  arc(R, 85, 11, 90, -90);
  line(L, 74);
  line(door.x, door.y + 8);
  const out = spaced(pts, LAYOUT.personGap);
  return out.map((p, i) => {
    // Cada persona mira hacia donde avanza la fila (hacia la anterior).
    const prev = i === 0 ? { x: p.x, y: p.y + 10 } : out[i - 1];
    return { x: p.x, y: p.y, angle: heading(prev.x - p.x, prev.y - p.y) };
  });
}

/** Persona de la fila: de su color, bombero (casco), médico (cruz) o gris si hay niebla. */
function personArt(look: string): SVGGElement {
  if (look === MYSTERY) return drawPerson(MYSTERY);
  const g = drawPerson(HEX.get(look) ?? '#999');
  // Médicos: cruz roja en la cabeza. Bomberos: casco con franja naranja.
  headMark(g, 0, -1.5, 3.5, look);
  return g;
}
