/**
 * Medidas de la escena, en coordenadas del dibujo (390 de ancho), no en píxeles.
 * El alto se adapta a la pantalla: lo que sobra es para el aparcamiento.
 *
 *   0–48     De dónde sale la gente (mercado, ferry, edificio de la plaza)
 *   48–206   Acera con la fila de personas
 *   206–298  Calle con los huecos de espera y el carril para llegar a ellos
 *   298–fin  Aparcamiento, rodeado por carriles a los lados y abajo
 */
export const LAYOUT = {
  width: 390,
  height: 700,
  sourceBottom: 48,
  streetTop: 206,
  /** Carril de la calle por donde los vehículos llegan a su hueco. */
  laneY: 282,
  bays: { cy: 238, w: 26, h: 52, step: 34, tilt: 18, scale: 0.5 },
  /** Zona interior donde están aparcados los vehículos. */
  lot: { x: 32, y: 304, w: 326, h: 362 },
  /** Carriles alrededor del aparcamiento. */
  lanes: { left: 17, right: 373, bottom: 685 },
  /** Celda más grande permitida: en niveles fáciles prima el espacio libre. */
  maxCell: 40,
  /** Inicio de la fila (mirando a los huecos) y puerta por donde sale la gente. */
  queueHead: { x: 195, y: 196 },
  door: { x: 32, y: 40 },
  personGap: 18,
  personScale: 1.25,
};

export const MIN_HEIGHT = 620;
export const MAX_HEIGHT = 860;

/** Ajusta el alto de la escena a la proporción de la pantalla. */
export function setSceneHeight(height: number): void {
  const h = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, height)));
  LAYOUT.height = h;
  LAYOUT.lot.h = h - LAYOUT.lot.y - 34;
  LAYOUT.lanes.bottom = h - 15;
}
