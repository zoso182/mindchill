import { Sound } from '../../../ui/sound';

export { loadSettings, saveSettings, type Settings } from '../../../ui/sound';

/** Sonidos de Coches. */
export class Feedback extends Sound {
  private lastTick = 0;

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
