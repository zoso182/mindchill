import '@fontsource-variable/dm-sans';
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { GAMES } from './games/registry';
import { renderHub } from './hub/hub';

registerSW({ immediate: true });

const app = document.querySelector<HTMLDivElement>('#app')!;
let cleanup: () => void = () => {};

/** Navegación simple por hash: #/ es el menú, #/coches abre ese puzzle. */
function route() {
  cleanup();
  const id = location.hash.replace(/^#\/?/, '');
  const game = GAMES.find((g) => g.id === id);
  cleanup = game
    ? game.mount(app, { exit: () => (location.hash = '#/') })
    : renderHub(app, GAMES, (gameId) => (location.hash = `#/${gameId}`));
}

window.addEventListener('hashchange', route);
route();
