import { DIFFICULTY_BASE, type DifficultyBase } from '../../core/difficulty';

/**
 * Datos de diseño de «Bolitas» (ver docs/diseno.md, sección 3.7).
 * Lo que se ajusta al equilibrar el juego vive aquí.
 */

/** Colores de las bolitas, en el orden en que se van sumando. El grafito va más claro que en Coches: sobre la pared oscura el #4A4F5C no se ve. */
export const BALLS = [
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
  { id: 'grafito', name: 'Grafito', hex: '#B4BCCE' },
] as const;

export interface Difficulty extends DifficultyBase {
  /** Colores distintos (cada uno llena un tubo al resolver). */
  colors: number;
  /** Bolitas de cada color, y altura de cada tubo. */
  capacity: number;
  /** Tubos en total, vacíos incluidos. */
  tubes: number;
  /** Tubos que empiezan vacíos. */
  empty: number;
  /** Tubos cerrados con candado. */
  locked: number;
  /** Tubos en los que solo se ve la bolita de arriba. */
  covered: number;
}

const BASE = Object.fromEntries(DIFFICULTY_BASE.map((d) => [d.id, d])) as Record<DifficultyBase['id'], DifficultyBase>;

/**
 * Valores de partida. El total de tubos es colores + vacíos.
 * Candados y tubos tapados salen de esos tubos, no se suman aparte.
 */
export const DIFFICULTIES: readonly Difficulty[] = [
  { ...BASE['super-facil'], colors: 3, capacity: 3, tubes: 5, empty: 2, locked: 0, covered: 0 },
  { ...BASE.facil, colors: 3, capacity: 4, tubes: 5, empty: 2, locked: 0, covered: 0 },
  { ...BASE.medio, colors: 5, capacity: 4, tubes: 7, empty: 2, locked: 0, covered: 0 },
  { ...BASE.avanzado, colors: 7, capacity: 4, tubes: 9, empty: 2, locked: 1, covered: 1 },
  { ...BASE.dificil, colors: 9, capacity: 5, tubes: 11, empty: 2, locked: 2, covered: 2 },
  { ...BASE.goat, colors: 12, capacity: 5, tubes: 14, empty: 2, locked: 3, covered: 3 },
];

/**
 * Poderes. Se empieza con 10 de cada uno. Aparecen poco a poco,
 * con el mismo ritmo que Hueco / Grúa / Presión en los otros puzzles.
 */
export const POWERS = {
  tubo: { name: 'Tubo extra', description: 'Añade un tubo vacío en este nivel.' },
  bolitas: { name: '3 Bolitas', description: 'Hace tres movimientos hacia la solución.' },
  descubrir: { name: 'Descubrir', description: 'Toca un tubo tapado para ver todas sus bolitas.' },
  guia: { name: 'Guía', description: 'Durante 10 segundos, al levantar una bolita se marcan en verde los tubos donde puede caer.' },
} as const;
export type PowerId = keyof typeof POWERS;

/** Nivel desde el que aparece cada poder. */
export const POWER_UNLOCK: Record<PowerId, number> = { tubo: 1, bolitas: 4, descubrir: 8, guia: 12 };
export const STARTING_POWERS = 10;

/** Guía: cuántos segundos se marcan los tubos válidos. */
export const GUIA_SECONDS = 10;

/** 3 Bolitas: cuántas jugadas hace. Tubo extra: cuántos se pueden añadir en un nivel. */
export const BOLITAS_MOVES = 3;
export const MAX_EXTRA_TUBES = 2;

/**
 * Clases de color que ya existen en la barra de poderes.
 * Así Bolitas no cambia el estilo de esa barra: solo el icono y el texto.
 */
export const POWER_CLASS: Record<PowerId, string> = {
  tubo: 'power-giro',
  bolitas: 'power-fontanero',
  descubrir: 'power-presion',
  guia: 'power-rellenar',
};
