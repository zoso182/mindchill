import '@fontsource-variable/dm-sans';
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { GAMES } from './games/registry';
import { renderHub } from './hub/hub';

registerSW({ immediate: true });

const app = document.querySelector<HTMLDivElement>('#app')!;
let cleanup: () => void = () => {};

const go = (path: string) => (location.hash = `#/${path}`);

/** Navegación simple por hash: #/ es la portada, #/coches/niveles una pantalla de Coches. */
function route() {
  cleanup();
  window.scrollTo(0, 0);
  const [id, ...path] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const game = GAMES.find((g) => g.id === id);
  cleanup = game ? game.mount(app, { exit: () => go(''), navigate: go, path }) : renderHub(app, GAMES, go);
}

window.addEventListener('hashchange', route);
route();
