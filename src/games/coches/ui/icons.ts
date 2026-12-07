import { ICON as BASE, stroke } from '../../../ui/icons';

export { stars } from '../../../ui/icons';

/** Iconos de Coches: los comunes más los de sus poderes. */
export const ICON = {
  ...BASE,
  hueco: stroke('M8 3h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V5a2 2 0 012-2zM12 9v6M9 12h6'),
  grua: stroke('M4 3h16M12 3v8M12 11c2.2 0 3.5 1.5 3.5 3.5S14 18 12 18s-3.5-1.4-3.5-3.2'),
  ordenar: stroke('M4 7h11M4 7l3-3M4 7l3 3M20 17H9M20 17l-3-3M20 17l-3 3'),
  rellenar: stroke('M5 10v9a1 1 0 001 1h12a1 1 0 001-1v-9M8 9l4-4 4 4M12 5v10'),
  iman: stroke('M6 4h4v8a2 2 0 004 0V4h4v8a6 6 0 01-12 0zM6 8h4M14 8h4'),
  revelar: stroke('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z'),
};
