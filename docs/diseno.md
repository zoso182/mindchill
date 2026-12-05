# MindChill · Documento de diseño

> Colección personal de puzzles para relajar la mente. Sin anuncios, sin vidas, sin esperas.

Propuestas visuales: [MindChill · Propuestas visuales](https://claude.ai/artifact/TJSASq9GVxHo4VpdaEagb8)

## 1. Principios

1. **Jugar cuanto quieras.** Sin anuncios, sin vidas, sin temporizadores que castiguen y sin compras.
2. **Funciona sin conexión.** Es una web instalable (PWA): se añade a la pantalla de inicio del iPhone y abre como una app.
3. **Niveles infinitos.** Un generador crea niveles nuevos y un solucionador comprueba que tengan solución.
4. **Calma visual.** 2D plano, vista cenital, tonos suaves. El entorno da contexto, pero no compite con las piezas del juego.
5. **Colección ampliable.** "Coches" es el primer puzzle; la estructura permite sumar otros sin rehacer nada.

## 2. Puzzle 1: Coches

### 2.1 Elementos

| Elemento | Descripción |
|---|---|
| **Aparcamiento** | Zona inferior llena de vehículos de colores. Cada uno lleva una flecha que indica hacia dónde sale. |
| **Huecos de espera** | Plazas en diagonal junto a la calle. Su número depende de la dificultad. |
| **Fila de pasajeros** | Personas de colores en fila, mirando hacia donde avanzan. La primera es la más cercana a los huecos. |

### 2.2 Vehículos

| Tipo | Capacidad | Cómo se distingue |
|---|---|---|
| Auto descapotable | 4 | El más corto; asientos a la vista |
| Van | 8 | Más ancha; barras en el techo |
| Bus | 16 | 1/3 más largo que la van; espejos y ventanas laterales |

Las capacidades son múltiplos de 4 para que los pasajeros lleguen en bloques que encajen.

### 2.3 Reglas

1. Tocas un vehículo. Sale **en línea recta en la dirección de su flecha**.
2. Si algo bloquea su camino, no sale. Hace un pequeño amago y vuelve a su sitio, sin castigo.
3. Si sale, va al primer hueco de espera libre.
4. La primera persona de la fila sube al vehículo de su color que esté esperando. Se llenan en orden de llegada y se repite mientras la primera persona tenga vehículo.
5. Un vehículo lleno se va y libera su hueco.
6. **Ganas** cuando el aparcamiento y la fila quedan vacíos.
7. **Pierdes** si todos los huecos están ocupados y la primera persona de la fila no tiene vehículo de su color. Puedes deshacer o reiniciar al instante.

**Regla de equilibrio:** en cada nivel, el número de pasajeros de cada color es exactamente igual a la suma de asientos de los vehículos de ese color. Por eso todo nivel generado puede vaciarse.

### 2.3.1 Modelo interno

- El aparcamiento es una **cuadrícula**. En celdas, el auto mide 2, la van 3 y el bus 4.
- Cada vehículo guarda la celda de su frente y una de **8 direcciones** (N, NE, E, SE, S, SO, O, NO). El cuerpo se extiende hacia atrás.
- **Salir:** el vehículo avanza celda a celda en su dirección. Si encuentra otro vehículo, ese es el que lo bloquea. En diagonal tampoco puede colarse entre las dos mitades de otro vehículo en diagonal.
- **Subir:** la primera persona de la fila sube al vehículo de su color que llegó antes a los huecos. Se repite mientras se pueda.
- **Perder:** no queda ninguna jugada útil. Puede ser porque los huecos están llenos y nadie puede subir, o porque ningún vehículo puede salir.
- El código está en `src/games/coches/logic/`, con sus pruebas en `logic.test.ts`.

### 2.4 Dificultad

La dificultad combina cuatro palancas: **colores, huecos, enredo y diagonales**. También cambia cuánta gente se ve en la fila.

| Nivel | Estrellas | Colores | Huecos | Vehículos | Enredo | Diagonales | Fila visible |
|---|---|---|---|---|---|---|---|
| Súper fácil | ★ | 4 | 7 | 12–18 | muy bajo | no | ~30 |
| Fácil | ★★ | 5 | 7 | 18–28 | bajo | no | ~36 |
| Medio | ★★★ | 6 | 6 | 28–45 | medio | no | ~44 |
| Avanzado | ★★★★ | 8 | 6 | 45–65 | medio-alto | algunas | ~52 |
| Difícil | ★★★★★ | 10 | 5 | 65–90 | alto | bloques | ~60 |
| GOAT | ★★★★★ 🔥 | 12 | 5 | 90–120 | muy alto | muchas | ~70 |

- El total de pasajeros sale de la suma de asientos, así que crece con la dificultad.
- Cuando hay mucha gente, la fila da más de una vuelta (por ejemplo, alrededor de la fuente de la plaza).
- **Enredo:** proporción de vehículos que bloquean a otros. El generador lo mide y lo ajusta.
- Todos estos valores son de partida y están en `src/games/coches/config.ts`. Se ajustarán jugando.

### 2.5 Ayudas (siempre gratis)

- **Deshacer:** ilimitado.
- **Pista:** resalta un vehículo que conviene mover.
- **Reiniciar:** vuelve a empezar el mismo nivel.

### 2.6 Pantallas

1. **Menú de la colección.** Una tarjeta por puzzle.
2. **Inicio de nivel.** Número de nivel, dificultad con estrellas (GOAT con fuego), colores del nivel, número de vehículos y de huecos, y botón Jugar.
3. **Juego.**
   - Arriba: el ambiente y la fila de pasajeros.
   - Debajo: los huecos de espera en diagonal, cada uno con su contador (por ejemplo, 5/8).
   - Después: el aparcamiento.
   - Abajo del todo: Deshacer, Pista y Reiniciar.
   - Indicador de personas restantes.
4. **Fin de nivel.** Mensaje de victoria con el tiempo. Si pierdes, opciones para deshacer o reintentar.

## 3. Sistema visual

- **Tipografía:** DM Sans, incluida en la app para que funcione sin conexión.
- **Vista:** cenital, 2D plana, sombras sencillas desplazadas.
- **Colores de vehículo (12):** se van sumando con la dificultad.

| # | Color | Hex | Aparece desde |
|---|---|---|---|
| 1 | Coral | `#EF6B6B` | Súper fácil |
| 2 | Amarillo | `#F2CF4A` | Súper fácil |
| 3 | Verde | `#52B879` | Súper fácil |
| 4 | Azul | `#4D7BE0` | Súper fácil |
| 5 | Naranja | `#F39A4A` | Fácil |
| 6 | Violeta | `#9370DB` | Medio |
| 7 | Celeste | `#6CC6F0` | Avanzado |
| 8 | Rosa | `#F08DC0` | Avanzado |
| 9 | Lima | `#B5DB5C` | Difícil |
| 10 | Marrón | `#A8774E` | Difícil |
| 11 | Turquesa | `#00B8B0` | GOAT |
| 12 | Grafito | `#4A4F5C` | GOAT |

- **Pasajeros:** vistos desde arriba, con hombros, cabeza y manos hacia delante, de un solo color. La cabeza va un tono más oscuro y cada persona mira hacia donde avanza la fila.
- **Tamaños:** vehículos pequeños (aprox. auto 17×31, van 19×40, bus 19×53 px) y personas de unos 13 px. Así caben más piezas en los niveles difíciles.

### 3.1 Ambientes

Cada ambiente es un "fondo" independiente con versión **de día y de noche**, que se elige al azar en cada nivel.

| Ambiente | Estado |
|---|---|
| Calle de ciudad | Diseñado |
| Muelle | Diseñado |
| Plaza | Diseñado |
| Aeropuerto | Pendiente |
| Callejón | Pendiente |
| Barrio fino | Pendiente |
| Centro comercial | Pendiente |
| Estadio (fútbol, béisbol, básquet) | Pendiente |
| Terminal de buses interprovincial | Pendiente |
| Temáticos (espacio y aliens, gatitos…) | Idea futura |

## 4. Arquitectura

```
src/
  main.ts              Entrada: navegación entre el menú y los puzzles
  core/                Lo compartido por todos los puzzles
    game.ts            Contrato que cumple cada puzzle
    rng.ts             Azar con semilla (niveles repetibles)
    storage.ts         Guardado local del progreso
  hub/                 Menú de la colección
  games/
    registry.ts        Lista de puzzles
    coches/
      config.ts        Vehículos, colores y dificultades
      index.ts         Monta la pantalla del puzzle
      logic/           Reglas puras, con pruebas
        engine.ts      Mover, aparcar, subir pasajeros, ganar y perder
        generator.ts   Crea niveles con solución garantizada
        hint.ts        Pistas
        session.ts     Partida en curso: deshacer y reiniciar
      ui/              Dibujo y animación (SVG)
        scene.ts       Escena: aparcamiento, huecos y fila
        screen.ts      Pantalla de juego, botones y ventanas
        feedback.ts    Sonidos y vibración
```

- **Las reglas van separadas del dibujo.** La lógica de cada puzzle es código puro con pruebas automáticas (Vitest); la parte visual solo la muestra.
- **Niveles como datos.** El generador produce un nivel a partir de una semilla y una dificultad. La misma semilla genera siempre el mismo nivel.
- **Generador al revés.** Se colocan vehículos uno a uno y solo se acepta uno si puede salir con los que ya están. Sacándolos en el orden inverso siempre se gana, y la fila de pasajeros se arma siguiendo ese orden, sin pasarse nunca de los huecos. Por eso todo nivel tiene solución.
- **Pistas.** Si vas por el camino del generador, la pista es el siguiente paso de ese camino. Si te desvías, se busca el color que la fila necesita y qué vehículo lo está tapando.
- **Publicación.** Cada cambio que entra en `main` se prueba, se compila y se publica solo en GitHub Pages.

## 5. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Diseño, base del proyecto como PWA y publicación automática | ✅ |
| 1 | Lógica de Coches: modelo, salida de vehículos, huecos, subida de pasajeros, ganar y perder, deshacer; con pruebas | ✅ |
| 2 | Prototipo jugable: generador de niveles infinitos con solución garantizada, dibujo, toques, animaciones, pistas, deshacer, inicio de nivel, día y noche (Calle), sonidos y vibración | ✅ en revisión |
| 3 | Ajuste fino: dificultad, ritmo de las animaciones, lo que salga de probarlo en el iPhone | Siguiente |
| 4 | Pulido: ambientes Muelle y Plaza (y los nuevos), progreso, sonidos más trabajados | |
| 5 | Más ambientes y segundo puzzle de la colección | |

## 6. Decisiones tomadas

- **Progresión:** niveles en orden (1, 2, 3…) con la dificultad de cada uno **al azar**, sin patrón fijo, para que sorprenda. La semilla del nivel decide su dificultad, así que el "Nivel 42" es siempre el mismo.
- **Huecos:** fijos según la dificultad. Más adelante podrían llegar "poderes" que se desbloquean jugando.
- **Vehículo bloqueado:** hace un pequeño amago y vuelve a su sitio, sin castigo.
- **Sonidos y vibración suave:** sí, y se pueden desactivar en ajustes.
