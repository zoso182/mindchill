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
| Auto | 4 (2×2) | El más corto |
| Van | 8 (2×4) | Más ancha |
| Bus | 12 (2×6) | El más largo; espejos |
| Ambulancia | 4 | Blanca, franjas y cruz roja, sirenas roja y azul |
| Bomberos | 8 | Roja, luces amarillas y escalera atrás |

Todos son **descapotables**: capó con la flecha, parabrisas y el interior abierto con sus asientos. Cada persona que sube se sienta en el siguiente asiento, así que se ve cuánto falta (sin contadores). Los médicos llevan una cruz roja en la cabeza y los bomberos un casco con franja naranja. Las sirenas de las emergencias destellan. Los candados y llaves solo se ven en el aparcamiento: desaparecen al salir.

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
- **Salir:** el vehículo avanza celda a celda en su dirección. Si encuentra otro vehículo, ese es el que lo bloquea. Si llega a un obstáculo, gira hacia la flecha de su cartel y sigue (si la flecha apunta por donde vino, da media vuelta; si apunta contra el propio obstáculo, queda bloqueado). En diagonal tampoco puede colarse entre las dos mitades de otro vehículo en diagonal. Si tiene candado, no sale hasta que el vehículo con su llave deja el aparcamiento.
- **Subir:** la primera persona de la fila sube al vehículo de su color que llegó antes a los huecos. Se repite mientras se pueda. Con el Imán activo, puede subir cualquiera de las primeras 24 personas. Médicos y bomberos suben a su vehículo desde cualquier puesto visible de la fila.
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

Solo iconos, cada uno con su color, en una barra que se desliza de lado si no caben. **Aparecen poco a poco:** Hueco desde el nivel 1, Grúa desde el 4, Ordenar desde el 6, Rellenar desde el 9, Imán desde el 12 y Revelar desde el 15. La primera vez que aparece cada uno, un pequeño recorrido lo señala y explica. Se empieza con **10 de cada uno**. Al superar un nivel **por primera vez** se gana **uno de cada tipo**; al **repetirlo**, se **elige uno**. Deshacer una jugada con poder, o reiniciar, devuelve los poderes usados.

| Poder | Qué hace |
|---|---|
| Hueco extra | Un hueco de espera más en este nivel (hasta 8). |
| Grúa | Eliges un coche, aunque esté bloqueado: baja el gancho, lo levanta y lo deja en la parada de la calle, donde se lleva a los primeros pasajeros de su color. No ocupa hueco. |
| Ordenar | Reparte de nuevo los colores entre coches del mismo tipo (cada color conserva sus asientos): los que pueden salir antes reciben los colores que la fila necesita antes. |
| Rellenar | Los coches que esperan en los huecos se llenan con gente de su color (la más cercana al frente) y se van. Quedan libres todos los huecos. |
| Imán | Durante 15 segundos, los coches aparcados atraen a los de su color que estén entre las primeras 24 personas de la fila, aunque no estén al frente. La cuenta se pausa con una ventana abierta. |
| Revelar | Se ve el color de todos los coches ocultos y se quita la niebla de la fila. |

Aparte de los poderes, al quedarse sin salida se ofrece **un hueco más gratis** (hasta 8), sin gastar nada.

Ideas descartadas: congelar (no hay reloj que presione) y cambiar personas de la fila (difícil de elegir con el dedo; lo cubre Rellenar).

### 2.7 Más dificultad

