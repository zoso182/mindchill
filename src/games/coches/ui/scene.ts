import { COLORS, VEHICLES, type ColorId } from '../config';
import { cellsOf } from '../logic/grid';
import { DIRS, type GameState, type Vehicle } from '../logic/types';
import type { GeneratedLevel } from '../logic/generator';
import { ART_SIZE, drawPerson, drawVehicle } from './art';
import { DAY, drawCity, NIGHT, SCENE, type Theme } from './background';
import { place, svg, wait, type Pose } from './svg';

const HEX = new Map<string, string>(COLORS.map((c) => [c.id, c.hex]));
const ANGLE: Record<string, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };

const BAY = { w: 22, h: 50, gap: 10, tilt: 18, cy: 280, scale: 0.5 };
const PERSON_GAP = 13;

interface VehicleEl {
  g: SVGGElement;
  art: SVGGElement;
  halo: SVGRectElement;
  departing?: boolean;
}

/**
 * Dibuja una partida y la anima. No conoce las reglas: recibe estados
 * (GameState) y mueve cada pieza a su sitio.
 */
export class Scene {
  readonly root: SVGSVGElement;
  private bg = svg('g');
  private bays = svg('g');
  private lotLayer = svg('g');
  private people = svg('g');
  private top = svg('g');
  private badges: SVGTextElement[] = [];
  private tailLabel!: SVGTextElement;
  private vehicles = new Map<string, VehicleEl>();
  private persons = new Map<number, SVGGElement>();
  private path: { x: number; y: number; angle: number }[] = [];
  private theme: Theme = DAY;
  private cell = 20;
  private origin = { x: 0, y: 0 };
  private totalQueue = 0;
  private visible = 40;
  private lastBayOfColor = new Map<ColorId, number>();
  private slotsCount = 6;

  constructor() {
    this.root = svg('svg', { viewBox: `0 0 ${SCENE.width} ${SCENE.height}`, class: 'scene', preserveAspectRatio: 'xMidYMid meet' });
    this.root.append(this.bg, this.bays, this.people, this.lotLayer, this.top);
  }

  /** Prepara la escena para un nivel nuevo. */
  load(gen: GeneratedLevel, state: GameState): void {
    const { level, difficulty } = gen;
    this.theme = gen.night ? NIGHT : DAY;
    for (const layer of [this.bg, this.bays, this.lotLayer, this.people, this.top]) layer.replaceChildren();
    this.vehicles.clear();
    this.persons.clear();
    this.lastBayOfColor.clear();
    this.totalQueue = level.queue.length;
    this.slotsCount = level.slots;

    drawCity(this.bg, this.theme);
    const { lot } = SCENE;
    svg('rect', { x: lot.x, y: lot.y, width: lot.w, height: lot.h, rx: 18, fill: this.theme.lot, stroke: this.theme.lotEdge, 'stroke-width': 2 }, this.bg);

    const innerW = lot.w - lot.pad * 2;
    const innerH = lot.h - lot.pad * 2;
    this.cell = Math.min(innerW / level.cols, innerH / level.rows);
    this.origin = {
      x: lot.x + lot.pad + (innerW - this.cell * level.cols) / 2,
      y: lot.y + lot.pad + (innerH - this.cell * level.rows) / 2,
    };
    svg('rect', {
      x: this.origin.x,
      y: this.origin.y,
      width: this.cell * level.cols,
      height: this.cell * level.rows,
      rx: 8,
      fill: 'none',
      stroke: this.theme.lotLine,
      'stroke-width': 1,
      'stroke-dasharray': '4 4',
    }, this.bg);

    this.badges = [];
    for (let i = 0; i < level.slots; i++) {
      const { x, y } = this.bayCenter(i);
      svg('rect', {
        x: -BAY.w / 2,
        y: -BAY.h / 2,
        width: BAY.w,
        height: BAY.h,
        rx: 5,
        fill: 'none',
        stroke: this.theme.bay,
        'stroke-width': 1.6,
        'stroke-dasharray': '4 3',
        transform: `translate(${x} ${y}) rotate(${BAY.tilt})`,
      }, this.bays);
      const badge = svg('text', { x: x + 8, y: y + BAY.h / 2 + 10, class: 'badge', fill: this.theme.label, 'text-anchor': 'middle' }, this.top);
      this.badges.push(badge);
    }

    this.visible = difficulty.visibleQueue;
    this.path = queuePath(this.visible);
    this.tailLabel = svg('text', { class: 'tail', fill: this.theme.label }, this.top);

    this.render(state, true);
  }

