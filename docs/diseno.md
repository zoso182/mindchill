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
| Bus | 16 | El más largo; espejos y ventanas laterales |

Las capacidades son múltiplos de 4 para que los pasajeros lleguen en bloques que encajen.

Los dibujos **nunca se estiran** para llenar celdas: mantienen sus proporciones y, si sobra espacio, queda libre. Prima que se vean bien sobre la medida exacta.

### 2.3 Reglas

1. Tocas un vehículo. Sale **en línea recta en la dirección de su flecha**.
2. Si algo bloquea su camino, no sale: avanza hasta donde choca, rebota y vuelve a su sitio, sin castigo.
3. Si sale, va al primer hueco de espera libre dando la vuelta por los carriles del aparcamiento, como si alguien lo condujera.
4. La primera persona de la fila sube al vehículo de su color que esté esperando. Se llenan en orden de llegada y se repite mientras la primera persona tenga vehículo.
5. Un vehículo lleno retrocede, gira y se va por la calle, y libera su hueco.
6. **Ganas** cuando el aparcamiento y la fila quedan vacíos.
7. **Pierdes** si todos los huecos están ocupados y la primera persona de la fila no tiene vehículo de su color. Puedes desbloquear un hueco más (hasta 8), deshacer o reintentar.

**Regla de equilibrio:** en cada nivel, el número de pasajeros de cada color es exactamente igual a la suma de asientos de los vehículos de ese color. Por eso todo nivel generado puede vaciarse.

### 2.3.1 Modelo interno

- El aparcamiento es una **cuadrícula**. En celdas, el auto y la van miden 2 y el bus 3.
- Cada vehículo guarda la celda de su frente y una de **8 direcciones** (N, NE, E, SE, S, SO, O, NO). El cuerpo se extiende hacia atrás.
- **Salir:** el vehículo avanza celda a celda en su dirección. Si encuentra otro vehículo, ese es el que lo bloquea. En diagonal tampoco puede colarse entre las dos mitades de otro vehículo en diagonal.
- **Subir:** la primera persona de la fila sube al vehículo de su color que llegó antes a los huecos. Se repite mientras se pueda.
- **Perder:** no queda ninguna jugada útil. Puede ser porque los huecos están llenos y nadie puede subir, o porque ningún vehículo puede salir.
- El código está en `src/games/coches/logic/`, con sus pruebas en `logic.test.ts`.

### 2.4 Dificultad

La dificultad combina cuatro palancas: **colores, huecos, enredo y diagonales**. La cantidad de vehículos crece poco: la dificultad sale de **quién tapa a quién**, no de llenar la pantalla. Así nunca queda todo tan pequeño que cueste tocar.

| Nivel | Estrellas | Colores | Huecos | Vehículos | Enredo | Diagonales |
|---|---|---|---|---|---|---|
| Súper fácil | ★ | 4 | 7 | 10–14 | muy bajo | no |
| Fácil | ★★ | 5 | 7 | 14–20 | bajo | no |
| Medio | ★★★ | 6 | 6 | 20–28 | medio | no |
| Avanzado | ★★★★ | 8 | 6 | 26–34 | medio-alto | algunas |
| Difícil | ★★★★★ | 10 | 5 | 28–36 | alto | bastantes |
| GOAT | ★★★★★ 🔥 | 12 | 5 | 32–40 | muy alto | muchas |

- El total de pasajeros sale de la suma de asientos, así que crece con la dificultad.
- La fila sale por una puerta (mercado, ferry, edificio), zigzaguea por la acera y termina en una rama de 3 o 4 personas mirando al aparcamiento. Si no cabe toda, se ve "+N" junto a la puerta.
- **Enredo:** al colocar cada vehículo, el generador prueba varios sitios y, cuanto más enredo pide la dificultad, más prefiere los que tapan la salida de otros.
- Todos estos valores son de partida y están en `src/games/coches/config.ts`. Se ajustarán jugando.

### 2.5 Ayudas (siempre gratis)

- **Deshacer:** ilimitado.
- **Pista:** resalta un vehículo que conviene mover.
- **Reiniciar:** vuelve a empezar el mismo nivel (pide confirmación).
- **Acelerar:** mantener el dedo en una zona sin coches acelera las animaciones (×2,5) mientras dure.

### 2.6 Poderes

Se empieza con **10 de cada uno** y se gana **uno más de cada tipo** al superar un nivel por primera vez. Deshacer una jugada con poder, o reiniciar, devuelve los poderes usados.

| Poder | Qué hace |
|---|---|
| Hueco extra | Un hueco de espera más en este nivel (hasta 8). También se ofrece al quedarse sin salida. |
| VIP | Eliges un coche, aunque esté bloqueado: se eleva, va a la parada VIP y se lleva a los primeros pasajeros de su color de la fila. No ocupa hueco. |
| Ordenar | Reparte de nuevo los colores entre coches del mismo tipo (cada color conserva sus asientos): los que pueden salir antes reciben los colores que la fila necesita antes. |

Ideas para más adelante: grúa (quitar un coche que estorba), congelar la fila un momento, cambiar el orden de dos personas, ver el color de los ocultos.

### 2.7 Más dificultad

