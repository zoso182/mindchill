import { createState, tap } from './engine';
import type { GameState, Level, TapOutcome } from './types';

/** Una partida con historial: deshacer ilimitado y reiniciar. */
export class Session {
  private history: GameState[] = [];
  state: GameState;

  constructor(readonly level: Level) {
    this.state = createState(level);
  }

  tap(vehicleId: string): TapOutcome {
    const { state, outcome } = tap(this.state, vehicleId);
    if (outcome.type === 'moved') {
      this.history.push(this.state);
      this.state = state;
    }
    return outcome;
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  undo(): boolean {
    const previous = this.history.pop();
    if (!previous) return false;
    this.state = previous;
    return true;
  }

  restart(): void {
    this.history = [];
    this.state = createState(this.level);
  }

  get moves(): number {
    return this.history.length;
  }
}
