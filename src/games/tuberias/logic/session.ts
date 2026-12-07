import type { Rng } from '../../../core/rng';
import { PLUMBER_PIECES } from '../config';
import { computeFlow, type Flow } from './flow';
import { sameOutlets, tapsBetween } from './pieces';
import type { Board, Level, Pipe } from './types';

/**
 * Una partida de un nivel: tocar para girar, deshacer, reiniciar, pista
 * y las ayudas de los poderes. El agua se recalcula en cada cambio.
 */
export class Session {
  readonly level: Level;
  board: Board;
  flow: Flow;
  /** Jugadas hechas (cada toque cuenta una). */
  moves = 0;
  private readonly start: number[];
  /** Casillas tocadas, para deshacer. */
  private history: number[] = [];

  constructor(level: Level) {
    this.level = level;
    this.board = cloneBoard(level.board);
    this.start = this.board.cells.map((c) => (c.kind === 'pipe' ? c.rot : -1));
    this.flow = computeFlow(this.board);
  }

  get won(): boolean {
    return this.flow.won;
  }

  private pipe(cell: number): Pipe | null {
    const c = this.board.cells[cell];
    return c?.kind === 'pipe' ? c : null;
  }

  /** ¿Se puede girar esta casilla? (no las ocupadas ni las fijas, ni con el nivel ya superado). */
  canTap(cell: number): boolean {
    const p = this.pipe(cell);
    return !!p && !p.fixed && !this.won;
  }

  /** Gira la pieza un cuarto de vuelta (sentido horario). Devuelve si giró. */
  tap(cell: number): boolean {
    if (!this.canTap(cell)) return false;
    this.pipe(cell)!.rot = (this.pipe(cell)!.rot + 1) % 4;
    this.history.push(cell);
    this.moves++;
    this.flow = computeFlow(this.board);
    return true;
  }

  get canUndo(): boolean {
    return !this.won && this.history.some((c) => !this.pipe(c)!.fixed);
  }

  /** Deshace el último giro. Devuelve la casilla, o `null` si no hay nada que deshacer. */
  undo(): number | null {
    if (this.won) return null;
    while (this.history.length) {
      const cell = this.history.pop()!;
      const p = this.pipe(cell)!;
      // Las piezas que fijó el Fontanero ya están bien: no se deshacen.
      if (p.fixed) continue;
      p.rot = (p.rot + 3) % 4;
      this.flow = computeFlow(this.board);
      return cell;
    }
    return null;
  }

  /** Vuelve al principio del nivel (las piezas fijas se quedan fijas y bien). */
  restart(): void {
    this.board.cells.forEach((c, i) => {
      if (c.kind === 'pipe' && !c.fixed) c.rot = this.start[i];
    });
    this.history = [];
    this.moves = 0;
    this.flow = computeFlow(this.board);
  }

  /** ¿Esta pieza ya tiene las salidas de la solución? */
  isRight(cell: number): boolean {
    const p = this.pipe(cell);
    return !!p && sameOutlets(p.shape, p.rot, this.level.solution[cell]);
  }

  /** Piezas del camino que todavía no están bien, en orden desde la fuente. */
  wrongPieces(): number[] {
    return this.level.path.filter((c) => !this.isRight(c) && !this.pipe(c)!.fixed);
  }

  /** Pista: la primera pieza del camino (siguiendo el agua) que hay que girar, y cuántos toques le faltan. */
  hint(): { cell: number; taps: number } | null {
    if (this.won) return null;
    const cell = this.wrongPieces()[0];
    if (cell === undefined) return null;
    const p = this.pipe(cell)!;
    return { cell, taps: tapsBetween(p.shape, p.rot, this.level.solution[cell]) };
  }

  /**
   * Giro automático: coloca esa pieza en su giro correcto y la deja fija
   * (con candado), así se sabe que ya está bien. Devuelve los cuartos de
   * vuelta que giró (0 si ya estaba bien), o -1 si no se puede usar ahí.
   */
  autoRotate(cell: number): number {
    if (!this.canTap(cell)) return -1;
    const p = this.pipe(cell)!;
    const taps = tapsBetween(p.shape, p.rot, this.level.solution[cell]);
    p.rot = (p.rot + taps) % 4;
    p.fixed = true;
    this.flow = computeFlow(this.board);
    return taps;
  }

  /**
   * Fontanero: coloca bien hasta tres piezas del camino y las deja fijas.
   * Prefiere las que están mal; si no quedan tantas, fija también algunas bien puestas.
   * Devuelve las casillas fijadas.
   */
  plumber(rng: Rng, count = PLUMBER_PIECES): number[] {
    if (this.won) return [];
    const wrong = rng.shuffle(this.wrongPieces());
    const right = rng.shuffle(this.level.path.filter((c) => this.isRight(c) && !this.pipe(c)!.fixed));
    const chosen = [...wrong, ...right].slice(0, count);
    for (const cell of chosen) {
      const p = this.pipe(cell)!;
      p.rot = this.level.solution[cell];
      p.fixed = true;
    }
    if (chosen.length) this.flow = computeFlow(this.board);
    return chosen;
  }

  /** Presión: el tablero resuelto, para verlo unos segundos en transparente (no cambia la partida). */
  solvedBoard(): Board {
    const solved = cloneBoard(this.board);
    solved.cells.forEach((c, i) => {
      if (c.kind === 'pipe') c.rot = this.level.solution[i];
    });
    return solved;
  }
}

function cloneBoard(board: Board): Board {
  return {
    ...board,
    cells: board.cells.map((c) => ({ ...c })),
    sources: board.sources.map((p) => ({ ...p })),
    drains: board.drains.map((p) => ({ ...p })),
  };
}
