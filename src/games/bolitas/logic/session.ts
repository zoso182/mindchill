import { BOLITAS_MOVES, MAX_EXTRA_TUBES, type PowerId } from '../config';
import { ballsKey, canPour, cloneTubes, isOpen, isWon, legalMoves, pour } from './rules';
import { planMoves } from './solver';
import type { Level, Move, Tube } from './types';

interface Step {
  tubes: Tube[];
  /** Índice de la siguiente jugada de la solución, o -1 si el jugador se desvió. */
  cursor: number;
  power?: PowerId;
  /** Jugadas hechas en este paso, para animarlas al deshacer. */
  moves?: Move[];
}

/**
 * Una partida: verter una bolita, deshacer, reiniciar, pista y poderes.
 * Si el jugador sigue la solución del generador, la pista y «3 Bolitas»
 * usan ese camino. Si se desvía, se busca otro que acerque al orden.
 */
export class Session {
  tubes: Tube[];
  private history: Step[] = [];
  private cursor = 0;
  /** Firma de las bolitas en cada paso de la solución, para reconocer el camino. */
  private readonly script: string[];

  constructor(readonly level: Level) {
    this.tubes = cloneTubes(level.tubes);
    const sim = cloneTubes(level.tubes);
    this.script = [ballsKey(sim)];
    for (const move of level.solution) {
      pour(sim, move.from, move.to, level.capacity);
      this.script.push(ballsKey(sim));
    }
  }

  get won(): boolean {
    return isWon(this.tubes, this.level.capacity, this.level.colors);
  }

  get moves(): number {
    return this.history.filter((s) => !s.power).length;
  }

  get canUndo(): boolean {
    return !this.won && this.history.length > 0;
  }

  /** Tubos de más que todavía se pueden añadir. */
  get extraRoom(): boolean {
    return !this.won && this.tubes.length < this.level.tubes.length + MAX_EXTRA_TUBES;
  }

  /** ¿Hay algún tubo tapado? */
  get hasCovered(): boolean {
    return this.tubes.some((t) => t.covered);
  }

  isOpen(index: number): boolean {
    return isOpen(this.tubes, index, this.level.capacity);
  }

  canLift(index: number): boolean {
    if (this.won || !this.tubes[index] || !this.isOpen(index)) return false;
    return this.tubes[index].balls.length > 0;
  }

  destinations(from: number): number[] {
    const out: number[] = [];
    for (let to = 0; to < this.tubes.length; to++) {
      if (canPour(this.tubes, from, to, this.level.capacity)) out.push(to);
    }
    return out;
  }

  /** Vierte la bolita de arriba. Devuelve si se movió. */
  pour(from: number, to: number): boolean {
    if (this.won || !canPour(this.tubes, from, to, this.level.capacity)) return false;
    const follows = this.onScript() && sameMove(this.level.solution[this.cursor], { from, to });
    this.push(undefined, [{ from, to }]);
    pour(this.tubes, from, to, this.level.capacity);
    this.cursor = follows ? this.cursor + 1 : -1;
    return true;
  }

  /** Deshace la última jugada. Si fue un poder, indica cuál, para devolverlo. */
  undo(): { power?: PowerId; moves: Move[] } | null {
    if (this.won) return null;
    const previous = this.history.pop();
    if (!previous) return null;
    this.tubes = previous.tubes;
    this.cursor = previous.cursor;
    return { power: previous.power, moves: previous.moves ?? [] };
  }

  /** Vuelve al principio. Devuelve los poderes usados, para devolverlos. */
  restart(): PowerId[] {
    const used = this.history.flatMap((s) => (s.power ? [s.power] : []));
    this.history = [];
    this.tubes = cloneTubes(this.level.tubes);
    this.cursor = 0;
    return used;
  }

  /** ¿Queda algún movimiento? Sirve para activar el botón, sin buscar la solución. */
  hasMove(): boolean {
    return !this.won && legalMoves(this.tubes, this.level.capacity).length > 0;
  }

  /** La siguiente jugada que conviene (la de la solución, o una que ordena). */
  hint(): Move | null {
    return this.nextMoves(1)[0] ?? null;
  }

  /** Tubo extra: un tubo vacío al final. */
  addTube(): boolean {
    if (!this.extraRoom) return false;
    this.push('tubo');
    this.tubes.push({ balls: [], lock: null, covered: false });
    return true;
  }

  /**
   * 3 Bolitas. Devuelve las jugadas hechas (puede ser menos de tres
   * si con eso ya se gana, o ninguna si no hay movimiento).
   */
  bolitas(): Move[] {
    const moves = this.nextMoves(BOLITAS_MOVES);
    if (!moves.length) return [];
    this.push('bolitas', moves);
    for (const move of moves) {
      const follows = this.cursor >= 0 && sameMove(this.level.solution[this.cursor], move);
      pour(this.tubes, move.from, move.to, this.level.capacity);
      this.cursor = follows ? this.cursor + 1 : -1;
    }
    return moves;
  }

  /** Guía: no cambia el tablero. Deshacerla devuelve el poder. */
  guide(): boolean {
    if (this.won) return false;
    this.push('guia');
    return true;
  }

  /** Descubrir: enseña todas las bolitas de un tubo tapado. */
  reveal(index: number): boolean {
    const tube = this.tubes[index];
    if (this.won || !tube?.covered) return false;
    this.push('descubrir');
    tube.covered = false;
    tube.hidden = tube.balls.map(() => false);
    return true;
  }

  private push(power?: PowerId, moves?: Move[]): void {
    this.history.push({ tubes: cloneTubes(this.tubes), cursor: this.cursor, power, moves });
  }

  /** Seguimos en la solución y los tubos añadidos, si los hay, están vacíos. */
  private onScript(): boolean {
    if (this.cursor < 0 || this.cursor >= this.script.length) return false;
    const extra = this.tubes.slice(this.level.tubes.length);
    if (extra.some((t) => t.balls.length > 0)) return false;
    return ballsKey(this.tubes.slice(0, this.level.tubes.length)) === this.script[this.cursor];
  }

  private nextMoves(count: number): Move[] {
    if (this.won || count <= 0) return [];
    if (this.onScript()) {
      const out: Move[] = [];
      const sim = cloneTubes(this.tubes);
      for (let i = 0; i < count && this.cursor + i < this.level.solution.length; i++) {
        const move = this.level.solution[this.cursor + i];
        if (!pour(sim, move.from, move.to, this.level.capacity)) break;
        out.push(move);
      }
      if (out.length) return out;
    }
    const planned = planMoves(this.tubes, this.level.capacity, this.level.colors, count);
    if (planned.length) return planned;
    const any = legalMoves(this.tubes, this.level.capacity)[0];
    return any ? [any] : [];
  }
}

function sameMove(a: Move | undefined, b: Move): boolean {
  return !!a && a.from === b.from && a.to === b.to;
}