- **Coches ocultos:** en Avanzado, Difícil y GOAT, parte de los coches que empiezan bloqueados se ven grises con "?" y muestran su color cuando ya nada los bloquea.
- **Desvíos:** obstáculos fijos que nunca se mueven y no se cruzan: el coche que llega gira hacia la flecha de su cartel naranja (siempre la misma, venga de donde venga). Tres tipos: *obras* (valla y conos, 1×2), *marcha* (persona con el puño en alto y un cartel "¡#$%&!", 2×2) e *incendio* (contenedor en llamas con extintor, 2×2). Desde Avanzado también hay grandes: *gran marcha* (tres personas y dos carteles, 3×2) y *obra larga* (valla con más conos, 1×3); pueden desviar a varios coches que llegan por distintos lados. Desde Fácil (a veces 1) hasta GOAT (2–3). Todo desvío que aparece sirve: al resolver el nivel, al menos un vehículo choca con él (el generador busca esos sitios y quita los que nadie toca). El cartel es pequeño: manda el obstáculo.
- **Candados:** un coche con candado no sale hasta que se va el coche que tiene su llave. Candado y llave llevan el mismo color de aro (dorado, blanco o celeste) para saber qué llave abre qué. Al tocarlo, el candado se sacude y brilla el coche de la llave. Desde Medio (a veces) hasta GOAT (1–2).
- **Emergencias:** desde Medio, de vez en cuando, hay una ambulancia (4 médicos) o un camión de bomberos (8 bomberos). Llevan una cuenta atrás de jugadas: hay que sacarlas del aparcamiento antes de que llegue a 0, o se pierde; entonces se ofrecen 5 movimientos más, gratis. Su gente sube desde cualquier puesto visible de la fila. Médicos de blanco con cruz roja en la cabeza; bomberos de rojo con casco de franja naranja. Al empezar el nivel, cada emergencia se agranda dos veces con ondas rojas y azules, y sus sirenas destellan con un resplandor grande.
- **Niebla:** solo se ven las primeras 8 personas de la fila; el resto aparece en gris tras una neblina. A veces en Avanzado, Difícil y GOAT.
- **Niveles especiales** (15 % de los niveles desde el 6):
  - *Aparcamiento lleno:* lleno de verdad (85–95 % de las celdas). Tras colocar los coches como siempre, se rellenan los huecos: cada coche nuevo entra en el orden de salida justo después del último que necesita pasar por sus celdas, así la solución sigue garantizada.
  - *Todo en diagonal.*
  - *Solo grandes:* solo vans y buses.
  - *Misterio:* todos los coches bloqueados empiezan ocultos.
  - *Niebla:* niebla en la fila, aunque sea un nivel fácil.
  - *Día de obras:* muchos más obstáculos.
- Todo sigue teniendo solución: los obstáculos se colocan antes que los coches, y la llave de cada candado es de un coche que en el plan del generador sale antes.
- Descartado: contrarreloj (el juego es para relajarse). Los carriles de un sentido ya existen: cada coche solo sale hacia donde apunta.

- **Novedades:** la primera vez que aparece cada una (ocultos, candados, niebla, desvíos, emergencias), el inicio del nivel la explica.

### 2.8 Pantallas

1. **Portada de la colección.** Saludo, logo, tarjeta grande de Coches con ilustración, progreso, botón para seguir y acceso a Niveles; tarjetas de "Próximamente". Botón de opciones arriba: empezar cada puzzle desde cero por separado (con confirmación; los ajustes de sonido y vibración se mantienen).
1. **Niveles.** Continuar la aventura, contador de niveles superados y de poderes, y la cuadrícula de niveles (color por dificultad, récord de cada uno, una estrella celeste en los especiales). Se puede repetir cualquier nivel desbloqueado.
2. **Inicio de nivel.** Ambiente, número de nivel, estrellas de su dificultad (solo las que tiene; GOAT con fuego), nombre de la dificultad, aviso si es especial o tiene ocultos, candados o niebla, y botón Jugar.
3. **Juego.**
   - Arriba: el ambiente y la fila de pasajeros.
   - Debajo: los huecos de espera en diagonal (los asientos muestran cuánto falta) y el carril de llegada.
   - Después: el aparcamiento, rodeado de carriles. Ocupa todo el alto que sobra en la pantalla.
   - Arriba: volver, nivel con estrellas y personas restantes, y Deshacer, Pista y Reiniciar como iconos en celeste (para no confundirse con los poderes), y ajustes.
   - Abajo: la barra de poderes (solo iconos con su contador).
   - Se pueden tocar coches seguidos sin esperar: cada coche sale al momento hacia su hueco mientras la gente sigue subiendo a los otros (si su hueco aún tiene un coche yéndose, espera en el carril).
