import type { PowerId } from '../config';
import { addSlot, board, createState, sortColors, tap, vip } from './engine';
import type { GameState, Level, TapOutcome } from './types';

interface Step {
  state: GameState;
  /** Poder usado en esta jugada (deshacerla lo devuelve). */
  power?: PowerId;
}

/** Una partida con historial: deshacer ilimitado y reiniciar. */
export class Session {
  private history: Step[] = [];
  state: GameState;

  constructor(readonly level: Level) {
    this.state = createState(level);
  }

  tap(vehicleId: string): TapOutcome {
    const { state, outcome } = tap(this.state, vehicleId);
    if (outcome.type === 'moved') this.push(state);
    return outcome;
  }

  private push(next: GameState, power?: PowerId): void {
    this.history.push({ state: this.state, power });
    this.state = next;
  }

  /** Poder "Hueco extra". */
  addSlot(): void {
    this.push(addSlot(this.state), 'hueco');
  }

  /**
   * Poder VIP. Devuelve el estado justo tras salir el VIP (para animar) y las
   * posiciones de la fila que se lleva; luego sigue la subida normal.
   */
  vip(vehicleId: string): { afterVip: GameState; taken: number[] } | null {
    const result = vip(this.state, vehicleId);
    if (!result) return null;
    this.push(board(result.state).state, 'vip');
    return { afterVip: result.state, taken: result.taken };
  }

  /** Poder Ordenar. */
  sortColors(): void {
    this.push(sortColors(this.state), 'ordenar');
  }

  /** ¿Se usó algún poder en la partida actual? (El plan del generador ya no sirve.) */
  get usedPowers(): boolean {
    return this.history.some((s) => s.power);
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  /** Deshace la última jugada. Si fue un poder, lo devuelve para reembolsarlo. */
  undo(): { power?: PowerId } | null {
    const previous = this.history.pop();
    if (!previous) return null;
    this.state = previous.state;
    return { power: previous.power };
  }

  /** Vuelve a empezar. Devuelve los poderes usados, para reembolsarlos. */
  restart(): PowerId[] {
    const powers = this.history.flatMap((s) => (s.power ? [s.power] : []));
    this.history = [];
    this.state = createState(this.level);
    return powers;
  }

  /** Jugadas hechas (sin contar poderes). */
  get moves(): number {
    return this.history.filter((s) => !s.power).length;
  }
}
