# Guía para continuar el proyecto

Esta guía es para quien retome MindChill: otra herramienta de IA o una persona. Junto con [diseno.md](diseno.md), que es la ficha de diseño completa, reúne todo lo necesario para seguir sin perder contexto.

**Léela entera antes de cambiar nada.**

## 1. Qué es MindChill

- Colección personal de puzzles para el móvil, sin anuncios: una web instalable (PWA) que se juega en el iPhone.
- **Jugar:** https://zoso182.github.io/mindchill/
- **Código:** https://github.com/zoso182/mindchill
- **Puzzles:**
  - **Coches:** terminado.
  - **Tuberías:** jugable, en sus últimas etapas.
  - La portada muestra además dos tarjetas de "Próximamente".

## 2. Cómo trabajar con la dueña o dueño del proyecto

- **Idioma:** todo en español: conversación, textos del juego, documentación, mensajes de commit y PR.
- **Quién decide el aspecto:** es diseñador/a gráfico/a, y su opinión visual manda.
  - Enséñale capturas de pantalla (tamaño iPhone) de cada cambio visual antes de darlo por terminado.
  - Explica las cosas en lenguaje sencillo, sin jerga técnica.
- **Si algo no está claro, pregunta antes de rehacer código.** Cuando dé una opinión de diseño, aplícala tal cual. Si ves un problema, coméntalo; no lo cambies por tu cuenta.
- **Trabajo por etapas:** cada etapa termina con pruebas pasando, capturas, la documentación al día y un PR. Ella o él revisa y une el PR.
- **No subas al repositorio** las capturas de prueba ni archivos temporales.

## 3. Principios del juego (no negociables)

- Para relajarse: **sin temporizadores, sin música, sin perder por tiempo.** Solo sonidos de acciones, suaves, más vibración, y los dos se pueden apagar.
- Sin anuncios, sin cuentas, sin internet para jugar. El progreso se guarda en el dispositivo.
- Niveles infinitos generados con semilla, y **todo nivel tiene solución garantizada.**
- **El mismo estilo visual en todos los puzzles:**
  - Barra de arriba: volver, nombre del nivel, deshacer, pista, reiniciar y ajustes.
  - Botones de poderes: icono de línea sobre una placa de color translúcida, con el número en una burbuja.
  - Iconos de línea, fondo oscuro y la misma tipografía (DM Sans).
- Los poderes aparecen poco a poco con los niveles, y la primera vez se explican con un recorrido guiado.
- Cada novedad del juego se explica la primera vez que aparece, en la ventana de inicio del nivel.

## 4. Estado actual

### Coches

Terminado (fases 0–7 de [diseno.md](diseno.md), sección 6):
- 9 ambientes y vehículos con asientos.
- 6 poderes.
- Obstáculos, candados, niebla y emergencias.
- Niveles especiales, récords y premios.

### Tuberías

| Fase | Estado |
|---|---|
| T0 Diseño | ✅ |
| T1 Lógica y generador | ✅ |
| T2 Prototipo jugable (escena, giros, agua que avanza, portada, niveles, poderes Giro automático, Fontanero y Presión) | ✅ |
| T3 Ajustes (extremos rectos, fuentes y destinos en costados y dentro del tablero, Giro con candado) | ✅ |
| T4 Contenido: repasar la curva de dificultad y el tamaño de casillas en Difícil y GOAT (tableros más altos 6×10 y 8×12, layout adaptable y color visible en destinos) | ✅ | |
| **T5 Poderes y niveles especiales:** falta el poder **Válvula** (cierra una salida de una T; está definido en `config.ts` pero oculto en la pantalla) | **Siguiente** | |
| T6 Pulido | Pendiente |

**Notas para T4:**
- En GOAT (8×10) las casillas quedan pequeñas: unos 34 px en el navegador del iPhone, algo más en la app instalada.
- Ya está aprobado hacer los tableros de Difícil y GOAT más grandes, con casillas más pequeñas. Esperar la opinión de la dueña/dueño tras probarlo en su teléfono.

