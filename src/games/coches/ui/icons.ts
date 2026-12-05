/** Iconos en línea (trazos simples, heredan el color del texto). */
const stroke = (d: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="${d}"/></svg>`;

export const ICON = {
  back: stroke('M15 18l-6-6 6-6'),
  settings: stroke('M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6'),
  undo: stroke('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3'),
  hint: stroke('M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z'),
  restart: stroke('M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8M3 3v5h5'),
  person: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>`,
};

export function stars(count: number, fire: boolean, size = 14): string {
  const star = (on: boolean) =>
    `<svg class="star${on ? ' on' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>`;
  const flame = `<svg class="fire" width="${size + 2}" height="${size + 2}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.5 5.5 4.5 10.5a4.5 4.5 0 01-9 0c0-2 1-3.4 2-4.4 0 1.7.8 2.9 2 3.4C11 8.5 11 5 12 2z"/></svg>`;
  return `<span class="stars" aria-label="${count} estrellas${fire ? ' y fuego' : ''}">${Array.from({ length: count }, () => star(true)).join('')}${fire ? flame : ''}</span>`;
}
