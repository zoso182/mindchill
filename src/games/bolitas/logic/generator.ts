import { difficultyIndex, levelSeed } from '../../../core/difficulty';
import { createRng, type Rng } from '../../../core/rng';
import { DIFFICULTIES, type Difficulty } from '../config';
import { ballsKey, canReverse, cloneTubes, isComplete, isWon, pour } from './rules';
import type { Level, Move, Tube } from './types';

/**
 * Generador de niveles infinitos con solución garantizada.
 *
 * Se parte de tubos ya ordenados y se aplican jugadas al revés.
 * Cada una deshace un movimiento legal, así que al invertirlas se gana.
 *
 * La sal es solo de Bolitas. No usa la de Coches ni la de Tuberías,
 * y el orden en que se pide el azar forma parte del nivel: no cambiarlo.
 */
const SALT = 0xb0117a51;

export function difficultyFor(level: number): Difficulty {
  return DIFFICULTIES[difficultyIndex(level, SALT)];
}

export function generateLevel(number: number): Level {
  const difficulty = difficultyFor(number);
  for (let attempt = 0; attempt < 48; attempt++) {
    const rng = createRng((levelSeed(number) ^ SALT) + attempt * 7919);
    const built = scramble(rng, difficulty);
    if (built) return { number, difficulty, capacity: difficulty.capacity, colors: difficulty.colors, ...built };
  }
  // Último recurso, también con semilla fija: un desorden mínimo que sí se puede deshacer.
  const rng = createRng(levelSeed(number) ^ SALT ^ 0x5a17);
  const built = fallback(rng, difficulty);
  return { number, difficulty, capacity: difficulty.capacity, colors: difficulty.colors, ...built };
}

function solvedTubes(d: Difficulty): Tube[] {
  const tubes: Tube[] = [];
  for (let color = 0; color < d.colors; color++) {
    tubes.push({ balls: Array.from({ length: d.capacity }, () => color), lock: null, covered: false });
  }
  for (let i = 0; i < d.empty; i++) tubes.push({ balls: [], lock: null, covered: false });
  return tubes;
}

/** Elige qué tubos llevan candado y de qué color es la llave (un color que no está en ese tubo). */
function placeLocks(rng: Rng, tubes: Tube[], d: Difficulty): number[] {
  const order = rng.shuffle(tubes.map((_, i) => i).filter((i) => i < d.colors));
  const locked = order.slice(0, d.locked);
  const keys = order.slice(d.locked);
  locked.forEach((index, n) => {
    tubes[index].lock = keys[n];
  });
  return locked;
}

function scramble(rng: Rng, d: Difficulty): { tubes: Tube[]; solution: Move[] } | null {
  const tubes = solvedTubes(d);
  const locked = placeLocks(rng, tubes, d);
  const keys = locked.map((i) => tubes[i].lock!);
  const rev: Move[] = [];
  const recent: string[] = [ballsKey(tubes)];

  const keysIntact = () => keys.every((key) => tubes.some((t) => isComplete(t, d.capacity) && t.balls[0] === key));

  const options = (protectKeys: boolean, freezeLocked: boolean): Move[] => {
    const out: Move[] = [];
    for (let from = 0; from < tubes.length; from++) {
      for (let to = 0; to < tubes.length; to++) {
        if (freezeLocked && (tubes[from].lock !== null || tubes[to].lock !== null)) continue;
        if (!canReverse(tubes, from, to, d.capacity)) continue;
        if (protectKeys) {
          const ball = tubes[from].balls.pop()!;
          tubes[to].balls.push(ball);
          const ok = keysIntact();
          tubes[to].balls.pop();
          tubes[from].balls.push(ball);
          if (!ok) continue;
        }
        const last = rev[rev.length - 1];
        if (last && last.from === to && last.to === from) continue;
        out.push({ from, to });
      }
    }
    return out.filter((m) => !recent.includes(afterKey(tubes, m)));
  };

  const apply = (m: Move) => {
    tubes[m.to].balls.push(tubes[m.from].balls.pop()!);
    rev.push(m);
    recent.push(ballsKey(tubes));
    if (recent.length > 8) recent.shift();
  };

  const weight = (m: Move): number => {
    const color = tubes[m.from].balls[tubes[m.from].balls.length - 1];
    const dest = tubes[m.to];
    const source = tubes[m.from];
    let score = 1;
    if (dest.lock !== null && dest.balls.length > 0 && dest.balls[dest.balls.length - 1] !== color) score += 6;
    if (source.lock !== null && source.balls.length > 2) score += 2;
    if (source.lock !== null && source.balls.length <= 2) score *= 0.15;
    if (isComplete(source, d.capacity)) score += 3;
    if (!dest.balls.length) {
      const empties = tubes.filter((t) => t.balls.length === 0).length;
      score += empties > 1 ? 2 : 0.05;
    } else if (dest.balls[dest.balls.length - 1] !== color) score += 3;
    return score;
  };

  const pick = (list: Move[]): Move | null => {
    if (!list.length) return null;
    const weighted = list.map((item) => ({ item, w: weight(item) }));
    const total = weighted.reduce((sum, it) => sum + it.w, 0);
    let roll = rng.next() * total;
    for (const it of weighted) {
      roll -= it.w;
      if (roll <= 0) return it.item;
    }
    return weighted[weighted.length - 1].item;
  };

  // Primero se mezclan los tubos con candado, mientras su llave sigue completa y por eso están abiertos.
  for (const index of locked) {
    let guard = 0;
    while (guard++ < d.capacity * 4 && new Set(tubes[index].balls).size < 2) {
      const open = options(true, false);
      const colorOf = (m: Move) => tubes[m.from].balls[tubes[m.from].balls.length - 1];
      const bury = open.filter((m) => m.to === index && tubes[index].balls.length > 0 && colorOf(m) !== tubes[index].balls[tubes[index].balls.length - 1]);
      const out = open.filter((m) => m.from === index && tubes[index].balls.length > 1);
      const onto = open.filter((m) => m.to === index);
      const choice = pick(bury.length ? bury : out.length ? out : onto);
      if (!choice) break;
      apply(choice);
    }
  }
  if (locked.some((i) => new Set(tubes[i].balls).size < 2 || tubes[i].balls.length < 2)) return null;

  // El resto del desorden no vuelve a tocar los tubos con candado: se quedan como quedaron.
  const goal = Math.max(12, d.colors * d.capacity * 2);
  let idle = 0;
  while (rev.length < goal + locked.length * 2 && idle < 4) {
    const choice = pick(options(false, true));
    if (!choice) {
      idle++;
      recent.splice(0, recent.length);
      continue;
    }
    idle = 0;
    apply(choice);
  }

  if (!finish(rng, tubes, d, rev)) return null;
  return pack(tubes, rev, d);
}

