import { ICON as BASE, stroke } from '../../../ui/icons';

export { stars } from '../../../ui/icons';

/** Iconos de Bolitas: los de siempre, más los de sus poderes (el mismo trazo fino). */
export const ICON = {
  ...BASE,
  tubo: stroke('M4 3h8M5 3v14a3 3 0 006 0V3M18 13v6M15 16h6'),
  bolitas: stroke('M6 14.5a3 3 0 100 6 3 3 0 000-6M16 14.5a3 3 0 100 6 3 3 0 000-6M11 3.5a3 3 0 100 6 3 3 0 000-6'),
  descubrir: stroke('M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6'),
  guia: stroke('M5 17c3-6 5.5-6 8-6s5 1 7-4M5 17.4a1.4 1.4 0 100-2.8 1.4 1.4 0 000 2.8M20 7.4a1.4 1.4 0 100-2.8 1.4 1.4 0 000 2.8'),
  ball: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
};
