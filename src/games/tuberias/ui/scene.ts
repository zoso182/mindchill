import { svg } from '../../../ui/svg';
import { ENVIRONMENTS, type EnvironmentId } from '../config';
import type { Flow } from '../logic/flow';
import { E, N, outlets, S, STEP, W, type Dir } from '../logic/pieces';
import type { Board, Level } from '../logic/types';
import { bridge, drawObject, el, pipe, WATER } from './art';
import { SCENERY, type Frame } from './scenery';

/** Ancho fijo de la escena; el alto se adapta a la pantalla. */
const SW = 370;
/** Alto de la pared de arriba (donde están las fuentes). */
const WALL = 134;
/** Espacio debajo del tablero para los destinos. */
const BOTTOM = 96;
const LETTERS: [Dir, string][] = [
  [1, 'N'],
  [2, 'E'],
  [4, 'S'],
  [8, 'W'],
];
const letters = (mask: number) => LETTERS.filter(([d]) => mask & d).map(([, l]) => l).join('');

/**
 * Escena de Tuberías: fondo del ambiente, tablero, piezas, agua, fuentes
 * y destinos. Solo dibuja; las reglas viven en logic/.
 */
export class Scene {
  readonly root: SVGSVGElement;
  private bg!: SVGGElement;
  private pieces!: SVGGElement;
  private marks!: SVGGElement;
  private ports!: SVGGElement;
  private cellGroups: SVGGElement[] = [];
  private cols = 0;
  private rows = 0;
  private cell = 66;
  private bx = 0;
  private by = WALL;
  private SH = 640;
  private env: EnvironmentId = 'jardin';
  private flow: Flow | null = null;
  private colors = 1;
  /** Margen a cada lado del tablero (más ancho si hay fuentes o destinos en los costados). */
  private side = 20;

  constructor() {
    this.root = svg('svg', { class: 'scene tub-scene', preserveAspectRatio: 'xMidYMid meet' });
  }

