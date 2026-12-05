/** Geometría de los recorridos: caminos suaves y giros. */

export interface Pt {
  x: number;
  y: number;
}

/** Ángulo de una dirección de avance; 0 = hacia arriba, en grados, sentido horario. */
export function heading(dx: number, dy: number): number {
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

/** Ajusta cada ángulo para que el giro respecto al anterior sea el más corto. */
export function unwrap(angles: number[]): number[] {
  const out: number[] = [];
  for (const a of angles) {
    if (!out.length) {
      out.push(a);
      continue;
    }
    let v = a;
    const prev = out[out.length - 1];
    while (v - prev > 180) v -= 360;
    while (v - prev < -180) v += 360;
    out.push(v);
  }
  return out;
}

const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * Recorre una línea quebrada redondeando las esquinas (radio `r`)
 * y devuelve puntos cada `step` unidades.
 */
export function smoothPath(points: Pt[], r = 16, step = 4): Pt[] {
  const clean = points.filter((p, i) => i === 0 || dist(p, points[i - 1]) > 0.5);
  if (clean.length < 2) return clean;
  const dense: Pt[] = [clean[0]];
  const lineTo = (to: Pt) => {
    const from = dense[dense.length - 1];
    const n = Math.max(1, Math.ceil(dist(from, to) / step));
    for (let i = 1; i <= n; i++) dense.push({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n });
  };
  for (let i = 1; i < clean.length; i++) {
    const p = clean[i];
    const next = clean[i + 1];
    if (!next) {
      lineTo(p);
      break;
    }
    const prev = clean[i - 1];
    const rr = Math.min(r, dist(prev, p) / 2, dist(p, next) / 2);
    const a = { x: p.x + ((prev.x - p.x) * rr) / dist(prev, p), y: p.y + ((prev.y - p.y) * rr) / dist(prev, p) };
    const b = { x: p.x + ((next.x - p.x) * rr) / dist(p, next), y: p.y + ((next.y - p.y) * rr) / dist(p, next) };
    lineTo(a);
    // Curva suave (Bézier cuadrática) con la esquina como punto de control.
    const n = Math.max(2, Math.ceil((rr * 1.6) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      dense.push({ x: u * u * a.x + 2 * u * t * p.x + t * t * b.x, y: u * u * a.y + 2 * u * t * p.y + t * t * b.y });
    }
  }
  return dense;
}

/** Largo total de un recorrido. */
export function pathLength(points: Pt[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

/** Posiciones repartidas cada `gap` unidades a lo largo del recorrido. */
export function spaced(points: Pt[], gap: number): Pt[] {
  const out: Pt[] = [points[0]];
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    acc += dist(points[i - 1], points[i]);
    if (acc >= gap) {
      out.push(points[i]);
      acc -= gap;
    }
  }
  return out;
}