- **Coches ocultos:** en Avanzado, Difícil y GOAT, parte de los coches que empiezan bloqueados se ven grises con "?" y muestran su color cuando ya nada los bloquea.
- **Niveles especiales** (15 % de los niveles desde el 6):
  - *Aparcamiento lleno:* muchos más coches, apretados.
  - *Todo en diagonal.*
  - *Solo grandes:* solo vans y buses.
  - *Misterio:* todos los coches bloqueados empiezan ocultos.
- Ideas para más adelante: bolardos fijos, coches con candado y llave, fila que solo deja ver a las primeras personas, niveles contra reloj.

### 2.8 Pantallas

1. **Portada de la colección.** Saludo, tarjeta grande de Coches con ilustración, progreso, botón para seguir y acceso a Niveles; tarjetas de "Próximamente".
1. **Niveles.** Continuar la aventura, contador de niveles superados y de poderes, y la cuadrícula de niveles (color por dificultad, récord de cada uno, especiales marcados). Se puede repetir cualquier nivel desbloqueado.
2. **Inicio de nivel.** Ambiente, número de nivel, estrellas de su dificultad (solo las que tiene; GOAT con fuego), nombre de la dificultad, aviso si es especial o tiene coches ocultos, y botón Jugar.
3. **Juego.**
   - Arriba: el ambiente y la fila de pasajeros.
   - Debajo: los huecos de espera en diagonal, cada uno con su contador (por ejemplo, 5/8), y el carril de llegada.
   - Después: el aparcamiento, rodeado de carriles. Ocupa todo el alto que sobra en la pantalla.
   - Abajo: los tres poderes con su contador, y Deshacer, Pista y Reiniciar.
   - Indicador de personas restantes.
4. **Fin de nivel.** Victoria con tiempo y jugadas, récord del nivel y premio de poderes la primera vez. Si pierdes: usar un hueco extra, deshacer o reintentar.
5. **Reiniciar** pide confirmación.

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
- **Tamaños:** los vehículos se dibujan siempre con sus proporciones; la celda del aparcamiento tiene un tamaño máximo, así en niveles fáciles queda más espacio libre. Personas de unos 16 px.

### 3.1 Ambientes

Cada ambiente es un "fondo" independiente con versión **de día y de noche**, que se elige al azar en cada nivel.

| Ambiente | Estado |
|---|---|
| Calle de ciudad (la gente sale del mercado) | En el juego |
| Muelle (la gente baja del ferry) | En el juego |
| Plaza (la gente sale del edificio del reloj) | En el juego |
| Aeropuerto (puerta de llegadas) | En el juego |
| Callejón (puerta trasera, gato incluido) | En el juego |
| Barrio fino (casa con piscina) | En el juego |
| Centro comercial (puerta giratoria) | En el juego |
| Estadio (puerta de las gradas) | En el juego |
| Terminal de buses interprovincial (sala de espera) | En el juego |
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
      index.ts         Rutas del puzzle (#/coches, #/coches/niveles, #/coches/12)
      progress.ts      Progreso guardado: nivel alcanzado, récords y poderes
      logic/           Reglas puras, con pruebas
        engine.ts      Mover, aparcar, subir pasajeros, ganar y perder
        generator.ts   Crea niveles con solución garantizada
        hint.ts        Pistas
        session.ts     Partida en curso: deshacer y reiniciar
      ui/              Dibujo y animación (SVG)
        layout.ts      Medidas de la escena (el alto se adapta a la pantalla)
        environments.ts Ambientes: Calle, Muelle y Plaza, de día y de noche
        route.ts       Recorridos suaves de vehículos y personas
        scene.ts       Escena: aparcamiento, huecos, fila y animaciones
        screen.ts      Pantalla de juego, poderes, botones y ventanas
        levels.ts      Pantalla de niveles y récords
        cover.ts       Ilustración para la portada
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
| 2 | Prototipo jugable: generador de niveles infinitos con solución garantizada, dibujo, toques, animaciones, pistas, deshacer, inicio de nivel, día y noche (Calle), sonidos y vibración | ✅ |
| 3 | Ajustes tras probarlo en el iPhone: rutas por los carriles, retroceso al salir, choque real, proporciones, escala, tres ambientes, fila con rama, hueco extra, confirmar reinicio, récords guardados | ✅ |
| 4 | Portada, pantalla de niveles y récords, poderes (hueco, VIP, ordenar), coches ocultos, niveles especiales, seis ambientes nuevos, acelerar manteniendo el dedo | ✅ en revisión |
| 5 | Ajustar la dificultad jugando, sonidos más trabajados, más poderes y especiales, segundo puzzle | Siguiente |
| 5 | Más ambientes y segundo puzzle de la colección | |

## 6. Decisiones tomadas

- **Progresión:** niveles en orden (1, 2, 3…) con la dificultad de cada uno **al azar**, sin patrón fijo, para que sorprenda. La semilla del nivel decide su dificultad, así que el "Nivel 42" es siempre el mismo.
- **Huecos:** fijos según la dificultad. Más adelante podrían llegar "poderes" que se desbloquean jugando.
- **Vehículo bloqueado:** avanza hasta donde choca y vuelve a su sitio, sin castigo.
- **Huecos llenos:** se puede usar el poder Hueco extra (hasta 8 huecos).
- **Poderes:** 10 de cada uno al empezar, +1 de cada uno al superar un nivel por primera vez (repetir niveles no da poderes, para que no se puedan acumular sin fin).
- **Sonidos y vibración suave:** sí, y se pueden desactivar en ajustes.
