# Instrucciones para agentes de IA

Antes de trabajar en este repositorio, lee:

1. [docs/guia-para-continuar.md](docs/guia-para-continuar.md): cómo trabajar en el proyecto, estado actual, cuidados, pruebas y publicación.
2. [docs/diseno.md](docs/diseno.md): ficha de diseño completa (reglas, dificultades, arquitectura y decisiones tomadas).

Resumen de reglas:

- **Idioma:** todo en español: conversación, textos del juego, documentación, commits y PR.
- **Ante la duda, preguntar** antes de rehacer código. Las decisiones visuales las toma la dueña/dueño del proyecto.
- **Sin temporizadores ni música;** el mismo estilo visual en todos los puzzles.
- **Antes de abrir un PR:** `npm test` y `npm run build` deben pasar, con capturas en tamaño iPhone de cada cambio visual.
- **Nada directo en `main`:** una rama y un Pull Request por etapa.
- **No cambiar** semillas ni claves del progreso guardado (`mindchill:` en `localStorage`).
