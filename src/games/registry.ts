import type { PuzzleGame } from '../core/game';
import { bolitas } from './bolitas';
import { coches } from './coches';
import { tuberias } from './tuberias';

/** Todos los puzzles de la colección, en el orden del menú. */
export const GAMES: readonly PuzzleGame[] = [coches, tuberias, bolitas];
