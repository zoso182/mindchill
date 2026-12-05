/**
 * Contrato que cumple cada puzzle de la colección.
 * Para añadir un puzzle nuevo: crea su carpeta en src/games/
 * y regístralo en src/games/registry.ts.
 */
export interface GameContext {
  /** Vuelve al menú principal. */
  exit(): void;
}

export interface PuzzleGame {
  id: string;
  name: string;
  tagline: string;
  /** Pinta el juego dentro de `root`. Devuelve una función de limpieza. */
  mount(root: HTMLElement, ctx: GameContext): () => void;
}
