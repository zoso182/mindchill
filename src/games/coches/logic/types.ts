import type { ColorId, DifficultyId, ObstacleKind, VehicleKind } from '../config';

/** Las 8 direcciones a las que puede apuntar un vehículo (y crece hacia abajo). */
export type Dir = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export const DIRS: Record<Dir, readonly [dx: number, dy: number]> = {
  N: [0, -1],
  NE: [1, -1],
  E: [1, 0],
  SE: [1, 1],
  S: [0, 1],
  SW: [-1, 1],
  W: [-1, 0],
  NW: [-1, -1],
};

/**
 * Un vehículo en el aparcamiento.
 * (x, y) es la celda del frente; el resto del cuerpo se extiende hacia atrás.
 */
export interface Vehicle {
  id: string;
  kind: VehicleKind;
  color: ColorId;
  x: number;
  y: number;
  dir: Dir;
  /** Oculto: no se ve su color hasta que nada lo bloquea. */
  hidden?: boolean;
  /** Con candado: no sale hasta que el vehículo con este id deja el aparcamiento. */
  lockedBy?: string;
  /** Emergencia: debe salir del aparcamiento antes de esta jugada. */
  deadline?: number;
}

/**
 * Obstáculo fijo: un rectángulo de celdas que nunca se mueve. Es un desvío:
 * el vehículo que llega a él gira hacia su flecha.
 */
export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  arrow: Dir;
}

/** Un nivel completo, listo para jugar. */
export interface Level {
  cols: number;
  rows: number;
  /** Número de huecos de espera. */
  slots: number;
  vehicles: Vehicle[];
  /** Colores de la fila de pasajeros; el primero es quien sube primero. */
  queue: ColorId[];
  difficulty?: DifficultyId;
  obstacles?: Obstacle[];
  /** Niebla: solo se ven las primeras personas de la fila. */
  fog?: boolean;
}

/** Vehículo esperando en un hueco. */
export interface Parked {
  vehicle: Vehicle;
  filled: number;
  /** Orden de llegada: los primeros en llegar se llenan primero. */
  arrival: number;
}

export type Status = 'playing' | 'won' | 'lost';

/** Foto completa de una partida. Nunca se modifica: cada jugada crea una nueva. */
export interface GameState {
  cols: number;
  rows: number;
  lot: Vehicle[];
  obstacles: Obstacle[];
  slots: (Parked | null)[];
  queue: ColorId[];
  arrivals: number;
  status: Status;
  /** Poder Revelar usado: se ven los ocultos y no hay niebla. */
  revealed?: boolean;
  /** Hay niebla en la fila. */
  fog?: boolean;
  /** Jugadas hechas (vehículos sacados), para los plazos de emergencia. */
  moves: number;
}

/** Qué pasó al tocar un vehículo (para animaciones y sonidos). */
export type TapOutcome =
  | { type: 'moved'; vehicleId: string; slot: number; boarded: number; departed: string[] }
  | { type: 'blocked'; vehicleId: string; blockerId: string }
  | { type: 'locked'; vehicleId: string; keyId: string }
  | { type: 'no-slot'; vehicleId: string }
  | { type: 'ignored' };
