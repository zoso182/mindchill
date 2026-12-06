import { load, save } from '../../../core/storage';

export interface Settings {
  sound: boolean;
  haptics: boolean;
}

const KEY = 'settings';

export function loadSettings(): Settings {
  return { sound: true, haptics: true, ...load<Partial<Settings>>(KEY, {}) };
}

export function saveSettings(s: Settings): void {
  save(KEY, s);
}

/**
 * Sonidos suaves generados al momento (sin archivos) y vibración ligera.
 *
 * En iPhone, Safari no permite vibrar desde una web. El único gesto que da
 * una vibración suave es activar un interruptor (iOS 18 o superior), así que
 * se usa uno invisible. En otros móviles se usa la vibración normal.
 */
export class Feedback {
  private ctx: AudioContext | null = null;
  private lastTick = 0;
  private hapticLabel: HTMLLabelElement;

  constructor(public settings: Settings) {
    this.hapticLabel = document.createElement('label');
    this.hapticLabel.className = 'haptic';
    this.hapticLabel.setAttribute('aria-hidden', 'true');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    this.hapticLabel.appendChild(input);
    document.body.appendChild(this.hapticLabel);
  }

  destroy(): void {
    this.hapticLabel.remove();
    void this.ctx?.close();
  }

  /** Hay que llamarlo dentro de un toque: los navegadores solo dejan sonar tras un gesto. */
  unlock(): void {
    if (!this.settings.sound) return;
    if (!this.ctx) this.setup(new AudioContext());
    if (this.ctx!.state === 'suspended') void this.ctx!.resume();
  }

  /** Salida común: un filtro que suaviza los agudos y un eco corto que da espacio. */
  private out!: AudioNode;
  private noise!: AudioBuffer;

  private setup(ctx: AudioContext): void {
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 4200;
    master.connect(soft).connect(ctx.destination);
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.17;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.2;
    master.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(wet).connect(soft);
    this.out = master;
    // Ruido suave (para el "fsss" al arrancar).
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  private tone(freq: number, duration: number, opts: { type?: OscillatorType; gain?: number; slide?: number; delay?: number; attack?: number } = {}) {
    if (!this.settings.sound || !this.ctx) return;
    const t0 = this.ctx.currentTime + (opts.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slide) osc.frequency.exponentialRampToValueAtTime(freq * opts.slide, t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(opts.gain ?? 0.12, t0 + (opts.attack ?? 0.012));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(this.out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** Campanita: nota con un armónico suave encima (suena a marimba). */
  private bell(freq: number, opts: { delay?: number; gain?: number; length?: number } = {}) {
    const g = opts.gain ?? 0.09;
    const len = opts.length ?? 0.32;
    this.tone(freq, len, { delay: opts.delay, gain: g, attack: 0.006 });
    this.tone(freq * 2.01, len * 0.45, { delay: opts.delay, gain: g * 0.3, attack: 0.004 });
  }

  /** Soplido de ruido filtrado que sube o baja (arranque, salida). */
  private whoosh(from: number, to: number, duration: number, gainValue = 0.05, delay = 0) {
    if (!this.settings.sound || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + duration * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  /**
   * Vibración. En iPhone solo funciona si se llama en el mismo instante del
   * toque (no después de una espera), por eso la pantalla la pide al soltar el dedo.
   */
  haptic(ms = 10) {
    if (!this.settings.haptics) return;
    if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    else this.hapticLabel.click();
  }

  private buzz(ms: number) {
    if (typeof navigator.vibrate === 'function' && this.settings.haptics) navigator.vibrate(ms);
  }

  /** El coche arranca: un soplido corto y un ronroneo grave. */
  move() {
    this.whoosh(500, 1800, 0.22, 0.045);
    this.tone(110, 0.16, { type: 'triangle', gain: 0.06, slide: 1.4 });
  }

  /** Choque o candado: un "toc" blando, sin dramatismo. */
  blocked() {
    this.tone(190, 0.14, { gain: 0.15, slide: 0.6, attack: 0.004 });
    this.whoosh(260, 160, 0.08, 0.03);
  }

  /**
   * Alguien se sienta. Con `seat` (1, 2, 3…), cada asiento suena una nota más
   * alta de una escala pentatónica: llenar un coche es una pequeña melodía.
   */
  board(seat = 0) {
    const now = performance.now();
    if (now - this.lastTick < 45) return;
    this.lastTick = now;
    const scale = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349.3];
    const f = seat > 0 ? scale[(seat - 1) % scale.length] : 880 + Math.random() * 120;
    this.bell(f, { gain: 0.06, length: 0.2 });
  }

  /** Coche lleno se va: dos bocinazos amables y un soplido que se aleja. */
  depart() {
    this.tone(392, 0.09, { type: 'triangle', gain: 0.07 });
    this.tone(494, 0.13, { type: 'triangle', gain: 0.07, delay: 0.12 });
    this.whoosh(1400, 400, 0.45, 0.035, 0.12);
  }

  /** Poder: un destello brillante que sube. */
  power() {
    [784, 988, 1175, 1568].forEach((f, i) => this.bell(f, { delay: i * 0.05, gain: 0.05, length: 0.4 }));
  }

  /** Deshacer: un soplido hacia atrás. */
  undo() {
    this.whoosh(1600, 500, 0.18, 0.03);
  }

  win() {
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.bell(f, { delay: i * 0.1, gain: 0.09, length: 0.5 }));
    this.tone(261.6, 1.1, { gain: 0.05, attack: 0.08, delay: 0.05 });
    this.buzz(30);
  }

  lose() {
    [392, 330, 262].forEach((f, i) => this.bell(f, { delay: i * 0.16, gain: 0.07, length: 0.45 }));
    this.buzz(40);
  }
}
