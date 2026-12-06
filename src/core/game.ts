/**
 * Contrato que cumple cada puzzle de la colección.
 * Para añadir un puzzle nuevo: crea su carpeta en src/games/
 * y regístralo en src/games/registry.ts.
 */
export interface GameContext {
  /** Vuelve al menú principal. */
  exit(): void;
  /** Va a otra pantalla de la app, por ejemplo "coches/niveles". */
  navigate(path: string): void;
  /** Resto de la ruta tras el puzzle: en "#/coches/niveles" es ["niveles"]. */
  path: string[];
}

/** Resumen que muestra la portada de la colección. */
export interface GameSummary {
  /** Texto del botón principal, por ejemplo "Nivel 12". */
  next: string;
  /** Una línea de progreso, por ejemplo "11 niveles superados". */
  progress: string;
}

export interface PuzzleGame {
  id: string;
  name: string;
  tagline: string;
  /** Ilustración para la tarjeta de la portada. */
  cover(): SVGSVGElement;
  summary(): GameSummary;
  /** Borra todo el progreso de este puzzle (empezar desde cero). */
  reset(): void;
  /** Pinta el juego dentro de `root`. Devuelve una función de limpieza. */
  mount(root: HTMLElement, ctx: GameContext): () => void;
}