4. **Fin de nivel.** Victoria con tiempo y jugadas, récord del nivel y premio de poderes (uno de cada la primera vez; al repetir, eliges uno). Si pierdes: un hueco más gratis, deshacer o reintentar.
5. **Reiniciar** pide confirmación.

## 3. Puzzle 2: Tuberías

Girar tuberías para llevar el agua de cada fuente a su destino. Relajante: sin temporizador, sin límite de jugadas y sin perder.

### 3.1 Elementos

| Elemento | Qué hace |
|---|---|
| Fuente | Echa agua de su color. Arriba del tablero, en un costado o en una casilla de dentro. |
| Destino | Abajo, en un costado o dentro del tablero; se activa cuando le llega agua de su color. |
| Recta, curva | Dos salidas: opuestas o en ángulo. Los extremos de todas las piezas son rectos. |
| T | Tres salidas: divide el agua. |
| Cruce | Cuatro salidas como una sola conexión (un solo color). |
| Puente | Dos tuberías que se cruzan sin tocarse: una pasa por encima. Desde Difícil. |
| Casilla ocupada | Algo "enterrado" que no se puede usar: ratita, lata, pepita… según el ambiente. |

### 3.2 Reglas

- Tocar una tubería la gira un cuarto de vuelta (sentido horario). Las piezas no se mueven de su casilla.
- El agua corre desde el principio, por todas las salidas que encajan; se actualiza en cada giro.
- Una salida que no encaja con nada **gotea**, sin castigo.
- Los colores nunca se mezclan. El agua de todas las fuentes avanza a la vez; si dos colores se encuentran, la pieza donde se tocan queda **bloqueada** (triangulito de aviso) y no pasa ninguno. El resto del agua de cada color se sigue viendo hasta ahí.
- Se supera el nivel cuando cada destino recibe agua de su color. Deshacer y reiniciar, siempre.

### 3.3 Dificultad

| Dificultad | Tablero | Colores | Novedad |
|---|---|---|---|
| Súper fácil | 4×5 | 1 | Rectas y curvas, siempre de arriba abajo |
| Fácil | 5×6 | 1 | Caminos más largos; a veces entrada o salida por un costado |
| Medio | 5×6 o 5×7 | 1 | Casillas ocupadas; más costados y algún puerto dentro |
| Avanzado | 6×7 | 2 | T: un color llega a dos destinos |
| Difícil | 6×8 | 3 | Cruces y puentes |
| GOAT | 8×10 | 5 | Muchos caminos que se cruzan, en todas direcciones |

**Dónde están fuentes y destinos.** Para que los caminos no vayan siempre en vertical, cada fuente puede ir arriba, en la mitad de arriba de un costado o en una casilla de dentro, y cada destino abajo, en la mitad de abajo de un costado o dentro. Cuanto más difícil, más a menudo (como mucho dos puertos dentro por nivel). Un puerto de dentro ocupa su casilla y se une a la tubería vecina por un lado.

Niveles especiales (de vez en cuando): **Solo curvas**, **Ratitas por todas partes** (muchas casillas ocupadas) y **Gran red** (tablero de 8×10, un solo color y varios destinos con T).

### 3.4 Generador

1. Se colocan las casillas ocupadas.
2. Se eligen los lugares de fuentes y destinos. Los que están en los bordes se emparejan para que sus caminos, vistos alrededor del tablero, queden anidados y nunca obligados a cruzarse; si la dificultad pide puentes, dos vecinos cambian de destino a propósito y se cruzan con un puente.
3. Se traza el camino de cada color con la longitud que pide la dificultad. Cuando una punta va dentro del tablero, el camino sale desde la otra punta y el puerto se coloca donde termina: así nunca encierra a otros caminos antes de tiempo.
4. Se añaden las ramas en T hacia los destinos extra.
5. El resto del tablero se rellena con tuberías que no forman parte de la solución.
6. Se desordenan los giros.

