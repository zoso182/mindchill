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
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, duration: number, opts: { type?: OscillatorType; gain?: number; slide?: number; delay?: number } = {}) {
    if (!this.settings.sound || !this.ctx) return;
    const t0 = this.ctx.currentTime + (opts.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slide) osc.frequency.exponentialRampToValueAtTime(freq * opts.slide, t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(opts.gain ?? 0.12, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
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

  move() {
    this.tone(520, 0.12, { slide: 1.5 });
  }

  blocked() {
    this.tone(150, 0.16, { type: 'triangle', gain: 0.16, slide: 0.7 });
  }

  board() {
    const now = performance.now();
    if (now - this.lastTick < 45) return;
    this.lastTick = now;
    this.tone(880 + Math.random() * 120, 0.05, { gain: 0.05 });
  }

  depart() {
    this.tone(330, 0.25, { type: 'triangle', gain: 0.08, slide: 1.8 });
  }

  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, { delay: i * 0.09, gain: 0.1 }));
    this.buzz(30);
  }

  lose() {
    [392, 330, 262].forEach((f, i) => this.tone(f, 0.25, { delay: i * 0.12, type: 'triangle', gain: 0.08 }));
    this.buzz(40);
  }
}
