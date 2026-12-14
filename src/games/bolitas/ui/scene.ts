import { svg } from '../../../ui/svg';
import { ballHidden, isComplete, isOpen } from '../logic/rules';
import type { Tube } from '../logic/types';
import { ballHex, ballName, drawBall, drawLock, mix, sparkle } from './art';
import { ballCenter, hoverCenter, measure, type Layout } from './layout';

export interface Point {
  x: number;
  y: number;
}

export interface SceneView {
  tubes: readonly Tube[];
  capacity: number;
  /** Tubo con la bolita de arriba levantada. */
  lift: number | null;
  /** No dibujar la bolita flotante: la está moviendo un vuelo. */
  hideLift: boolean;
  /** No dibujar la bolita de arriba de este tubo: va en el vuelo. */
  hideTop: number | null;
  /** Destinos válidos, en verde. Solo con la Guía activa. */
  targets: readonly number[];
  hint: number | null;
  /** Tubo que acaba de llenarse: las bolitas dan un saltito. */
  hop: number | null;
  /** Candado que se sacude. */
  shake: number | null;
  /** Se señalan las bolitas de este color (la llave de un candado). */
  key: number | null;
}

/**
 * Escena de Bolitas: pared, lámpara, estantes y tubos.
 * Solo dibuja. Las reglas están en logic/.
 */
export class Scene {
  readonly root: SVGSVGElement;
  private view: SceneView | null = null;
  private width = 370;
  private height = 640;
  private layout: Layout = measure(370, 640, 5, 4);
  private anchors = new Map<string, Point>();
  private slideNext = false;
  private paintedTubes = 0;

  constructor() {
    this.root = svg('svg', { class: 'scene bol-scene', role: 'img' });
  }

  /** Ajusta el dibujo al hueco real de la pantalla. */
  resize(width: number, height: number): void {
    if (!this.view) return;
    const nextW = Math.max(280, Math.round(width));
    const nextH = Math.max(360, Math.round(height));
    if (nextW === this.width && nextH === this.height && this.root.childNodes.length) return;
    this.width = nextW;
    this.height = nextH;
    this.paint();
  }

  show(view: SceneView, width?: number, height?: number): void {
    this.view = view;
    if (width && height) {
      this.width = Math.max(280, Math.round(width));
      this.height = Math.max(360, Math.round(height));
    }
    this.paint();
  }

  /** La próxima vez que se dibuje, las bolitas se deslizan desde donde estaban (Tubo extra). */
  armSlide(): void {
    this.slideNext = true;
  }

  slotPose(index: number, slot: number): Point {
    return ballCenter(this.layout.boxes[index], this.layout.ball, slot);
  }

  hoverPose(index: number): Point {
    return hoverCenter(this.layout.boxes[index], this.layout.ball);
  }