  private bayCenter(i: number): { x: number; y: number } {
    const step = BAY.w + BAY.gap;
    const total = this.slotsCount * step - BAY.gap;
    return { x: (SCENE.width - total) / 2 + BAY.w / 2 + i * step, y: BAY.cy };
  }

  private lotPose(v: Vehicle): Pose {
    const cells = cellsOf(v);
    const [fx, fy] = cells[0];
    const [bx, by] = cells[cells.length - 1];
    const [dx, dy] = DIRS[v.dir];
    const diag = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
    const len = (cells.length - 1) * this.cell * diag + this.cell * 0.84;
    const width = this.cell * 0.74;
    const size = ART_SIZE[v.kind];
    return {
      x: this.origin.x + ((fx + bx) / 2 + 0.5) * this.cell,
      y: this.origin.y + ((fy + by) / 2 + 0.5) * this.cell,
      angle: ANGLE[v.dir],
      sx: width / size.w,
      sy: len / size.l,
    };
  }

  private bayPose(i: number): Pose {
    const { x, y } = this.bayCenter(i);
    return { x, y, angle: BAY.tilt, sx: BAY.scale, sy: BAY.scale };
  }

  private ensureVehicle(v: Vehicle, pose: Pose): VehicleEl {
    let el = this.vehicles.get(v.id);
    if (!el) {
      const g = svg('g', { class: 'vehicle', 'data-id': v.id });
      const { art, halo } = drawVehicle(v.kind, HEX.get(v.color) ?? '#999');
      g.appendChild(art);
      this.lotLayer.appendChild(g);
      el = { g, art, halo };
      this.vehicles.set(v.id, el);
      place(g, pose, true);
    }
    return el;
  }

  /** Coloca todas las piezas según el estado. */
  render(state: GameState, instant = false): void {
    const present = new Set<string>();
    for (const v of state.lot) {
      const pose = this.lotPose(v);
      const el = this.ensureVehicle(v, pose);
      el.departing = false;
      if (el.g.parentNode !== this.lotLayer) this.lotLayer.appendChild(el.g);
      place(el.g, pose, instant);
      present.add(v.id);
    }
    state.slots.forEach((p, i) => {
      const badge = this.badges[i];
      if (!p) {
        badge.textContent = '';
        return;
      }
      const pose = this.bayPose(i);
      const el = this.ensureVehicle(p.vehicle, pose);
      el.departing = false;
      if (el.g.parentNode !== this.top) this.top.insertBefore(el.g, this.top.firstChild);
      place(el.g, pose, instant);
      present.add(p.vehicle.id);
      badge.textContent = `${p.filled}/${VEHICLES[p.vehicle.kind].capacity}`;
      this.lastBayOfColor.set(p.vehicle.color, i);
    });
    for (const [id, el] of this.vehicles) {
      if (present.has(id) || el.departing) continue;
      this.depart(id, el, instant);
    }
    this.renderPeople(state, instant);
  }

  private depart(id: string, el: VehicleEl, instant: boolean) {
    el.departing = true;
    if (instant) {
      el.g.remove();
      this.vehicles.delete(id);
      return;
    }
    el.g.classList.add('leaving');
    place(el.g, { x: SCENE.width + 60, y: SCENE.streetTop + 14, angle: 90, sx: BAY.scale, sy: BAY.scale });
    setTimeout(() => {
      if (this.vehicles.get(id) === el && el.departing) {
        el.g.remove();
        this.vehicles.delete(id);
      }
    }, 650);
  }

  private renderPeople(state: GameState, instant: boolean) {
    const boarded = this.totalQueue - state.queue.length;
    const shown = Math.min(this.path.length, state.queue.length);
    for (const [id, g] of this.persons) {
      if (id >= boarded) continue;
      this.persons.delete(id);
      if (instant) {
        g.remove();
        continue;
      }
      const color = g.dataset.color as ColorId;
      const bay = this.lastBayOfColor.get(color) ?? 0;
      const { x, y } = this.bayCenter(bay);
      g.classList.add('boarding');
      place(g, { x, y, angle: 0, sx: 0.3, sy: 0.3 });
      setTimeout(() => g.remove(), 260);
    }
    for (let i = 0; i < shown; i++) {
      const id = boarded + i;
      const p = this.path[i];
      const pose = { x: p.x, y: p.y, angle: p.angle };
      let g = this.persons.get(id);
      if (!g) {
        const color = state.queue[i];
        g = svg('g', { class: 'person' });
        g.dataset.color = color;
        g.appendChild(drawPerson(HEX.get(color) ?? '#999'));
        this.people.appendChild(g);
        this.persons.set(id, g);
        place(g, pose, true);
        if (!instant) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      } else {
        place(g, pose, instant);
      }
    }
    for (const [id, g] of this.persons) {
      if (id >= boarded + shown) {
        g.remove();
        this.persons.delete(id);
      }
    }
    const rest = state.queue.length - shown;
    const last = this.path[Math.max(0, shown - 1)];
    this.tailLabel.textContent = rest > 0 ? `+${rest}` : '';
    if (last) {
      this.tailLabel.setAttribute('x', String(Math.min(last.x + 12, SCENE.width - 22)));
      this.tailLabel.setAttribute('y', String(last.y - 10));
    }
  }

