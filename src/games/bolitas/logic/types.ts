import type { Difficulty } from '../config';

/** Un tubo. Las bolitas van de abajo (índice 0) hacia arriba. */
export interface Tube {
  balls: number[];
  /** Color del candado que abre este tubo, o `null` si no tiene. */
  lock: number | null;
  /** Si es verdad, solo se ve la bolita de arriba. */
  covered: boolean;
}

/** Pasar la bolita de arriba de un tubo a otro. */
export interface Move {
  from: number;
  to: number;
}

/** Un nivel ya generado. La misma semilla produce siempre el mismo. */
export interface Level {
  number: number;
  difficulty: Difficulty;
  capacity: number;
  colors: number;
  tubes: Tube[];
  /** Jugadas que resuelven el nivel desde `tubes`, en orden. */
  solution: Move[];
}