  /** Prepara un nivel. `ratio` = alto / ancho del espacio disponible. */
  load(level: Level, board: Board, flow: Flow, ratio: number): void {
    this.env = level.environment;
    this.cols = board.cols;
    this.rows = board.rows;
    this.colors = board.sources.length;
    this.SH = Math.round(Math.max(560, Math.min(900, SW * ratio)));
    const lateral = [...board.sources, ...board.drains].some((p) => !p.inside && (p.side === E || p.side === W));
    this.side = lateral ? 50 : 20;
    this.cell = Math.min((SW - 2 * this.side) / this.cols, (this.SH - WALL - BOTTOM) / this.rows, 66);
    this.bx = (SW - this.cols * this.cell) / 2;
    const hasTop = board.sources.some(p => !p.inside && p.side === N);
    const extra = Math.max(0, this.SH - 680);
    const minBy = hasTop ? Math.max(100, WALL - extra * 0.35) : WALL;
    this.by = Math.max(minBy, this.SH - BOTTOM - this.rows * this.cell);
    this.root.setAttribute('viewBox', `0 0 ${SW} ${this.SH}`);
    this.root.replaceChildren();
    const clip = svg('clipPath', { id: 'tub-clip' }, this.root);
    svg('rect', { width: SW, height: this.SH, rx: 24 }, clip);
    const all = el('g', { 'clip-path': 'url(#tub-clip)' }, this.root);
    this.bg = el('g', {}, all);
    this.ports = el('g', {}, all);
    const boardG = el('g', { transform: `translate(${this.bx} ${this.by})` }, all);
    this.pieces = el('g', {}, boardG);
    this.marks = el('g', { class: 'tub-marks' }, boardG);
    this.drawBackground();
    const sc = SCENERY[this.env];
    const tiles = el('g', {}, this.pieces);
    const c = this.cell;
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) svg('rect', { x: x * c + 2.5, y: y * c + 2.5, width: c - 5, height: c - 5, rx: c * 0.18, fill: sc.tile }, tiles);
    this.cellGroups = board.cells.map((_, i) => el('g', { transform: `translate(${(i % this.cols) * c + c / 2} ${Math.floor(i / this.cols) * c + c / 2})` }, this.pieces));
    this.flow = flow;
    board.cells.forEach((_, i) => this.drawCell(board, i));
    this.drawPorts(board, flow);
    this.drawMarks(board, flow);
  }

  private drawBackground(): void {
    const sc = SCENERY[this.env];
    const c = this.cell;
    const frame: Frame = { x: this.bx - 12, y: this.by - 12, w: this.cols * c + 24, h: this.rows * c + 24, r: 22 };
    sc.bg(this.bg, SW, this.SH, frame);
    if (sc.dim) svg('rect', { width: SW, height: frame.y + frame.h + 4, fill: `rgba(16,19,24,${sc.dim})` }, this.bg);
  }

  /** Dibuja una casilla tal como está ahora (pieza, agua y si está fija). */
  private drawCell(board: Board, i: number, waterDelay = -1): void {
    const g = this.cellGroups[i];
    g.replaceChildren();
    const cell = board.cells[i];
    const h = this.cell / 2;
    if (cell.kind === 'object') {
      drawObject(el('g', {}, g), cell.object, this.cell / 60, SCENERY[this.env].dirt);
      return;
    }
    if (cell.kind === 'port') {
      this.drawInsidePort(board, i, g, h);
      return;
    }
    const inner = el('g', { class: 'tub-piece' }, g);
    const water = this.flow?.water[i] ?? [null];
    if (cell.shape === 'puente') {
      bridge(inner, h, water[1], water[0]);
    } else {
      const l = letters(outlets(cell.shape, cell.rot));
      if (water[0] && waterDelay >= 0) {
        // El agua aparece encima de la pieza seca, con un pequeño retraso según lo lejos que está de la fuente.
        pipe(el('g', {}, inner), l, h, null);
        const wet = el('g', { class: 'tub-wet' }, inner);
        pipe(wet, l, h, water[0]);
        wet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: waterDelay, fill: 'backwards', easing: 'ease-out' });
      } else pipe(inner, l, h, water[0]);
    }
    if (cell.fixed) this.lockBadge(g, h);
  }

  private lockBadge(g: SVGGElement, h: number): void {
    const b = el('g', { transform: `translate(${h * 0.62} ${-h * 0.62}) scale(${h / 33})` }, g);
    svg('circle', { r: 9, fill: '#F39A4A' }, b);
    svg('path', { d: 'M-3.6 -1 v-2.2 a3.6 3.6 0 0 1 7.2 0 v2.2', fill: 'none', stroke: '#1e222a', 'stroke-width': 1.8 }, b);
    svg('rect', { x: -5, y: -1.4, width: 10, height: 7, rx: 1.6, fill: '#1e222a' }, b);
  }

  /** Tramo de tubería fija entre dos puntos (horizontal o vertical), con agua si la hay. */
  private stub(g: SVGGElement, x1: number, y1: number, x2: number, y2: number, color: string | null): void {
    const h = this.cell / 2;
    const d = `M${x1} ${y1} L${x2} ${y2}`;
    const vertical = x1 === x2;
    svg('path', { d, stroke: '#B9B6C3', 'stroke-width': h * 0.62 }, g);
    svg('path', { d, stroke: '#D4D2DB', 'stroke-width': h * 0.48, transform: vertical ? `translate(${-h * 0.04} 0)` : `translate(0 ${-h * 0.04})` }, g);
    if (color) svg('path', { d, stroke: WATER[color][0], 'stroke-width': h * 0.38 }, g);
  }

  /** Gotita del color de un destino (cuando hay varios colores). */
  private dropMark(g: SVGGElement, x: number, y: number, color: string, k = 1): void {
    if (this.colors <= 1) return;
    svg('path', { d: `M${x} ${y - 7 * k} C${x + 5 * k} ${y - k} ${x + 5 * k} ${y + 4 * k} ${x} ${y + 4 * k} C${x - 5 * k} ${y + 4 * k} ${x - 5 * k} ${y - k} ${x} ${y - 7 * k}Z`, fill: WATER[color][0], stroke: '#1B1F26', 'stroke-width': 1.2 * k }, g);
  }

  /** Fuente o destino dentro del tablero: ocupa su casilla y se une a la vecina por un tramo corto. */
  private drawInsidePort(board: Board, i: number, g: SVGGElement, h: number): void {
    const cell = board.cells[i];
    if (cell.kind !== 'port') return;
    const sc = SCENERY[this.env];
    const [dx, dy] = STEP[cell.side];
    const k = board.drains.findIndex((p) => p.inside && (p.y - STEP[p.side][1]) * board.cols + p.x - STEP[p.side][0] === i);
    const full = k >= 0 && !!this.flow?.filled[k];
    svg('rect', { x: -h + 4, y: -h + 4, width: 2 * h - 8, height: 2 * h - 8, rx: h * 0.4, fill: 'rgba(255,255,255,.08)' }, g);
    this.stub(g, dx * h * 0.2, dy * h * 0.2, dx * h, dy * h, cell.role === 'source' || full ? cell.color : null);
    const s = this.cell / 62;
    const art = el('g', { transform: `translate(${-dx * h * 0.12} ${-dy * h * 0.12 - h * 0.08})`, class: cell.role === 'drain' ? (full ? 'tub-drain full' : 'tub-drain') : '' }, g);
    if (cell.role === 'source') sc.src(art, s * 0.9, cell.color);
    else sc.dst(art, s, full, cell.color, true);
    if (cell.role === 'drain') this.dropMark(g, h * 0.62, h * 0.6, cell.color, 0.8);
  }

  /** Fuentes y destinos de los bordes, con su tramo de tubería hasta el tablero. */
  private drawPorts(board: Board, flow: Flow): void {
    this.ports.replaceChildren();
    const sc = SCENERY[this.env];
    const c = this.cell;
    const g = this.ports;
    const xr = this.bx + this.cols * c;
    const yb = this.by + this.rows * c;
    /** Centro del arte de un puerto lateral, fuera del marco. */
    const lateral = (p: { x: number; y: number; side: Dir }) => ({
      x0: p.side === W ? this.bx - 4 : xr + 4,
      x: p.side === W ? this.bx - 12 - (this.side - 12) / 2 : xr + 12 + (this.side - 12) / 2,
      y: this.by + (p.y + 0.5) * c,
    });
    // Puertos laterales: caben en el margen, fuera del marco.
    const sl = Math.min(0.56, c / 80);
    const slDrain = Math.min(0.8, c / 56);
    const many = board.sources.length > 1;
    const ss = Math.min(1, (c / 66) * (many ? 1.15 : 1.35));
    for (const p of board.sources) {
      if (p.inside) continue;
      if (p.side === N) {
        const x = this.bx + (p.x + 0.5) * c;
        this.stub(g, x, 78 + 26 * ss, x, this.by + 4, p.color);
        sc.src(el('g', { transform: `translate(${x} 78)` }, g), ss, p.color);
      } else {
        const l = lateral(p);
        this.stub(g, l.x, l.y, l.x0, l.y, p.color);
        sc.src(el('g', { transform: `translate(${l.x} ${l.y - 8 * sl})` }, g), sl, p.color);
      }
    }
    const bottom = board.drains.filter((p) => !p.inside && p.side === S);
    const compact = bottom.length > 1;
    const sd = compact ? Math.min(0.85, c / 62) : Math.min(1.05, c / 60);
    sc.front(g, SW, this.SH);
    if (sc.dim) svg('rect', { y: yb + 12, width: SW, height: this.SH - yb, fill: `rgba(16,19,24,${sc.dim})` }, g);
    board.drains.forEach((p, k) => {
      if (p.inside) return;
      const full = flow.filled[k];
      if (p.side === S) {
        const x = this.bx + (p.x + 0.5) * c;
        this.stub(g, x, yb - 4, x, yb + 26 * sd, p.color);
        sc.dst(el('g', { transform: `translate(${x} ${yb + 38 * sd})`, class: full ? 'tub-drain full' : 'tub-drain' }, g), sd, full, p.color, compact);
        // Con varios colores, una gotita indica de qué color es cada destino.
        this.dropMark(g, x, yb + 68 * sd, p.color);
      } else {
        const l = lateral(p);
        this.stub(g, l.x, l.y, l.x0, l.y, p.color);
        sc.dst(el('g', { transform: `translate(${l.x} ${l.y + 2})`, class: full ? 'tub-drain full' : 'tub-drain' }, g), slDrain, full, p.color, true);
        this.dropMark(g, l.x, l.y + 28 * slDrain, p.color, 0.9);
      }
    });
    sc.front2?.(g, SW, this.SH);
  }

  /** Goteos y bloqueos (triangulito de aviso). */
  private drawMarks(board: Board, flow: Flow): void {
    this.marks.replaceChildren();
    const c = this.cell;
    const h = c / 2;
    for (const leak of flow.leaks) {
      const [dx, dy] = STEP[leak.side];
      const x = (leak.x + 0.5) * c + dx * h;
      const y = (leak.y + 0.5) * c + dy * h;
      const g = el('g', { transform: `translate(${x} ${y})` }, this.marks);
      const [wc] = WATER[leak.color];
      const r = h * 0.11;
      const drop = (cy: number, k: number, delay: number) => {
        const d = svg('path', { d: `M0 ${cy - r * 1.8 * k} C${r * k} ${cy - r * 0.6 * k} ${r * k} ${cy + r * k} 0 ${cy + r * k} C${-r * k} ${cy + r * k} ${-r * k} ${cy - r * 0.6 * k} 0 ${cy - r * 1.8 * k}Z`, fill: wc, class: 'tub-drop' }, g);
        d.style.animationDelay = `${delay}ms`;
      };
      drop(h * 0.15, 1, 0);
      drop(h * 0.15, 0.8, 700);
    }
    for (const { cell } of flow.blocked) {
      const x = ((cell % board.cols) + 0.5) * c;
      const y = (Math.floor(cell / board.cols) + 0.5) * c;
      const g = el('g', { transform: `translate(${x} ${y})`, class: 'tub-warn' }, this.marks);
      svg('path', { d: `M0 ${-h * 0.4} L${h * 0.42} ${h * 0.32} L${-h * 0.42} ${h * 0.32}Z`, fill: '#F5C84C', stroke: '#F5C84C', 'stroke-width': h * 0.1, 'stroke-linejoin': 'round' }, g);
      svg('rect', { x: -h * 0.045, y: -h * 0.16, width: h * 0.09, height: h * 0.26, rx: 1.5, fill: '#5B3A2E' }, g);
      svg('circle', { cy: h * 0.2, r: h * 0.055, fill: '#5B3A2E' }, g);
    }
  }

  /**
   * Una pieza giró (`turns` cuartos de vuelta): se dibuja en su nueva posición
   * y se anima el giro desde la anterior.
   */
  turn(board: Board, cell: number, turns = 1): void {
    this.drawCell(board, cell);
    if (!turns) return;
    const piece = this.cellGroups[cell].querySelector('.tub-piece');
    piece?.animate([{ transform: `rotate(${-90 * turns}deg)` }, { transform: 'rotate(0deg)' }], { duration: 150 + 60 * (Math.abs(turns) - 1), easing: 'cubic-bezier(.3,1.4,.5,1)' });
  }

  /**
   * Nuevo estado del agua: redibuja lo que cambió; el agua nueva avanza desde la fuente.
   * `skip`: la pieza que se gira (la dibuja `turn`, después de esto).
   */
  update(board: Board, flow: Flow, skip?: number, force: number[] = []): { wet: number; filled: number[]; blocked: number; delay: number } {
    const old = this.flow;
    this.flow = flow;
    const changed: number[] = [];
    board.cells.forEach((_, i) => {
      if (!old || old.water[i].join() !== flow.water[i].join() || force.includes(i)) changed.push(i);
    });
    // Los destinos de dentro se dibujan en su casilla: se redibujan al llenarse o vaciarse.
    board.drains.forEach((p, k) => {
      if (p.inside && old?.filled[k] !== flow.filled[k]) changed.push((p.y + STEP[p.side][1]) * board.cols + p.x + STEP[p.side][0]);
    });
    const fresh = changed.filter((i) => flow.water[i].some((w, ch) => w && old?.water[i][ch] !== w));
    const base = Math.min(...fresh.map((i) => Math.max(...flow.depth[i])), Infinity);
    let delay = 0;
    for (const i of changed) {
      if (i === skip) continue;
      const isFresh = fresh.includes(i);
      const d = isFresh ? Math.min(1400, (Math.max(...flow.depth[i]) - base) * 70) : -1;
      delay = Math.max(delay, d);
      this.drawCell(board, i, d);
    }
    const filled = flow.filled.flatMap((f, k) => (f && !old?.filled[k] ? [k] : []));
    this.drawPorts(board, flow);
    this.drawMarks(board, flow);
    // Animación de llegada cada vez que un destino se llena (o vuelve a recibir agua)
    this.animateArrivals(board, flow, filled);
    const newBlocked = flow.blocked.filter((b) => !old?.blocked.some((o) => o.cell === b.cell && o.channel === b.channel)).length;
    return { wet: fresh.length, filled, blocked: newBlocked, delay };
  }

  /** Pulso visual en los destinos que acaban de recibir agua. */
  private animateArrivals(board: Board, flow: Flow, newlyFilled: number[]): void {
    const drains = this.ports.querySelectorAll('.tub-drain');
    drains.forEach((el, i) => {
      if (flow.filled[i]) {
        el.animate(
          [
            { transform: 'scale(1)', filter: 'brightness(1)' },
            { transform: 'scale(1.08)', filter: 'brightness(1.25)' },
            { transform: 'scale(1)', filter: 'brightness(1)' },
          ],
          { duration: 480, easing: 'ease-out' }
        );
      }
    });
  }

  /** Casilla bajo el dedo, o -1. */
  cellAt(clientX: number, clientY: number): number {
    const ctm = this.root.getScreenCTM();
    if (!ctm) return -1;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    const x = Math.floor((pt.x - this.bx) / this.cell);
    const y = Math.floor((pt.y - this.by) / this.cell);
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return -1;
    return y * this.cols + x;
  }

  /** Pista: un aro que late sobre la casilla. */
  highlight(cell: number): void {
    this.marks.querySelector('.tub-hint')?.remove();
    const c = this.cell;
    const ring = svg('rect', { x: (cell % this.cols) * c + 2, y: Math.floor(cell / this.cols) * c + 2, width: c - 4, height: c - 4, rx: c * 0.2, class: 'tub-hint' }, this.marks);
    setTimeout(() => ring.remove(), 2600);
  }

  clearHint(): void {
    this.marks.querySelector('.tub-hint')?.remove();
  }

  /** Presión: el recorrido correcto en transparente durante `ms`. */
  ghost(solved: Board, solvedFlow: Flow, path: number[], ms: number): void {
    const g = el('g', { class: 'tub-ghost' }, this.marks);
    const h = this.cell / 2;
    for (const i of path) {
      const cell = solved.cells[i];
      if (cell.kind !== 'pipe' || cell.shape === 'puente') continue;
      const p = el('g', { transform: `translate(${((i % this.cols) + 0.5) * this.cell} ${(Math.floor(i / this.cols) + 0.5) * this.cell})` }, g);
      pipe(p, letters(outlets(cell.shape, cell.rot)), h, solvedFlow.water[i][0]);
    }
    g.animate([{ opacity: 0 }, { opacity: 0.6, offset: 0.1 }, { opacity: 0.6, offset: 0.85 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished.then(() => g.remove());
  }

  /** Celebración: los destinos saltan de alegría. */
  celebrate(): void {
    this.ports.querySelectorAll<SVGGElement>('.tub-drain').forEach((d, i) => {
      d.firstElementChild?.animate(
        [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-6px) scale(1.08)' }, { transform: 'translateY(0) scale(1)' }],
        { duration: 520, delay: i * 90, iterations: 2, easing: 'ease-in-out' },
      );
    });
    this.pieces.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.2)' }, { filter: 'brightness(1)' }], { duration: 700 });
  }

  get placeName(): string {
    return ENVIRONMENTS[this.env].name;
  }
}

