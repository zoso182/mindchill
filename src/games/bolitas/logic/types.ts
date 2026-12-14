import type { Difficulty } from '../config';

/** Un tubo. Las bolitas van de abajo (índice 0) hacia arriba. */
export interface Tube {
  balls: number[];
  /**
   * Cada bolita, en el mismo orden: `true` si todavía no se ha visto.
   * Cuando pasa a `false` ya no vuelve a `true`, salvo al deshacer
   * justo la jugada que la descubrió.
   */
  hidden?: boolean[];
  /** Color del candado que abre este tubo, o `null` si no tiene. */
  lock: number | null;
  /** Si es verdad, al empezar solo se ve la bolita de arriba. */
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