Como la solución se construye antes de desordenar, **todo nivel tiene solución**. Las pruebas lo comprueban en cientos de niveles: con los giros correctos se llenan todos los destinos, sin goteos ni bloqueos.

### 3.5 Ayudas y poderes

- **Pista** (gratis): señala la primera pieza del camino, siguiendo el agua, que hay que girar.
- **Giro automático:** toca una tubería, se coloca bien y queda fija con candado.
- **Fontanero:** tres piezas del camino se colocan bien y quedan fijas.
- **Presión:** 3 segundos con el recorrido correcto en transparente.
- **Válvula:** cierra una salida de una T (llega con los niveles especiales).

Se empieza con 10 de cada uno y van apareciendo poco a poco, como en Coches.

### 3.6 Ambientes

Rotan nivel a nivel, cada uno con su fuente, su destino y sus casillas ocupadas (con tierrita alrededor, como "descubiertas"):

| Ambiente | Fuente → destino | Casillas ocupadas |
|---|---|---|
| Jardín | bomba → bebedero de dos gatitos | ratita, lata, pepita, piedra, setas, caracol, hueso, cristal, engranaje |
| Baño | grifo → lavamanos | patito, jabón, cepillo, esponja, papel, champú |
| Calle | hidrante → plato del perrito | alcantarilla, cono, palomita, ladrillo, botella, hoja seca |
| Cocina | grifo → olla | taza, tomate, huevo, queso, galleta, cuchara |
| Sótano | calentador → lavadora | tuerca, caja, arañita, foco, pintura, tornillo |

## 3.7 Puzzle 3: Bolitas

Ordenar bolitas de colores en tubos de vidrio. Relajante: sin temporizador, sin límite de jugadas y sin perder. El aspecto aprobado es una pared azul oscura, una lámpara y estantes de madera; los tubos son de vidrio y las bolitas, círculos perfectos.

### 3.7.1 Reglas

- Cada tubo es una pila. Una jugada pasa **una** bolita de arriba a otro tubo.
- El destino tiene que estar vacío o tener arriba una bolita del mismo color, y le tiene que quedar sitio.
- Se gana cuando cada color ocupa un tubo entero (el resto puede quedar vacío).
- Deshacer y reiniciar, siempre. Deshacer una jugada de poder, o reiniciar, devuelve ese poder.

### 3.7.2 Dificultad

El total de tubos incluye los vacíos. Los candados y los tubos tapados son tubos que ya cuentan en ese total (no se suman aparte).

| Dificultad | Colores | Bolitas por tubo | Tubos | Vacíos | Candados | Tapados |
|---|---|---|---|---|---|---|
| Súper fácil | 3 | 3 | 5 | 2 | 0 | 0 |
| Fácil | 3 | 4 | 5 | 2 | 0 | 0 |
| Medio | 5 | 4 | 7 | 2 | 0 | 0 |
| Avanzado | 7 | 4 | 9 | 2 | 1 | 1 |
| Difícil | 9 | 5 | 11 | 2 | 2 | 2 |
| GOAT | 12 | 5 | 14 | 2 | 3 | 3 |

En el teléfono los tubos se reparten en un estante (hasta 7) o en dos. El tubo mide al menos 40 px y la bolita ronda los 30 px, para que se lean bien en iPhone y en Android.

- **Candado:** el tubo no se puede usar hasta completar un tubo del color del candado. La tapa entera que cierra el tubo va de ese color, y encima hay un candado oscuro para que se lea de un vistazo. Igual que la llave y el candado de Coches. Tocarlo lo sacude y dice el color.
- **Tubo tapado:** al empezar solo se ve la bolita de arriba; las demás son grises con «?». Cuando una bolita se ve (al llegar arriba, o con Descubrir), se queda vista el resto del nivel: aunque le pongan otra encima, la muevan, o deshagan una jugada posterior. Deshacer justo el movimiento que la descubrió la vuelve a tapar, como al deshacer en Coches un coche que acababa de verse.
- **Grafito** (`#4A4F5C`) casi desaparece sobre la pared oscura. En Bolitas se aclara a `#B4BCCE` y lleva un borde claro.

