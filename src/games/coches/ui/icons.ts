/** Iconos en línea (trazos simples, heredan el color del texto). */
const stroke = (d: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="${d}"/></svg>`;

export const ICON = {
  back: stroke('M15 18l-6-6 6-6'),
  settings: stroke('M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6'),
  undo: stroke('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3'),
  hint: stroke('M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z'),
  restart: stroke('M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8M3 3v5h5'),
  hueco: stroke('M8 3h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V5a2 2 0 012-2zM12 9v6M9 12h6'),
  grua: stroke('M4 3h16M12 3v8M12 11c2.2 0 3.5 1.5 3.5 3.5S14 18 12 18s-3.5-1.4-3.5-3.2'),
  ordenar: stroke('M4 7h11M4 7l3-3M4 7l3 3M20 17H9M20 17l-3-3M20 17l-3 3'),
  rellenar: stroke('M5 10v9a1 1 0 001 1h12a1 1 0 001-1v-9M8 9l4-4 4 4M12 5v10'),
  iman: stroke('M6 4h4v8a2 2 0 004 0V4h4v8a6 6 0 01-12 0zM6 8h4M14 8h4'),
  revelar: stroke('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z'),
  key: stroke('M8 15a4 4 0 110-8 4 4 0 010 8zM12 11h9M18 11v3M21 11v2'),
  special: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico fill special-star"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>`,
  levels: stroke('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'),
  play: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico fill"><path d="M8 5.5v13a1 1 0 001.5.9l10.4-6.5a1 1 0 000-1.8L9.5 4.6A1 1 0 008 5.5z"/></svg>`,
  lock: stroke('M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 017 0v3'),
  check: stroke('M5 12.5l4.5 4.5L19 7'),
  fast: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico fill"><path d="M3 6.5v11a.8.8 0 001.3.6l7.2-5.5a.8.8 0 000-1.2L4.3 5.9A.8.8 0 003 6.5zM12 6.5v11a.8.8 0 001.3.6l7.2-5.5a.8.8 0 000-1.2l-7.2-5.5a.8.8 0 00-1.3.6z"/></svg>`,
  person: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>`,
};

export function stars(count: number, fire: boolean, size = 14): string {
  const star = (on: boolean) =>
    `<svg class="star${on ? ' on' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>`;
  const flame = `<svg class="fire" width="${size + 2}" height="${size + 2}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.5 5.5 4.5 10.5a4.5 4.5 0 01-9 0c0-2 1-3.4 2-4.4 0 1.7.8 2.9 2 3.4C11 8.5 11 5 12 2z"/></svg>`;
  return `<span class="stars" aria-label="${count} estrellas${fire ? ' y fuego' : ''}">${Array.from({ length: count }, () => star(true)).join('')}${fire ? flame : ''}</span>`;
}
