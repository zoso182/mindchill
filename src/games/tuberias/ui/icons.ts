import { ICON as BASE, stroke } from '../../../ui/icons';

export { stars } from '../../../ui/icons';

/** Iconos de Tuberías: los comunes más los de sus poderes (mismo estilo de línea que Coches). */
export const ICON = {
  ...BASE,
  giro: stroke('M20 12a8 8 0 11-2.4-5.7M20 3.5v3.8h-3.8M9 8.5v2.2a2.3 2.3 0 002.3 2.3h2.2'),
  fontanero: stroke('M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.8-3.8a6 6 0 01-7.9 7.9l-6.9 6.9a2.1 2.1 0 01-3-3l6.9-6.9a6 6 0 017.9-7.9z'),
  presion: stroke('M4 17a8 8 0 1116 0M12 17l3.5-4.5M7.5 12.5l1 .6M12 9v1.2M16.5 12.5l-1 .6'),
  valvula: stroke('M12 3.5a3.5 3.5 0 110 7 3.5 3.5 0 110-7M12 1.5v2M12 10.5v4M3 14.5h18v5H3zM8.5 7h7'),
};