**Decisiones de diseño de Tuberías ya aprobadas (no cambiarlas):**
- **Codos:** un tramo recto y luego un arco con la esquina hacia el interior de la casilla. Las rectas y las T terminan en recto.
- **Los 5 ambientes rotan en cada nivel:** jardín, baño, calle, cocina y sótano.
- **Casillas ocupadas:** objetos "enterrados" con montoncitos de tierra del color del suelo, como si se acabaran de descubrir.
- Fondos algo oscurecidos para que no haya mucho contraste entre niveles.
- **Flujo del agua:**
  - El agua de todas las fuentes avanza a la vez.
  - Si dos colores se tocan, se bloquea la pieza a la que llegó más tarde (triangulito de aviso).
  - Las salidas abiertas gotean, sin castigo.

## 5. Cómo está hecho

- **Tecnología:** Vite, TypeScript estricto, `vite-plugin-pwa` y Vitest. Sin frameworks de interfaz: el dibujo es SVG a mano y las animaciones usan Web Animations.
- **Mapa de carpetas:** en [diseno.md](diseno.md), sección 5 (Arquitectura).

Ideas clave:

- **Las reglas van separadas del dibujo.** `src/games/<puzzle>/logic/` es código puro con pruebas; `ui/` solo dibuja y anima.
- **Lo común a todos los puzzles:**
  - `src/core/`: semilla, dificultad, progreso guardado y almacenamiento.
  - `src/ui/`: SVG, iconos, sonido, pantalla de niveles y formato de tiempo.
- **Para añadir un puzzle nuevo:**
  1. Crea `src/games/<nombre>/` con su `index.ts`, que cumple el contrato `PuzzleGame` de `src/core/game.ts`.
  2. Regístralo en `src/games/registry.ts`.
  3. Reutiliza `src/core/progress.ts` (`createProgress`), `src/ui/levels.ts` y `src/ui/sound.ts`.
- **Rutas:** `#/<puzzle>` sigue en el último nivel, `#/<puzzle>/niveles` abre la lista y `#/<puzzle>/12` abre un nivel concreto.

**Cuidados importantes:**

- **No cambies las semillas.** Esto incluye `levelSeed`, las sales (`SALT` en cada generador) y el orden en que el generador usa el azar, salvo que sea a propósito. El "Nivel 42" debe ser siempre el mismo; si cambian, los niveles y récords guardados dejan de corresponder.
- **No cambies las claves del progreso guardado.** Llevan el prefijo `mindchill:` en `localStorage`, por ejemplo `mindchill:tuberias:level`. Si un cambio lo exige, añade una migración, como la de `vip → grua` en Coches.
- **Las pruebas del generador comprueban cientos de niveles:** solución, desorden, pistas, variedad y velocidad. Deben seguir pasando.
- **Velocidad:** un nivel debe generarse en pocos milisegundos. GOAT ronda los 40 ms de media.

## 6. Probar

Requisito: Node.js 22 o superior.

```bash
npm install      # solo la primera vez
npm run dev      # servidor local: http://localhost:5173/mindchill/
npm test         # pruebas automáticas
npm run build    # comprueba tipos y genera dist/
```

- **Desbloquear niveles para probar:** en la consola del navegador, `localStorage.setItem('mindchill:tuberias:level', '60')`, y luego abre `#/tuberias/42`.
- **Capturas:** con Playwright, en un iPhone emulado (`devices['iPhone 13']`). Es la forma de enseñar los cambios visuales.

## 7. Publicar

1. Cada cambio va en una rama nueva, nunca directo en `main`.
2. Abre un Pull Request en español: qué cambia, cómo se verificó y qué queda pendiente.
3. Al abrir el PR, GitHub Actions corre las pruebas y la compilación (`.github/workflows/ci.yml`).
4. Cuando la dueña/dueño une el PR a `main`, se publica solo en GitHub Pages (`.github/workflows/deploy.yml`).
5. Al terminar una etapa, actualiza [diseno.md](diseno.md): la tabla de fases y lo que haya cambiado en reglas o arquitectura.

## 8. Texto para empezar con otra herramienta de IA

Copia esto al empezar la conversación, después de darle acceso al repositorio:

> Vas a continuar mi proyecto MindChill, una colección de puzzles para el móvil (PWA con Vite + TypeScript). El código está en https://github.com/zoso182/mindchill. Antes de hacer nada, lee `docs/guia-para-continuar.md` y `docs/diseno.md`: ahí están las reglas del proyecto, el estado actual y las decisiones de diseño ya tomadas. Háblame en español y con palabras sencillas (soy diseñador/a gráfico/a). Si algo no está claro, pregúntame antes de rehacer código. Muéstrame capturas en tamaño iPhone de cada cambio visual. La siguiente etapa es la T4 de Tuberías.