Los colores son los doce de la colección, en el mismo orden (del coral al grafito).

### 3.7.3 Generador

Se parte de un nivel ya resuelto (un tubo lleno por color, más los vacíos) y se aplican jugadas al revés: cada una deshace un movimiento legal. Por eso **todo nivel tiene solución**. Los candados se respetan en ese camino: primero se desordena el tubo cerrado mientras su color llave sigue completo, y solo después se rompe esa llave. Al jugar, hay que volver a completar la llave para abrirlo.

La sal del generador es propia de Bolitas. No se tocan las semillas ni las claves `mindchill:` de Coches ni de Tuberías. El progreso de Bolitas vive en `mindchill:bolitas:`.

### 3.7.4 Ayudas y poderes

La barra de arriba no cambia: volver, nivel, deshacer, pista, reiniciar y ajustes. La pista señala la bolita que conviene mover.

Los poderes usan las mismas placas de color que el resto de juegos. Aparecen poco a poco y la primera vez se explican. Se empieza con **10** de cada uno.

| Poder | Desde el nivel | Qué hace |
|---|---|---|
| Tubo extra | 1 | Añade un tubo vacío (como mucho dos por nivel). |
| 3 Bolitas | 4 | Hace tres jugadas hacia la solución. |
| Descubrir | 8 | Muestra todas las bolitas de un tubo tapado. |
| Guía | 12 | Durante 10 segundos, al levantar una bolita se marcan en verde los tubos donde puede caer. Sin la Guía, esos tubos no se marcan. |

Al jugar, la bolita sube, cruza por encima de los tubos y baja al destino. Si el tubo no vale, se acerca, niega con un vaivén y vuelve a quedarse encima del tubo de origen. Para elegir otra bolita hay que tocar el mismo tubo y devolverla. Deshacer, 3 Bolitas y Tubo extra usan el mismo movimiento. Si el teléfono pide menos movimiento, el viaje es más corto, pero se sigue viendo.

La primera vez que aparecen un candado o un tubo tapado, el inicio del nivel lo explica.

### 3.7.5 Cuando se completa un tubo

El tubo lleno de un solo color recibe una tapa de ese color, unos destellos y un pequeño salto en cadena de sus bolitas (como la llegada del agua en Tuberías). Sonido suave y vibración corta. Sin música.

## 4. Sistema visual

- **Tipografía:** DM Sans, incluida en la app para que funcione sin conexión.
- **Tema:** siempre oscuro, aunque el iPhone esté en modo claro.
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

### 4.1 Ambientes

Cada ambiente es un "fondo" independiente que se elige al azar en cada nivel. **Todo el juego va de noche y la app entera en oscuro**: relaja más la vista. (Las versiones de día siguen en el código por si algún día se quieren recuperar.)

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

## 5. Arquitectura

