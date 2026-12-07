import { Sound } from '../../../ui/sound';

/** Sonidos de Tuberías: suaves, sin música. */
export class Feedback extends Sound {
  private lastFlow = 0;

  /** Girar una pieza: un "clic" metálico pequeño. */
  rotate() {
    this.tone(1250, 0.05, { type: 'triangle', gain: 0.05, attack: 0.003 });
    this.tone(620, 0.06, { gain: 0.04, attack: 0.003, delay: 0.012 });
  }

  /** El agua avanza: un par de burbujas que suben. */
  flow() {
    const now = performance.now();
    if (now - this.lastFlow < 120) return;
    this.lastFlow = now;
    this.tone(320, 0.09, { gain: 0.05, slide: 1.9, attack: 0.01 });
    this.tone(460, 0.08, { gain: 0.035, slide: 1.7, attack: 0.01, delay: 0.07 });
    this.whoosh(700, 1400, 0.25, 0.018);
  }

  /** Un destino se llena: una nota que sube con cada destino (escala pentatónica). */
  fill(index = 0) {
    const scale = [659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568];
    this.bell(scale[index % scale.length], { gain: 0.08, length: 0.45 });
    this.whoosh(900, 2200, 0.3, 0.02);
  }

  /** Dos colores se encuentran: un "toc" grave y blando. */
  blocked() {
    this.tone(170, 0.16, { gain: 0.12, slide: 0.7, attack: 0.005 });
  }

  power() {
    [784, 988, 1175, 1568].forEach((f, i) => this.bell(f, { delay: i * 0.05, gain: 0.05, length: 0.4 }));
  }

  undo() {
    this.whoosh(1600, 500, 0.18, 0.03);
    this.tone(900, 0.05, { type: 'triangle', gain: 0.035, attack: 0.003 });
  }

  win() {
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.bell(f, { delay: i * 0.1, gain: 0.09, length: 0.5 }));
    this.tone(261.6, 1.1, { gain: 0.05, attack: 0.08, delay: 0.05 });
    this.buzz(30);
  }
}
