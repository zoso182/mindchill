const NS = 'http://www.w3.org/2000/svg';

/** Crea un elemento SVG con sus atributos (y lo añade a `parent` si se indica). */
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  parent?: Element,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent?.appendChild(el);
  return el;
}

/** Pose de una pieza: posición, giro y escala. */
export interface Pose {
  x: number;
  y: number;
  angle: number;
  sx?: number;
  sy?: number;
}

export function poseTransform(p: Pose): string {
  return `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.angle.toFixed(1)}deg) scale(${(p.sx ?? 1).toFixed(3)}, ${(p.sy ?? 1).toFixed(3)})`;
}

/** Mueve una pieza; con `instant` salta sin animación. */
export function place(el: SVGGraphicsElement, p: Pose, instant = false): void {
  if (instant) {
    el.style.transition = 'none';
    el.style.transform = poseTransform(p);
    void el.getBoundingClientRect();
    el.style.transition = '';
  } else {
    el.style.transform = poseTransform(p);
  }
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
