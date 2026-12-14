import { cloneTubes, isComplete, isWon, legalMoves, pour } from './rules';
import type { Move, Tube } from './types';

/**
 * Qué tan desordenado está el tablero. Cero no significa resuelto:
 * solo sirve para elegir jugadas que van hacia tubos de un solo color.
 */
export function disorder(tubes: readonly Tube[]): number {
  let score = 0;
  for (const tube of tubes) {
    if (!tube.balls.length) continue;
    let run = 1;
    while (run < tube.balls.length && tube.balls[run] === tube.balls[0]) run++;
    score += (tube.balls.length - run) * 2;
    score += new Set(tube.balls).size - 1;
  }
  return score;
}

/**
 * Hasta `limit` jugadas que bajan el desorden. No promete el camino más corto:
 * es la ayuda de «3 Bolitas» cuando el jugador se salió de la solución.
 */
export function planMoves(start: readonly Tube[], capacity: number, colors: number, limit: number): Move[] {
  if (limit <= 0 || isWon(start, capacity, colors)) return [];
  const seen = new Set<string>([key(start)]);
  type Node = { tubes: Tube[]; moves: Move[]; h: number };
  let pool: Node[] = [{ tubes: cloneTubes(start), moves: [], h: disorder(start) }];
  let best = pool[0];
  let nodes = 0;
  while (pool.length && nodes < 700) {
    pool.sort((a, b) => a.h + a.moves.length * 0.15 - (b.h + b.moves.length * 0.15));
    const node = pool.shift()!;
    if (node.moves.length >= 5) continue;
    nodes++;
    const all = legalMoves(node.tubes, capacity);
    const calm = all.filter((m) => !isComplete(node.tubes[m.from], capacity));
    for (const move of calm.length ? calm : all) {
      const tubes = cloneTubes(node.tubes);
      pour(tubes, move.from, move.to, capacity);
      const id = key(tubes);
      if (seen.has(id)) continue;
      seen.add(id);
      const h = isWon(tubes, capacity, colors) ? -1 : disorder(tubes);
      const next: Node = { tubes, moves: [...node.moves, move], h };
      if (h < best.h) best = next;
      if (h < 0) return next.moves.slice(0, limit);
      if (next.moves.length < 5) pool.push(next);
    }
    if (pool.length > 70) pool.length = 70;
  }
  if (best.moves.length) return best.moves.slice(0, limit);
  const fallback = legalMoves(start, capacity).find((m) => !isComplete(start[m.from], capacity));
  return fallback ? [fallback] : [];
}

function key(tubes: readonly Tube[]): string {
  return tubes.map((t) => t.balls.join('.')).join('|');
}
