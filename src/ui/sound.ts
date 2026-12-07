import { load, save } from '../core/storage';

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
 * Base de sonido común a todos los puzzles: sonidos suaves generados al
 * momento (sin archivos) y vibración ligera. Cada puzzle añade los suyos.
 *
 * En iPhone, Safari no permite vibrar desde una web. El único gesto que da
 * una vibración suave es activar un interruptor (iOS 18 o superior), así que
 * se usa uno invisible. En otros móviles se usa la vibración normal.
 */
export class Sound {
  protected ctx: AudioContext | null = null;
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

  protected tone(freq: number, duration: number, opts: { type?: OscillatorType; gain?: number; slide?: number; delay?: number; attack?: number } = {}) {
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
  protected bell(freq: number, opts: { delay?: number; gain?: number; length?: number } = {}) {
    const g = opts.gain ?? 0.09;
    const len = opts.length ?? 0.32;
    this.tone(freq, len, { delay: opts.delay, gain: g, attack: 0.006 });
    this.tone(freq * 2.01, len * 0.45, { delay: opts.delay, gain: g * 0.3, attack: 0.004 });
  }

  /** Soplido de ruido filtrado que sube o baja (arranque, salida). */
  protected whoosh(from: number, to: number, duration: number, gainValue = 0.05, delay = 0) {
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

  protected buzz(ms: number) {
    if (typeof navigator.vibrate === 'function' && this.settings.haptics) navigator.vibrate(ms);
  }
}
