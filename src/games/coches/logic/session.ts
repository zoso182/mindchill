import type { PowerId } from '../config';
import { addSlot, board, crane, createState, extendDeadlines, fillParked, revealAll, sortColors, tap } from './engine';
import type { GameState, Level, TapOutcome } from './types';

interface Step {
  state: GameState;
  /** Poder usado en esta jugada (deshacerla lo devuelve). */
  power?: PowerId;
  /** Ayuda gratis (hueco extra al quedarse sin salida): no cuenta como jugada. */
  free?: boolean;
}

/** Una partida con historial: deshacer ilimitado y reiniciar. */
export class Session {
  private history: Step[] = [];
  state: GameState;

  constructor(readonly level: Level) {
    this.state = createState(level);
  }

  /**
   * `reach`: hasta qué puesto de la fila pueden subir (más de 1 con el Imán).
   * `busy`: huecos donde todavía se ve un vehículo yéndose (se evitan si hay otro libre).
   */
  tap(vehicleId: string, reach = 1, busy: readonly number[] = []): TapOutcome {
    const { state, outcome } = tap(this.state, vehicleId, reach, busy);
    if (outcome.type === 'moved') this.push({ state });
    return outcome;
  }

  private push(step: Step): void {
    this.history.push({ ...step, state: this.state });
    this.state = step.state;
  }

  /** Un hueco más: con el poder, o gratis al quedarse sin salida. */
  addSlot(free = false): void {
    this.push(free ? { state: addSlot(this.state), free } : { state: addSlot(this.state), power: 'hueco' });
  }

  /** Más jugadas para las emergencias (ayuda gratis al acabarse el plazo). */
  extendDeadlines(extra: number): void {
    this.push({ state: extendDeadlines(this.state, extra), free: true });
  }

  /**
   * Poder Grúa. Devuelve el estado justo tras salir el coche (para animar) y
   * las posiciones de la fila que se lleva; luego sigue la subida normal.
   */
  crane(vehicleId: string): { afterCrane: GameState; taken: number[] } | null {
    const result = crane(this.state, vehicleId);
    if (!result) return null;
    this.push({ state: board(result.state).state, power: 'grua' });
    return { afterCrane: result.state, taken: result.taken };
  }

  /** Poder Ordenar. */
  sortColors(): void {
    this.push({ state: sortColors(this.state), power: 'ordenar' });
  }

  /** Poder Rellenar. Devuelve el estado tras llenarse (antes de la subida normal) y quién subió. */
  fill(): { afterFill: GameState; taken: { index: number; slot: number }[] } {
    const before = this.state;
    const { state, taken } = fillParked(before);
    this.push({ state: board(state).state, power: 'rellenar' });
    return { afterFill: state, taken };
  }

  /** Poder Imán: los aparcados atraen ya a los suyos entre los primeros `reach`. */
  magnet(reach: number): void {
    this.push({ state: board(this.state, reach).state, power: 'iman' });
  }

  /** Poder Revelar. */
  reveal(): void {
    this.push({ state: revealAll(this.state), power: 'revelar' });
  }

  /** ¿Se usó algún poder en la partida actual? (El plan del generador ya no sirve.) */
  get usedPowers(): boolean {
    return this.history.some((s) => s.power || s.free);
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

  /** Jugadas hechas (sin contar poderes ni ayudas). */
  get moves(): number {
    return this.history.filter((s) => !s.power && !s.free).length;
  }

  /** ¿Sigue en el historial una jugada con este poder? */
  hasPower(id: PowerId): boolean {
    return this.history.some((s) => s.power === id);
  }
}