  /**
   * Lleva una bolita de un punto a otro, por encima de los tubos.
   * Con `drop`, baja al final. Con `shake`, niega de lado a lado al llegar.
   *
   * El viaje va en el atributo SVG `transform`, no en una animación CSS:
   * Safari a menudo no mueve un grupo SVG si el desplazamiento es de CSS.
   * Aunque el teléfono pida menos movimiento, el camino se sigue viendo,
   * solo un poco más corto.
   */
  async glide(opts: { color: number; hidden?: boolean; from: Point; to: Point; over?: Point; drop?: boolean; shake?: boolean }): Promise<void> {
    const gentle = reduced();
    const pace = (ms: number) => (gentle ? Math.max(90, Math.round(ms * 0.6)) : ms);
    const r = this.layout.ball / 2;
    const layer = svg('g', { class: 'bol-flyer' }, this.root);
    svg('circle', { cx: 0, cy: 0, r: r + 8, fill: ballHex(opts.color), 'fill-opacity': 0.16 }, layer);
    drawBall(layer, 0, 0, r, opts.color, opts.hidden);
    const place = (p: Point, dx = 0) => layer.setAttribute('transform', `translate(${(p.x + dx).toFixed(2)} ${p.y.toFixed(2)})`);
    const above = opts.over ?? (opts.drop ? { x: opts.to.x, y: opts.from.y } : opts.to);
    const laneY = Math.min(opts.from.y, above.y);
    const corner = { x: opts.from.x, y: laneY };
    const across = { x: above.x, y: laneY };
    place(opts.from);
    await slide(opts.from, corner, pace(320), easeOut);
    const dx = Math.abs(across.x - corner.x);
    await slide(corner, across, pace(Math.max(160, Math.min(320, 120 + dx * 0.5))), easeInOut);
    await slide(across, above, pace(120), easeOut);
    if (opts.shake) await wobble(place, above, pace(380));
    if (opts.drop) await slide(above, opts.to, pace(200), easeIn);
    layer.remove();

    function slide(from: Point, to: Point, duration: number, ease: (t: number) => number): Promise<void> {
      if (Math.hypot(to.x - from.x, to.y - from.y) <= 1.5) {
        place(to);
        return Promise.resolve();
      }
      return run(duration, (t) => {
        const e = ease(t);
        place({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      });
    }
  }

  tubeAt(target: EventTarget | null): number {
    const node = target instanceof Element ? target.closest('[data-tube]') : null;
    if (!node) return -1;
    const index = Number((node as HTMLElement).dataset.tube);
    return Number.isInteger(index) ? index : -1;
  }

  private paint(): void {
    const view = this.view;
    if (!view) return;
    const reduce = reduced();
    const slide = this.slideNext;
    const previous = this.anchors;
    const oldCount = this.paintedTubes;
    this.anchors = new Map();
    this.slideNext = false;
    this.layout = measure(this.width, this.height, view.tubes.length, view.capacity);
    this.root.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);
    this.root.replaceChildren();
    const defs = svg('defs', {}, this.root);
    const wall = svg('linearGradient', { id: 'bol-wall', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    svg('stop', { offset: 0, 'stop-color': '#35435A' }, wall);
    svg('stop', { offset: 1, 'stop-color': '#27303F' }, wall);
    const cone = svg('linearGradient', { id: 'bol-cone', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    svg('stop', { offset: 0, 'stop-color': '#FFE9A8', 'stop-opacity': 0.2 }, cone);
    svg('stop', { offset: 1, 'stop-color': '#FFE9A8', 'stop-opacity': 0 }, cone);
    const g = svg('g', {}, this.root);
    svg('rect', { width: this.width, height: this.height, fill: 'url(#bol-wall)' }, g);
    for (const [x, y, r] of blobs(this.width, this.height)) {
      svg('circle', { cx: x, cy: y, r, fill: '#fff', 'fill-opacity': 0.035 }, g);
    }
    lamp(g, this.width);
    for (const y of this.layout.shelves) shelf(g, y, this.width);
    view.tubes.forEach((tube, index) => this.tube(g, view, index, tube, reduce, slide, previous, oldCount));
    this.paintedTubes = view.tubes.length;
  }

  private tube(
    g: SVGElement,
    view: SceneView,
    index: number,
    tube: Tube,
    reduce: boolean,
    slide: boolean,
    previous: Map<string, Point>,
    oldCount: number,
  ): void {
    const box = this.layout.boxes[index];
    const { ball, pad } = this.layout;
    const r = ball / 2;
    const done = isComplete(tube, view.capacity);
    const open = isOpen(view.tubes, index, view.capacity);
    const locked = tube.lock !== null && !open;
    const target = view.targets.includes(index);
    const lifted = view.lift === index;
    const group = svg('g', { 'data-tube': index, role: 'button', 'aria-label': label(tube, index, view.capacity, locked) }, g);
    if (slide && index >= oldCount) {
      group.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    }
    const path = `M${box.x} ${box.y} V${box.y + box.h - box.w / 2} A${box.w / 2} ${box.w / 2} 0 0 0 ${box.x + box.w} ${box.y + box.h - box.w / 2} V${box.y}`;
    svg('path', { d: `${path}Z`, fill: '#000', 'fill-opacity': 0.22, transform: 'translate(3 4)' }, group);
    svg('path', { d: `${path}Z`, fill: locked ? '#9AA3B2' : '#fff', 'fill-opacity': locked ? 0.16 : 0.09 }, group);
    const stroke = done ? ballHex(tube.balls[0]) : target ? '#8FE3B0' : '#fff';
    if (target) svg('path', { d: path, fill: 'none', stroke: '#8FE3B0', 'stroke-opacity': 0.28, 'stroke-width': 9, 'stroke-linecap': 'round' }, group);
    svg('path', {
      d: path, fill: 'none', stroke, 'stroke-linecap': 'round',
      'stroke-opacity': done || target ? 0.95 : 0.42,
      'stroke-width': done || target || view.hint === index ? 3 : 2.5,
      class: view.hint === index ? 'bol-hint' : '',
    }, group);
    svg('rect', { x: box.x + pad + 1, y: box.y + 10, width: 3, height: Math.max(8, box.h - box.w - 8), rx: 1.5, fill: '#fff', 'fill-opacity': 0.13 }, group);
    if (!locked && !done) svg('rect', { x: box.x - 3, y: box.y - 4, width: box.w + 6, height: 7, rx: 3.5, fill: '#fff', 'fill-opacity': 0.22 }, group);
    // Zona de toque, también por encima de la boca (la bolita levantada y el candado).
    svg('rect', { x: box.x, y: box.y - 46, width: box.w, height: box.h + 50, fill: 'transparent' }, group);

    tube.balls.forEach((color, slot) => {
      const top = slot === tube.balls.length - 1;
      if ((lifted || view.hideTop === index) && top) return;
      const at = ballCenter(box, ball, slot);
      this.anchors.set(`${index}:${slot}`, at);
      const hidden = ballHidden(tube, slot);
      const piece = drawBall(group, at.x, at.y, r, color, hidden);
      if (locked) piece.setAttribute('opacity', '0.62');
      if (view.key !== null && color === view.key && !hidden) piece.setAttribute('class', 'bol-ball bol-key');
      if (view.hop === index && !reduce) piece.style.animationDelay = `${slot * 0.07}s`;
      if (view.hop === index) piece.classList.add('bol-hop');
      const was = previous.get(`${index}:${slot}`);
      if (slide && was && (was.x !== at.x || was.y !== at.y)) {
        const ox = was.x - at.x;
        const oy = was.y - at.y;
        const ms = reduce ? 180 : 280;
        run(ms, (t) => {
          const e = easeOut(t);
          piece.setAttribute('transform', `translate(${(ox * (1 - e)).toFixed(2)} ${(oy * (1 - e)).toFixed(2)})`);
        }).then(() => piece.removeAttribute('transform'));
      }
    });

    if (lifted && !view.hideLift && tube.balls.length) {
      const color = tube.balls[tube.balls.length - 1];
      const { x: cx, y: cy } = hoverCenter(box, ball);
      svg('ellipse', { cx, cy: box.y + 4, rx: r * 0.7, ry: 3, fill: '#000', 'fill-opacity': 0.25 }, group);
      svg('circle', { cx, cy, r: r + 9, fill: ballHex(color), 'fill-opacity': 0.18 }, group);
      svg('circle', { cx, cy, r: r + 4.5, fill: ballHex(color), 'fill-opacity': 0.22 }, group);
      drawBall(group, cx, cy, r, color);
    }

    if (locked && tube.lock !== null) {
      const hex = ballHex(tube.lock);
      const plate = svg('g', { class: view.shake === index ? 'bol-lock shake' : 'bol-lock' }, group);
      svg('rect', {
        x: box.x - 4, y: box.y - 22, width: box.w + 8, height: 28, rx: 9,
        fill: hex, stroke: mix(hex, 0.4, 'k'), 'stroke-width': 1.6,
      }, plate);
      svg('rect', { x: box.x - 4, y: box.y - 22, width: box.w + 8, height: 8, rx: 4, fill: '#fff', 'fill-opacity': 0.34 }, plate);
      drawLock(plate, box.x + box.w / 2, box.y - 8);
    }

    if (done && !locked) {
      const hex = ballHex(tube.balls[0]);
      svg('rect', {
        x: box.x - 4, y: box.y - 9, width: box.w + 8, height: 10, rx: 5,
        fill: hex, stroke: mix(hex, 0.3, 'k'), 'stroke-width': 1.3,
      }, group);
      sparkle(group, box.x + box.w + 3, box.y - 14, 7, 0.9);
      sparkle(group, box.x - 4, box.y + 16, 4.5, 0.7);
    }
  }
}

function reduced(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Un tramo del viaje. No usa animaciones CSS: Safari no siempre las aplica a un grupo SVG. */
function run(duration: number, frame: (t: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      frame(t);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

/** Vaivén de «no»: dos idas y vueltas, más corto si el teléfono pide menos movimiento. */
function wobble(place: (p: Point, dx?: number) => void, at: Point, duration: number): Promise<void> {
  return run(duration, (t) => {
    const swing = Math.sin(t * Math.PI * 4) * 11 * (1 - t * 0.25);
    place(at, swing);
  });
}

function label(tube: Tube, index: number, capacity: number, locked: boolean): string {
  const place = `Tubo ${index + 1}`;
  if (locked && tube.lock !== null) return `${place}, cerrado con el candado ${ballName(tube.lock)}`;
  if (!tube.balls.length) return `${place}, vacío`;
  if (isComplete(tube, capacity)) return `${place}, completo de ${ballName(tube.balls[0])}`;
  if (tube.covered) return `${place}, tapado, arriba ${ballName(tube.balls[tube.balls.length - 1])}`;
  return `${place}, ${tube.balls.map(ballName).join(', ')}`;
}

function lamp(g: SVGElement, width: number): void {
  const x = width / 2;
  svg('path', { d: `M${x} 0 V34`, stroke: '#1b1f26', 'stroke-width': 2.5 }, g);
  svg('path', { d: `M${x - 24} 52 L${x - 9} 32 H${x + 9} L${x + 24} 52Z`, fill: '#F2CF4A' }, g);
  svg('path', { d: `M${x - 24} 52 L${x - 110} 250 H${x + 110} L${x + 24} 52Z`, fill: 'url(#bol-cone)' }, g);
}

function shelf(g: SVGElement, y: number, width: number): void {
  svg('rect', { x: 12, y: y + 3, width: width - 24, height: 20, rx: 8, fill: '#000', 'fill-opacity': 0.25 }, g);
  svg('rect', { x: 12, y, width: width - 24, height: 20, rx: 8, fill: '#8A6A5C' }, g);
  svg('rect', { x: 12, y, width: width - 24, height: 5, rx: 2.5, fill: '#A98776' }, g);
}

function blobs(width: number, height: number): [number, number, number][] {
  return [
    [width * 0.12, height * 0.08, 26],
    [width * 0.88, height * 0.16, 34],
    [width * 0.2, height * 0.42, 18],
    [width * 0.84, height * 0.55, 22],
    [width * 0.1, height * 0.78, 28],
    [width * 0.9, height * 0.86, 18],
  ];
}
