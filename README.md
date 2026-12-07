# MindChill

Puzzles simples para pasar el tiempo y relajar la mente. Sin anuncios.

- **Jugar:** https://zoso182.github.io/mindchill/ (en el iPhone: ábrelo en Safari → Compartir → **Añadir a pantalla de inicio**).
- **Diseño:** [docs/diseno.md](docs/diseno.md)
- **Para continuar el proyecto (personas o IA):** [docs/guia-para-continuar.md](docs/guia-para-continuar.md)

## Desarrollo

Necesitas [Node.js](https://nodejs.org) 22 o superior.

```bash
npm install      # instala dependencias (solo la primera vez)
npm run dev      # servidor local con recarga automática
npm test         # pruebas automáticas
npm run build    # versión final en dist/
```

Con `npm run dev` también puedes abrir el juego desde el móvil si está en la misma red wifi: usa la dirección "Network" que aparece en la terminal.

## Publicación

Cada cambio que entra en `main` se prueba y se publica solo en GitHub Pages (`.github/workflows/deploy.yml`).
