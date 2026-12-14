import { Sound } from '../../../ui/sound';

/** Sonidos de Bolitas: suaves, sin música. */
export class Feedback extends Sound {
  /** Levantar una bolita: un toquecito. */
  lift() {
    this.tone(740, 0.05, { type: 'triangle', gain: 0.04, attack: 0.004, slide: 1.25 });
  }

  /** La bolita cae en el tubo. */
  pour() {
    this.tone(480, 0.09, { gain: 0.06, slide: 0.7, attack: 0.004 });
    this.tone(220, 0.08, { type: 'triangle', gain: 0.035, delay: 0.03, attack: 0.004 });
  }

  /** Un tubo se llena: una nota que sube con cada color (escala pentatónica). */
  complete(index = 0) {
    const scale = [659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568];
    this.bell(scale[index % scale.length], { gain: 0.08, length: 0.42 });
    this.whoosh(900, 2000, 0.28, 0.018);
  }

  /** Candado que todavía no se abre. */
  locked() {
    this.tone(180, 0.12, { gain: 0.07, slide: 0.75, attack: 0.004 });
  }

  /** Se abrió un candado. */
  opened() {
    this.bell(988, { gain: 0.06, length: 0.35 });
    this.bell(1318, { delay: 0.08, gain: 0.05, length: 0.4 });
  }

  power() {
    [784, 988, 1175, 1568].forEach((f, i) => this.bell(f, { delay: i * 0.05, gain: 0.05, length: 0.4 }));
  }

  undo() {
    this.whoosh(1400, 420, 0.18, 0.03);
    this.tone(620, 0.05, { type: 'triangle', gain: 0.03, attack: 0.003 });
  }

  win() {
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.bell(f, { delay: i * 0.09, gain: 0.08, length: 0.48 }));
    this.tone(261.6, 1, { gain: 0.045, attack: 0.08, delay: 0.05 });
    this.buzz(30);
  }
}
