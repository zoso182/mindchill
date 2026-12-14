import type { Move, Tube } from './types';

export function cloneTubes(tubes: readonly Tube[]): Tube[] {
  return tubes.map((t) => ({ balls: [...t.balls], lock: t.lock, covered: t.covered }));
}

export function topColor(tube: Tube): number | null {
  return tube.balls.length ? tube.balls[tube.balls.length - 1] : null;
}

/** Tubo lleno de un solo color. */
export function isComplete(tube: Tube, capacity: number): boolean {
  return tube.balls.length === capacity && tube.balls.every((b) => b === tube.balls[0]);
}

/**
 * Un candado se abre cuando otro tubo está lleno del color de la llave.
 * El propio tubo no se abre a sí mismo.
 */
export function isOpen(tubes: readonly Tube[], index: number, capacity: number): boolean {
  const key = tubes[index]?.lock;
  if (key == null) return true;
  return tubes.some((t, j) => j !== index && isComplete(t, capacity) && t.balls[0] === key);
}

export function completedCount(tubes: readonly Tube[], capacity: number): number {
  return tubes.filter((t) => isComplete(t, capacity)).length;
}

/** Se gana cuando cada color ocupa un tubo entero. */
export function isWon(tubes: readonly Tube[], capacity: number, colors: number): boolean {
  return completedCount(tubes, capacity) === colors;
}

/** En un tubo tapado, las bolitas que no están arriba se ven como «?». */
export function ballHidden(tube: Tube, index: number): boolean {
  return tube.covered && index !== tube.balls.length - 1;
}

export function canPour(tubes: readonly Tube[], from: number, to: number, capacity: number): boolean {
  if (from === to || from < 0 || to < 0 || from >= tubes.length || to >= tubes.length) return false;
  if (!isOpen(tubes, from, capacity) || !isOpen(tubes, to, capacity)) return false;
  const source = tubes[from];
  const dest = tubes[to];
  if (!source.balls.length || dest.balls.length >= capacity) return false;
  const color = source.balls[source.balls.length - 1];
  return dest.balls.length === 0 || dest.balls[dest.balls.length - 1] === color;
}

/** Pasa una sola bolita. Devuelve si el movimiento era legal. */
export function pour(tubes: Tube[], from: number, to: number, capacity: number): boolean {
  if (!canPour(tubes, from, to, capacity)) return false;
  tubes[to].balls.push(tubes[from].balls.pop()!);
  return true;
}

export function legalMoves(tubes: readonly Tube[], capacity: number): Move[] {
  const out: Move[] = [];
  for (let from = 0; from < tubes.length; from++) {
    for (let to = 0; to < tubes.length; to++) {
      if (canPour(tubes, from, to, capacity)) out.push({ from, to });
    }
  }
  return out;
}

/** Firma de las bolitas, para saber si seguimos en el camino del generador. */
export function ballsKey(tubes: readonly Tube[]): string {
  return tubes.map((t) => t.balls.join('.')).join('|');
}

/**
 * Jugada al revés: quita la bolita de arriba de `from` y la deja en `to`.
 * Solo vale si, después, devolverla a `from` sería un movimiento legal
 * y los dos tubos siguen abiertos. Así el camino se puede jugar hacia adelante.
 */
export function canReverse(tubes: Tube[], from: number, to: number, capacity: number): boolean {
  if (from === to || from < 0 || to < 0 || from >= tubes.length || to >= tubes.length) return false;
  const source = tubes[from];
  const dest = tubes[to];
  if (!source.balls.length || dest.balls.length >= capacity) return false;
  const color = source.balls[source.balls.length - 1];
  const below = source.balls.length >= 2 ? source.balls[source.balls.length - 2] : null;
  if (below !== null && below !== color) return false;
  const ball = source.balls.pop()!;
  dest.balls.push(ball);
  const ok = isOpen(tubes, from, capacity) && isOpen(tubes, to, capacity);
  dest.balls.pop();
  source.balls.push(ball);
  return ok;
}
