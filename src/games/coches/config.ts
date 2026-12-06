/**
 * Datos de diseño del puzzle "Coches" (ver docs/diseno.md).
 * Todo lo que se ajusta al equilibrar el juego vive aquí.
 */

export type VehicleKind = 'auto' | 'van' | 'bus' | 'ambulancia' | 'bomberos';

/** Capacidades en múltiplos de 4: así los pasajeros llegan en bloques que encajan. */
/**
 * `length` es lo que ocupa en el aparcamiento, en celdas. Prima que se vean
 * bien sobre la medida exacta: el dibujo nunca se estira para llenar celdas.
 */
export const VEHICLES: Record<VehicleKind, { name: string; capacity: number; length: number }> = {
  auto: { name: 'Auto descapotable', capacity: 4, length: 2 },
  van: { name: 'Van', capacity: 8, length: 2 },
  bus: { name: 'Bus', capacity: 12, length: 3 },
  ambulancia: { name: 'Ambulancia', capacity: 4, length: 2 },
  bomberos: { name: 'Camión de bomberos', capacity: 8, length: 3 },
};

/** Vehículos de emergencia: su color es el de su gente (médicos o bomberos). */
export const EMERGENCY = {
  ambulancia: 'medico',
  bomberos: 'bombero',
} as const satisfies Partial<Record<VehicleKind, string>>;
export const isEmergency = (kind: VehicleKind): boolean => kind in EMERGENCY;
/** Jugadas extra que se ofrecen si se acaba el plazo de una emergencia. */
export const EXTRA_MOVES = 5;

/** 12 colores, en el orden en que se van sumando al subir la dificultad. */
export const COLORS = [
  { id: 'coral', name: 'Coral', hex: '#EF6B6B' },
  { id: 'amarillo', name: 'Amarillo', hex: '#F2CF4A' },
  { id: 'verde', name: 'Verde', hex: '#52B879' },
  { id: 'azul', name: 'Azul', hex: '#4D7BE0' },
  { id: 'naranja', name: 'Naranja', hex: '#F39A4A' },
  { id: 'violeta', name: 'Violeta', hex: '#9370DB' },
  { id: 'celeste', name: 'Celeste', hex: '#6CC6F0' },
  { id: 'rosa', name: 'Rosa', hex: '#F08DC0' },
  { id: 'lima', name: 'Lima', hex: '#B5DB5C' },
  { id: 'marron', name: 'Marrón', hex: '#A8774E' },
  { id: 'turquesa', name: 'Turquesa', hex: '#00B8B0' },
  { id: 'grafito', name: 'Grafito', hex: '#4A4F5C' },
] as const;

/** Colores de la gente de emergencias (no entran en la paleta normal). */
export const EMERGENCY_COLORS = [
  { id: 'medico', name: 'Médicos', hex: '#F4F5F7' },
  { id: 'bombero', name: 'Bomberos', hex: '#D9402F' },
] as const;

export type ColorId = (typeof COLORS)[number]['id'] | (typeof EMERGENCY_COLORS)[number]['id'];
export const ALL_COLORS: readonly { id: ColorId; name: string; hex: string }[] = [...COLORS, ...EMERGENCY_COLORS];

/**
 * Personas de la fila que se ven en pantalla (las demás esperan dentro).
 * Médicos y bomberos suben desde cualquiera de estos puestos.
 */
export const QUEUE_VISIBLE = 72;

export type DifficultyId = 'super-facil' | 'facil' | 'medio' | 'avanzado' | 'dificil' | 'goat';

export interface Difficulty {
  id: DifficultyId;
  name: string;
  /** Estrellas que se muestran (GOAT: 5 + fuego). */
  stars: number;
  fire: boolean;
  /** Cuántos colores distintos aparecen. */
  colors: number;
  /** Huecos de espera disponibles. Menos huecos = más presión. */
  slots: number;
  /** Rango aproximado de vehículos en el aparcamiento. */
  vehicles: [min: number, max: number];
  /** 0 = nada enredado, 1 = muy enredado (cuántos coches bloquean a otros). */
  tangle: number;
  /** Proporción de vehículos en diagonal. */
  diagonal: number;
  /** Proporción de vehículos bloqueados que empiezan ocultos (sin ver su color). */
  hidden: number;
  /** Obstáculos fijos (conos, marcha, incendio): mínimo y máximo. */
  obstacles: [min: number, max: number];
  /** Coches con candado (salen cuando se va el que tiene la llave). Promedio: 0,4 = en 4 de cada 10 niveles. */
  locks: number;
  /** Probabilidad de niebla sobre la fila (solo se ven las primeras personas). */
  fog: number;
  /** Probabilidad de una emergencia (ambulancia o bomberos). */
  emergency: number;
  /** Jugadas de margen sobre el plan para sacar la emergencia. */
  emergencySlack: number;
}

/**
 * Valores de partida: se ajustarán jugando. La dificultad sale más del enredo
 * (quién tapa a quién) y de los huecos que de la cantidad de vehículos, para
 * que nunca quede todo tan pequeño que cueste tocar.
 */
