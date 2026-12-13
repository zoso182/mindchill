import { DIFFICULTY_BASE, type DifficultyBase } from '../../core/difficulty';

/**
 * Datos de diseño del puzzle "Tuberías" (ver docs/diseno.md).
 * Todo lo que se ajusta al equilibrar el juego vive aquí.
 */

/** Colores del agua, en el orden en que se van sumando. */
export const WATER = [
  { id: 'azul', name: 'Azul', hex: '#3EC1EE', light: '#A6E8FB' },
  { id: 'rosa', name: 'Rosa', hex: '#F06FA6', light: '#FBC2DA' },
  { id: 'verde', name: 'Verde', hex: '#4DCB8C', light: '#B5EDD0' },
  { id: 'amarillo', name: 'Amarillo', hex: '#F5C84C', light: '#FBE7A8' },
  { id: 'lila', name: 'Lila', hex: '#A98BF0', light: '#D9CBFA' },
] as const;
export type WaterId = (typeof WATER)[number]['id'];

export type PieceShape = 'recta' | 'curva' | 't' | 'cruce' | 'puente';

export interface Difficulty extends DifficultyBase {
  /** Tamaños posibles del tablero: [columnas, filas]. */
  sizes: readonly (readonly [cols: number, rows: number])[];
  /** Colores de agua (cada uno con su fuente). */
  colors: number;
  /** Destinos extra que salen de una T (bifurcaciones): mínimo y máximo. */
  branches: readonly [min: number, max: number];
  /** Casillas ocupadas (ratita, lata, pepita…): mínimo y máximo. */
  obstacles: readonly [min: number, max: number];
  /** Parte de las casillas libres que recorre la solución (más = caminos más largos y con más giros). */
  path: readonly [min: number, max: number];
  /** Puentes (dos colores que se cruzan sin mezclarse) como máximo. */
  bridges: number;
  /** ¿Puede la solución llevar cruces (cuatro salidas)? */
  crosses: boolean;
  /** Piezas de relleno (las que no forman parte del camino) y su peso al sortearlas. */
  fillers: Partial<Record<PieceShape, number>>;
  /**
   * Dónde pueden estar fuentes y destinos, además de arriba y abajo:
   * probabilidad de que cada uno vaya en un costado o dentro del tablero.
   */
  ports: { side: number; inside: number };
}

const BASE = Object.fromEntries(DIFFICULTY_BASE.map((d) => [d.id, d])) as Record<DifficultyBase['id'], DifficultyBase>;

/**
 * Valores de partida: se ajustarán jugando. Cada dificultad suma una
 * novedad: caminos más largos, casillas ocupadas, T y dos colores,
 * cruces y puentes, y por último muchos colores a la vez.
 */
export const DIFFICULTIES: readonly Difficulty[] = [
  { ...BASE['super-facil'], sizes: [[4, 5]], colors: 1, branches: [0, 0], obstacles: [0, 0], path: [0.4, 0.6], bridges: 0, crosses: false, fillers: { recta: 1, curva: 2 }, ports: { side: 0, inside: 0 } },
  { ...BASE.facil, sizes: [[5, 6]], colors: 1, branches: [0, 0], obstacles: [0, 1], path: [0.5, 0.75], bridges: 0, crosses: false, fillers: { recta: 1, curva: 2 }, ports: { side: 0.15, inside: 0 } },
  { ...BASE.medio, sizes: [[5, 6], [5, 7]], colors: 1, branches: [0, 0], obstacles: [2, 4], path: [0.55, 0.8], bridges: 0, crosses: false, fillers: { recta: 1, curva: 2 }, ports: { side: 0.35, inside: 0.1 } },
  { ...BASE.avanzado, sizes: [[6, 7]], colors: 2, branches: [1, 1], obstacles: [1, 3], path: [0.6, 0.85], bridges: 0, crosses: false, fillers: { recta: 2, curva: 3, t: 1 }, ports: { side: 0.35, inside: 0.25 } },
  { ...BASE.dificil, sizes: [[6, 10]], colors: 3, branches: [1, 2], obstacles: [2, 4], path: [0.6, 0.85], bridges: 1, crosses: true, fillers: { recta: 2, curva: 3, t: 1 }, ports: { side: 0.35, inside: 0.3 } },
  { ...BASE.goat, sizes: [[8, 12]], colors: 5, branches: [0, 1], obstacles: [2, 4], path: [0.55, 0.8], bridges: 2, crosses: true, fillers: { recta: 2, curva: 3, t: 1, cruce: 0.3 }, ports: { side: 0.35, inside: 0.35 } },
];