```
src/
  main.ts              Entrada: navegación entre el menú y los puzzles
  core/                Lo compartido por todos los puzzles
    game.ts            Contrato que cumple cada puzzle
    rng.ts             Azar con semilla (niveles repetibles)
    difficulty.ts      Las seis dificultades, su sorteo y la semilla de cada nivel
    progress.ts        Progreso guardado de cada puzzle: nivel, récords, poderes
    storage.ts         Guardado local del progreso
  hub/                 Menú de la colección
  ui/                  Piezas visuales comunes a todos los puzzles
    svg.ts             Crear elementos SVG
    icons.ts           Iconos de línea (barra de arriba y poderes)
    sound.ts           Base de sonidos y vibración, y ajustes
    levels.ts          Pantalla de niveles
    format.ts          Formato de tiempos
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
        environments.ts Los 9 ambientes
        obstacles.ts   Obstáculos fijos: obras, marcha e incendio
        route.ts       Recorridos suaves de vehículos y personas
        scene.ts       Escena: aparcamiento, huecos, fila y animaciones
        screen.ts      Pantalla de juego, poderes, botones y ventanas
        levels.ts      Pantalla de niveles y récords
        cover.ts       Ilustración para la portada
        feedback.ts    Sonidos y vibración
    tuberias/
      config.ts        Colores del agua, piezas, dificultades, ambientes y poderes
      index.ts         Rutas del puzzle (#/tuberias, #/tuberias/niveles, #/tuberias/12)
      progress.ts      Progreso guardado
      logic/           Reglas puras, con pruebas
        pieces.ts      Piezas, salidas y giros
        flow.ts        Cómo corre el agua: goteos, bloqueos y destinos
        generator.ts   Crea niveles con solución garantizada
        session.ts     Partida: girar, deshacer, reiniciar, pista y poderes
      ui/
        art.ts         Dibujos: tuberías, puentes, objetos enterrados, fuentes y destinos
        scenery.ts     Los 5 ambientes (jardín, baño, calle, cocina, sótano)
        scene.ts       Escena: tablero, agua que avanza, goteos y celebración
        screen.ts      Pantalla de juego, poderes, botones y ventanas
        levels.ts      Pantalla de niveles
        cover.ts       Ilustración para la portada
        icons.ts       Iconos de sus poderes
        feedback.ts    Sonidos: giro, agua, destino lleno, bloqueo
    bolitas/
      config.ts        Colores, dificultades y poderes
      index.ts         Rutas del puzzle (#/bolitas, #/bolitas/niveles, #/bolitas/12)
      progress.ts      Progreso guardado (mindchill:bolitas:)
      logic/           Reglas puras, con pruebas
        rules.ts       Movimiento, candado, tubo tapado, victoria
        generator.ts   Crea niveles con solución garantizada (jugadas al revés)
        solver.ts      Pista y tres jugadas hacia la solución
        session.ts     Partida: verter, deshacer, reiniciar y poderes
      ui/
        art.ts         Pared, lámpara, estante, tubo, bolita, candado
        scene.ts       Escena: toques, selección y animaciones
        screen.ts      Pantalla de juego, poderes y ventanas
        levels.ts      Pantalla de niveles
        cover.ts       Ilustración para la portada
        icons.ts       Iconos de sus poderes
        feedback.ts    Sonidos: verter, tubo completo, victoria
```

- **Las reglas van separadas del dibujo.** La lógica de cada puzzle es código puro con pruebas automáticas (Vitest); la parte visual solo la muestra.
- **Niveles como datos.** El generador produce un nivel a partir de una semilla y una dificultad. La misma semilla genera siempre el mismo nivel.
- **Generador al revés.** Se colocan vehículos uno a uno y solo se acepta uno si puede salir con los que ya están. Sacándolos en el orden inverso siempre se gana, y la fila de pasajeros se arma siguiendo ese orden, sin pasarse nunca de los huecos. Por eso todo nivel tiene solución.
- **Pistas.** Si vas por el camino del generador, la pista es el siguiente paso de ese camino. Si te desvías, se busca el color que la fila necesita y qué vehículo lo está tapando.
- **Publicación.** Cada cambio que entra en `main` se prueba, se compila y se publica solo en GitHub Pages.