  /** Primera parte de la salida: el vehículo avanza recto hasta dejar el aparcamiento. */
  async driveOut(v: Vehicle): Promise<void> {
    const el = this.vehicles.get(v.id);
    if (!el) return;
    this.top.appendChild(el.g);
    const start = this.lotPose(v);
    const [dx, dy] = DIRS[v.dir];
    const norm = Math.hypot(dx, dy);
    const { lot } = SCENE;
    let t = 0;
    const step = 6;
    while (t < 900) {
      const x = start.x + (dx / norm) * t;
      const y = start.y + (dy / norm) * t;
      if (x < lot.x - 10 || x > lot.x + lot.w + 10 || y < lot.y - 10 || y > lot.y + lot.h + 10) break;
      t += step;
    }
    el.g.classList.add('driving');
    place(el.g, { ...start, x: start.x + (dx / norm) * t, y: start.y + (dy / norm) * t });
    await wait(Math.min(260, 90 + t * 0.6));
    el.g.classList.remove('driving');
  }

  /** Amago: el vehículo bloqueado avanza un poco y vuelve; el que bloquea tiembla. */
  nudge(vehicleId: string, blockerId: string): void {
    const el = this.vehicles.get(vehicleId);
    const blocker = this.vehicles.get(blockerId);
    el?.art.animate(
      [{ transform: 'translate(0,0)' }, { transform: 'translate(0,-7px)' }, { transform: 'translate(0,0)' }],
      { duration: 260, easing: 'ease-out' },
    );
    blocker?.art.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }],
      { duration: 260, delay: 90 },
    );
  }

  /** Resalta un vehículo (pista). */
  highlight(vehicleId: string): void {
    const el = this.vehicles.get(vehicleId);
    el?.halo.animate([{ opacity: 0 }, { opacity: 0.95 }, { opacity: 0 }], { duration: 700, iterations: 3 });
  }

  /** ¿Qué vehículo del aparcamiento está bajo el dedo? (Con margen, para dedos grandes.) */
  vehicleAt(clientX: number, clientY: number, state: GameState): string | null {
    const pt = this.root.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = this.root.getScreenCTM();
    if (!ctm) return null;
    const p = pt.matrixTransform(ctm.inverse());
    let best: { id: string; d: number } | null = null;
    for (const v of state.lot) {
      for (const [cx, cy] of cellsOf(v)) {
        const x = this.origin.x + (cx + 0.5) * this.cell;
        const y = this.origin.y + (cy + 0.5) * this.cell;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < this.cell * 0.9 && (!best || d < best.d)) best = { id: v.id, d };
      }
    }
    return best?.id ?? null;
  }
}

/** Camino de la fila: zigzag con curvas, empezando junto a los huecos. */
function queuePath(count: number): { x: number; y: number; angle: number }[] {
  const pts: [number, number][] = [];
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
    for (let i = 0; i <= n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  };
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    const n = Math.ceil((Math.abs(a1 - a0) * r * Math.PI) / 180);
    for (let i = 0; i <= n; i++) {
      const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  const left = 30;
  const right = 360;
  const gapY = 26;
  let y = 216;
  let toRight = true;
  for (let row = 0; row < 6; row++) {
    if (toRight) line(left, y, right, y);
    else line(right, y, left, y);
    const cx = toRight ? right : left;
    if (toRight) arc(cx, y - gapY / 2, gapY / 2, 90, -90);
    else arc(cx, y - gapY / 2, gapY / 2, 90, 270);
    y -= gapY;
    toRight = !toRight;
  }
  const out: [number, number][] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length && out.length < count; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc >= PERSON_GAP) {
      out.push(pts[i]);
      acc = 0;
    }
  }
  return out.map(([x, y], i) => {
    const [tx, ty] = i === 0 ? [2 * x - out[1][0], 2 * y - out[1][1]] : out[i - 1];
    return { x, y, angle: (Math.atan2(ty - y, tx - x) * 180) / Math.PI + 90 };
  });
}
