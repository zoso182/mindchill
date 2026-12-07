import type { Difficulty, EnvironmentId, PieceShape, SpecialId, WaterId } from '../config';
import type { Dir } from './pieces';

/** Una tubería: siempre en su casilla, solo cambia su giro (0–3 cuartos de vuelta). */
export interface Pipe {
  kind: 'pipe';
  shape: PieceShape;
  rot: number;
  /** Fija (por ejemplo, la colocó el Fontanero): ya no se puede girar. */
  fixed?: boolean;
}

/** Casilla ocupada por algo "enterrado" (ratita, lata, pepita…). */
export interface Blocked {
  kind: 'object';
  object: string;
}

/** Casilla donde hay una fuente o un destino dentro del tablero. */
export interface PortCell {
  kind: 'port';
  role: 'source' | 'drain';
  color: WaterId;
  /** Lado de esta casilla por el que se conecta su tubería. */
  side: Dir;
}

export type Cell = Pipe | Blocked | PortCell;

/**
 * Fuente o destino: la casilla de tubería (x, y) a la que se conecta y el
 * lado de esa casilla que da hacia él. Puede estar fuera del tablero (en
 * un borde) o dentro, en la casilla vecina por ese lado (`inside`).
 */
export interface Port {
  color: WaterId;
  x: number;
  y: number;
  side: Dir;
  inside?: boolean;
}

export interface Board {
  cols: number;
  rows: number;
  /** Casillas fila a fila: índice = y * cols + x. */
  cells: Cell[];
  sources: Port[];
  drains: Port[];
}

export interface Level {
  number: number;
  difficulty: Difficulty;
  special: SpecialId | null;
  environment: EnvironmentId;
  /** Tablero tal como empieza (piezas desordenadas). */
  board: Board;
  /** Giro correcto de cada casilla (-1 en las ocupadas). Las de relleno guardan su giro original. */
  solution: number[];
  /** Casillas del camino correcto, en orden desde cada fuente (para pistas y ayudas). */
  path: number[];
}