## 6. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Diseño, base del proyecto como PWA y publicación automática | ✅ |
| 1 | Lógica de Coches: modelo, salida de vehículos, huecos, subida de pasajeros, ganar y perder, deshacer; con pruebas | ✅ |
| 2 | Prototipo jugable: generador de niveles infinitos con solución garantizada, dibujo, toques, animaciones, pistas, deshacer, inicio de nivel, día y noche (Calle), sonidos y vibración | ✅ |
| 3 | Ajustes tras probarlo en el iPhone: rutas por los carriles, retroceso al salir, choque real, proporciones, escala, tres ambientes, fila con rama, hueco extra, confirmar reinicio, récords guardados | ✅ |
| 4 | Portada, pantalla de niveles y récords, poderes (hueco, VIP, ordenar), coches ocultos, niveles especiales, seis ambientes nuevos, acelerar manteniendo el dedo | ✅ |
| 5 | Todo oscuro, seis poderes con iconos (grúa, rellenar, imán, revelar), herramientas arriba, obstáculos, candados, niebla, premio a elegir al repetir, hueco gratis al perder | ✅ |
| 6 | Tocar coches sin esperar, suelos más oscuros en los ambientes nuevos, desvíos, nueva marcha, emergencias (ambulancia y bomberos), poderes que aparecen poco a poco con su recorrido, explicación de novedades | ✅ |
| 7 | Cierre de Coches: el coche va a un hueco libre en vez de esperar, desvíos siempre útiles y con cartel más pequeño, pantallas angostas (Android), descapotables con asientos (bus de 12), médicos y bomberos marcados, sirenas, obstáculos grandes, sonidos nuevos | ✅ |
| T0 | Tuberías · diseño: piezas, agua, goteo, bloqueo, casillas ocupadas, cinco ambientes y poderes con el estilo de Coches | ✅ |
| T1 | Tuberías · lógica: piezas, agua por colores, goteos, bloqueos, generador con solución garantizada, pista y poderes; lo compartido con Coches pasa a `core` | ✅ |
| T2 | Tuberías · prototipo jugable: dibujo, giros animados, agua que avanza, destinos, celebración, sonidos, portada y niveles. Poderes Giro automático, Fontanero y Presión | ✅ |
| T3 | Tuberías · ajustes tras probarlo: extremos rectos en todas las piezas, fuentes y destinos en los costados y dentro del tablero, el Giro automático deja la pieza fija con candado | ✅ |
| T4 | Tuberías · contenido: la curva y el tamaño de casillas de Difícil y GOAT se dejan como están | ✅ |
| T5 | Tuberías · poderes y niveles especiales. La Válvula queda definida y no se muestra | ✅ |
| T6 | Tuberías · pulido. El puzzle se cierra aquí | ✅ |
| B0 | Bolitas · diseño: reglas, dificultades, candados, tubos tapados, poderes y aspecto de los bocetos | ✅ |
| B1 | Bolitas · lógica: movimiento, generador al revés con solución garantizada, candados, tubos tapados y poderes; con pruebas | ✅ |
| B2 | Bolitas · prototipo jugable: escena, toque para levantar y verter, pantalla de nivel, portada y registro | ✅ |
| B3 | Bolitas · poderes que aparecen poco a poco, con su explicación la primera vez | ✅ |
| B4 | Bolitas · tubos con candado y tubos tapados | ✅ |
| B5 | Bolitas · curva de dificultad y colores en Difícil y GOAT (grafito más claro, tubos de al menos 40 px) | ✅ |
| B6 | Bolitas · pulido: tapa, destellos, salto de las bolitas, sonidos | ✅ |

## 7. Decisiones tomadas

- **Progresión:** niveles en orden (1, 2, 3…) con la dificultad de cada uno **al azar**, sin patrón fijo, para que sorprenda. La semilla del nivel decide su dificultad, así que el "Nivel 42" es siempre el mismo.
- **Huecos:** fijos según la dificultad. Más adelante podrían llegar "poderes" que se desbloquean jugando.
- **Vehículo bloqueado:** avanza hasta donde choca y vuelve a su sitio, sin castigo.
- **Huecos llenos:** se ofrece un hueco más gratis (hasta 8), aparte de los poderes.
- **Poderes:** 10 de cada uno al empezar, +1 de cada uno al superar un nivel por primera vez y +1 a elegir al repetirlo. Nada de presión: también se puede saltar un nivel desde ajustes.
- **Sonidos y vibración suave:** sí, y se pueden desactivar en ajustes. Sin música. Sonidos sintetizados al momento (sin archivos), suaves y con un eco corto: arranque (soplido), choque (un "toc" blando), cada asiento una nota más alta de una escala pentatónica (llenar un coche es una pequeña melodía), salida (dos bocinazos amables), poder (destello), deshacer, ganar y perder.
