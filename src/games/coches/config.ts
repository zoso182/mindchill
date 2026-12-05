/**
 * Datos de diseño del puzzle "Coches" (ver docs/diseno.md).
 * Todo lo que se ajusta al equilibrar el juego vive aquí.
 */

export type VehicleKind = 'auto' | 'van' | 'bus';

/** Capacidades en múltiplos de 4: así los pasajeros llegan en bloques que encajan. */
/**
 * `length` es lo que ocupa en el aparcamiento, en celdas. Prima que se vean
 * bien sobre la medida exacta: el dibujo nunca se estira para llenar celdas.
 */
export const VEHICLES: Record<VehicleKind, { name: string; capacity: number; length: number }> = {
  auto: { name: 'Auto descapotable', capacity: 4, length: 2 },
  van: { name: 'Van', capacity: 8, length: 2 },
  bus: { name: 'Bus', capacity: 16, length: 3 },
};

/** 12 colores, en el orden en que se van sumando al subir la dificultad. */
export const COLORS = [
  { id: 'coral', name: 'Coral', hex: '#EF6B6B' },
  { id: 'amarillo', name: 'Amarillo', hex: '#F2CF4A' },
  { id: 'verde', name: 'Verde', hex: '#52B879' },
  { id: 'azul', name: 'Azul', hex: '#4D7BE0' },
  { id: 'naranja', name: 'Naranja', hex: '#F39A4A' },
  { id: 'violeta', name: 'Violeta', hex: '#9370DB' },
  { id: 'celeste', name: 'Celeste', hex: '#6CC6F0' },
  { id: 'rosa', name: 'Rosa', hex: '#F08DC0' },
  { id: 'lima', name: 'Lima', hex: '#B5DB5C' },
  { id: 'marron', name: 'Marrón', hex: '#A8774E' },
  { id: 'turquesa', name: 'Turquesa', hex: '#00B8B0' },
  { id: 'grafito', name: 'Grafito', hex: '#4A4F5C' },
] as const;

export type ColorId = (typeof COLORS)[number]['id'];

export type DifficultyId = 'super-facil' | 'facil' | 'medio' | 'avanzado' | 'dificil' | 'goat';

export interface Difficulty {
  id: DifficultyId;
  name: string;
  /** Estrellas que se muestran (GOAT: 5 + fuego). */
  stars: number;
  fire: boolean;
  /** Cuántos colores distintos aparecen. */
  colors: number;
  /** Huecos de espera disponibles. Menos huecos = más presión. */
  slots: number;
  /** Rango aproximado de vehículos en el aparcamiento. */
  vehicles: [min: number, max: number];
  /** 0 = nada enredado, 1 = muy enredado (cuántos coches bloquean a otros). */
  tangle: number;
  /** Proporción de vehículos en diagonal. */
  diagonal: number;
  /** Proporción de vehículos bloqueados que empiezan ocultos (sin ver su color). */
  hidden: number;
}

/**
 * Valores de partida: se ajustarán jugando. La dificultad sale más del enredo
 * (quién tapa a quién) y de los huecos que de la cantidad de vehículos, para
 * que nunca quede todo tan pequeño que cueste tocar.
 */
export const DIFFICULTIES: readonly Difficulty[] = [
  { id: 'super-facil', name: 'Súper fácil', stars: 1, fire: false, colors: 4, slots: 7, vehicles: [10, 14], tangle: 0.15, diagonal: 0, hidden: 0 },
  { id: 'facil', name: 'Fácil', stars: 2, fire: false, colors: 5, slots: 7, vehicles: [14, 20], tangle: 0.3, diagonal: 0, hidden: 0 },
  { id: 'medio', name: 'Medio', stars: 3, fire: false, colors: 6, slots: 6, vehicles: [20, 28], tangle: 0.45, diagonal: 0, hidden: 0 },
  { id: 'avanzado', name: 'Avanzado', stars: 4, fire: false, colors: 8, slots: 6, vehicles: [26, 34], tangle: 0.6, diagonal: 0.15, hidden: 0.15 },
  { id: 'dificil', name: 'Difícil', stars: 5, fire: false, colors: 10, slots: 5, vehicles: [28, 36], tangle: 0.75, diagonal: 0.25, hidden: 0.3 },
  { id: 'goat', name: 'GOAT', stars: 5, fire: true, colors: 12, slots: 5, vehicles: [32, 40], tangle: 0.9, diagonal: 0.35, hidden: 0.45 },
];

/** Ambientes disponibles; cada nivel toca uno al azar, de día o de noche. */
export const SCENERIES = ['calle', 'muelle', 'plaza', 'aeropuerto', 'terminal', 'estadio', 'mall', 'barrio', 'callejon'] as const;
export type SceneryId = (typeof SCENERIES)[number];

/**
 * Niveles especiales: de vez en cuando un nivel cambia una regla del
 * generador para sorprender.
 */
export const SPECIALS = {
  lleno: { name: 'Aparcamiento lleno', description: 'No cabe ni un coche más.' },
  diagonal: { name: 'Todo en diagonal', description: 'Todos aparcaron torcidos.' },
  grandes: { name: 'Solo grandes', description: 'Hoy solo vienen vans y buses.' },
  misterio: { name: 'Misterio', description: 'Los coches tapados no muestran su color.' },
} as const;
export type SpecialId = keyof typeof SPECIALS;

/** Poderes: se empieza con 10 de cada uno y se gana uno de cada al superar un nivel nuevo. */
export const POWERS = {
  hueco: { name: 'Hueco extra', short: 'Hueco', description: 'Un hueco de espera más en este nivel.' },
  vip: { name: 'VIP', short: 'VIP', description: 'Elige un coche: sale primero y se lleva a los de su color más cercanos de la fila.' },
  ordenar: { name: 'Ordenar', short: 'Ordenar', description: 'Reparte los colores para que los coches libres sean los que la fila necesita ya.' },
} as const;
export type PowerId = keyof typeof POWERS;
export const STARTING_POWERS = 10;