/**
 * Niveles especiales: de vez en cuando un nivel cambia una regla del
 * generador para sorprender.
 */
export const SPECIALS = {
  'solo-curvas': { name: 'Solo curvas', description: 'Hoy todas las tuberías son curvas.' },
  ratitas: { name: 'Ratitas por todas partes', description: 'Muchas casillas ocupadas: hay que rodearlas.' },
  'gran-red': { name: 'Gran red', description: 'Un tablero grande, un solo color y muchos destinos.' },
} as const;
export type SpecialId = keyof typeof SPECIALS;

/** "Gran red": tablero grande, un solo color, varios destinos alimentados por T. */
export const BIG_NETWORK: Pick<Difficulty, 'sizes' | 'colors' | 'branches' | 'path' | 'crosses'> = {
  sizes: [[8, 12]],
  colors: 1,
  branches: [3, 4],
  path: [0.3, 0.45],
  crosses: true,
};

/**
 * Ambientes: van rotando nivel a nivel. Cada uno tiene su fuente, su
 * destino y sus propias casillas ocupadas ("enterradas" en el tablero).
 */
export const ENVIRONMENTS = {
  jardin: { name: 'Jardín', source: 'bomba', drain: 'bebedero', objects: ['ratita', 'lata', 'pepita', 'piedra', 'setas', 'caracol', 'hueso', 'cristal', 'engranaje'] },
  bano: { name: 'Baño', source: 'grifo', drain: 'lavamanos', objects: ['patito', 'jabon', 'cepillo', 'esponja', 'papel', 'champu'] },
  calle: { name: 'Calle', source: 'hidrante', drain: 'plato-perrito', objects: ['alcantarilla', 'cono', 'palomita', 'ladrillo', 'botella', 'hoja'] },
  cocina: { name: 'Cocina', source: 'grifo-cocina', drain: 'olla', objects: ['taza', 'tomate', 'huevo', 'queso', 'galleta', 'cuchara'] },
  sotano: { name: 'Sótano', source: 'calentador', drain: 'lavadora', objects: ['tuerca', 'caja', 'arana', 'foco', 'pintura', 'tornillo'] },
} as const;
export type EnvironmentId = keyof typeof ENVIRONMENTS;
export const ENVIRONMENT_ORDER = Object.keys(ENVIRONMENTS) as EnvironmentId[];

/**
 * Poderes: se empieza con 10 de cada uno; al superar un nivel por primera vez
 * se gana uno de cada, y al repetirlo se elige uno.
 */
export const POWERS = {
  giro: { name: 'Giro automático', description: 'Toca una tubería: se coloca en su posición correcta y queda fija.' },
  fontanero: { name: 'Fontanero', description: 'Tres tuberías del camino se colocan bien y quedan fijas.' },
  presion: { name: 'Presión', description: 'Durante 3 segundos se ve el recorrido correcto en transparente.' },
  valvula: { name: 'Válvula', description: 'Cierra una salida de una T para que el agua no pase por ahí.' },
} as const;
export type PowerId = keyof typeof POWERS;

/** Nivel desde el que aparece cada poder. */
export const POWER_UNLOCK: Record<PowerId, number> = { giro: 1, fontanero: 4, presion: 8, valvula: 12 };
export const STARTING_POWERS = 10;

/** Fontanero: cuántas piezas fija. Presión: cuántos segundos se ve la solución. */
export const PLUMBER_PIECES = 3;
export const PRESSURE_SECONDS = 3;