export const DIFFICULTIES: readonly Difficulty[] = [
  { id: 'super-facil', name: 'Súper fácil', stars: 1, fire: false, colors: 4, slots: 7, vehicles: [10, 14], tangle: 0.15, diagonal: 0, hidden: 0, obstacles: [0, 0], locks: 0, fog: 0, emergency: 0, emergencySlack: 8 },
  { id: 'facil', name: 'Fácil', stars: 2, fire: false, colors: 5, slots: 7, vehicles: [14, 20], tangle: 0.3, diagonal: 0, hidden: 0, obstacles: [0, 1], locks: 0, fog: 0, emergency: 0, emergencySlack: 8 },
  { id: 'medio', name: 'Medio', stars: 3, fire: false, colors: 6, slots: 6, vehicles: [20, 28], tangle: 0.45, diagonal: 0, hidden: 0, obstacles: [0, 1], locks: 0.4, fog: 0, emergency: 0.2, emergencySlack: 7 },
  { id: 'avanzado', name: 'Avanzado', stars: 4, fire: false, colors: 8, slots: 6, vehicles: [26, 34], tangle: 0.6, diagonal: 0.15, hidden: 0.15, obstacles: [1, 2], locks: 0.8, fog: 0.15, emergency: 0.3, emergencySlack: 6 },
  { id: 'dificil', name: 'Difícil', stars: 5, fire: false, colors: 10, slots: 5, vehicles: [28, 36], tangle: 0.75, diagonal: 0.25, hidden: 0.3, obstacles: [1, 2], locks: 1.3, fog: 0.25, emergency: 0.35, emergencySlack: 5 },
  { id: 'goat', name: 'GOAT', stars: 5, fire: true, colors: 12, slots: 5, vehicles: [32, 40], tangle: 0.9, diagonal: 0.35, hidden: 0.45, obstacles: [2, 3], locks: 1.8, fog: 0.35, emergency: 0.4, emergencySlack: 4 },
];

/** Ambientes disponibles; cada nivel toca uno al azar (siempre de noche). */
export const SCENERIES = ['calle', 'muelle', 'plaza', 'aeropuerto', 'terminal', 'estadio', 'mall', 'barrio', 'callejon'] as const;
export type SceneryId = (typeof SCENERIES)[number];

/**
 * Niveles especiales: de vez en cuando un nivel cambia una regla del
 * generador para sorprender.
 */
export const SPECIALS = {
  lleno: { name: 'Aparcamiento lleno', description: 'No cabe ni un coche más.' },
  diagonal: { name: 'Todo en diagonal', description: 'Todos aparcaron torcidos.' },
  grandes: { name: 'Solo grandes', description: 'Hoy solo vienen vans y buses.' },
  misterio: { name: 'Misterio', description: 'Los coches tapados no muestran su color.' },
  niebla: { name: 'Niebla', description: 'Solo se ve a las primeras personas de la fila.' },
  obras: { name: 'Día de obras', description: 'Conos, marchas y bomberos por todas partes.' },
} as const;
export type SpecialId = keyof typeof SPECIALS;

/** Obstáculos fijos del aparcamiento: ocupan celdas y nunca se mueven. */
export const OBSTACLES = {
  obras: { name: 'Obras', w: 1, h: 2 },
  marcha: { name: 'Marcha', w: 2, h: 2 },
  incendio: { name: 'Incendio', w: 2, h: 2 },
  /** Grandes: solo desde Avanzado (o en "Día de obras"). Pueden desviar a varios a la vez. */
  'gran-marcha': { name: 'Gran marcha', w: 3, h: 2, big: true },
  'obra-larga': { name: 'Obra larga', w: 1, h: 3, big: true },
} as const;
export type ObstacleKind = keyof typeof OBSTACLES;

/** Personas que se ven con niebla. */
export const FOG_VISIBLE = 8;

/**
 * Poderes: se empieza con 10 de cada uno; al superar un nivel por primera vez
 * se gana uno de cada, y al repetirlo se elige uno.
 */
export const POWERS = {
  hueco: { name: 'Hueco extra', description: 'Un hueco de espera más en este nivel.' },
  grua: { name: 'Grúa', description: 'Toca un coche: la grúa lo saca aunque esté bloqueado y se lleva a los primeros de su color.' },
  ordenar: { name: 'Ordenar', description: 'Reparte los colores para que los coches libres sean los que la fila necesita ya.' },
  rellenar: { name: 'Rellenar', description: 'Los coches de los huecos se llenan con gente de su color y se van.' },
  iman: { name: 'Imán', description: 'Durante 15 segundos, los coches aparcados atraen a los de su color entre las primeras 24 personas.' },
  revelar: { name: 'Revelar', description: 'Muestra el color de los coches ocultos y quita la niebla.' },
} as const;
export type PowerId = keyof typeof POWERS;

/** Nivel desde el que aparece cada poder: al principio solo uno, luego llegan los demás. */
export const POWER_UNLOCK: Record<PowerId, number> = { hueco: 1, grua: 4, ordenar: 6, rellenar: 9, iman: 12, revelar: 15 };
export const STARTING_POWERS = 10;

/** Imán: cuánto dura y hasta dónde llega en la fila. */
export const MAGNET = { seconds: 15, reach: 24 };