/** Tubos tapados: solo entre tubos abiertos, con al menos dos bolitas y sin estar ya resueltos. */
function finish(rng: Rng, tubes: Tube[], d: Difficulty, rev: Move[]): boolean {
  if (isWon(tubes, d.capacity, d.colors)) return false;
  if (!tubes.some((t) => t.balls.length === 0)) return false;
  if (tubes.some((t) => t.lock !== null && (new Set(t.balls).size < 2 || t.balls.length < 2))) return false;
  if (!tubes.some((t) => new Set(t.balls).size > 1)) return false;
  const candidates = tubes
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.lock === null && !isComplete(t, d.capacity) && t.balls.length >= 2);
  if (candidates.length < d.covered) return false;
  for (const { i } of rng.shuffle(candidates).slice(0, d.covered)) tubes[i].covered = true;
  for (const tube of tubes) tube.hidden = tube.balls.map((_, k) => tube.covered && k !== tube.balls.length - 1);
  // `rev` ya está armado; aquí solo se comprueba que no hayamos dejado el nivel resuelto.
  return rev.length > 0;
}

function pack(tubes: Tube[], rev: Move[], d: Difficulty): { tubes: Tube[]; solution: Move[] } | null {
  const scrambled = cloneTubes(tubes);
  const solution = rev.map((m) => ({ from: m.to, to: m.from })).reverse();
  if (!solution.length || isWon(scrambled, d.capacity, d.colors)) return null;
  const sim = cloneTubes(scrambled);
  for (const move of solution) {
    if (!pour(sim, move.from, move.to, d.capacity)) return null;
  }
  if (!isWon(sim, d.capacity, d.colors)) return null;
  return { tubes: scrambled, solution };
}

/** Si el azar no mezcla bien, se hacen unos pocos cambios seguros y se comprueba la solución. */
function fallback(rng: Rng, d: Difficulty): { tubes: Tube[]; solution: Move[] } {
  const tubes = solvedTubes(d);
  placeLocks(rng, tubes, d);
  const rev: Move[] = [];
  const recent: string[] = [];
  const apply = (m: Move) => {
    tubes[m.to].balls.push(tubes[m.from].balls.pop()!);
    rev.push(m);
    recent.push(ballsKey(tubes));
  };
  for (let n = 0; n < d.colors * d.capacity && rev.length < 8; n++) {
    const moves: Move[] = [];
    for (let from = 0; from < tubes.length; from++) {
      if (tubes[from].lock !== null) continue;
      for (let to = 0; to < tubes.length; to++) {
        if (tubes[to].lock !== null) continue;
        if (!canReverse(tubes, from, to, d.capacity)) continue;
        if (recent.includes(afterKey(tubes, { from, to }))) continue;
        moves.push({ from, to });
      }
    }
    if (!moves.length) break;
    apply(rng.pick(moves));
  }
  const packed = pack(tubes, rev, d);
  if (!packed) throw new Error(`Bolitas: no pude armar el nivel (${d.id})`);
  return packed;
}

function afterKey(tubes: readonly Tube[], m: Move): string {
  const next = cloneTubes(tubes);
  next[m.to].balls.push(next[m.from].balls.pop()!);
  return ballsKey(next);
}
