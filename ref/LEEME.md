# Fut Simulator (Modo jugador, entrega D1 · segunda temporada)

Juego de navegador hecho con HTML, CSS y JavaScript, sin instalaciones.

## Cómo abrirlo

El juego lee sus datos de archivos JSON, y los navegadores no permiten leerlos si haces doble clic en `index.html`. Hay que abrirlo desde una dirección web:

- **GitHub Pages**: publicando el repositorio, el juego queda en `…/ref/`.
- **En tu ordenador**: dentro de esta carpeta, ejecuta `python3 -m http.server` y abre `http://localhost:8000`.

## Vista 3D

En cada jugada clave la acción se ve en 3D. Cada tipo de entrada tiene su propio gesto (de pie, lanzada con una pierna, plancha a dos piernas con los tacos por delante, piscinazo…). El botón «Ir al contacto» salta al instante del choque y «❓ Criterios del reglamento» recuerda cuándo sacar tarjeta (textos editables en `data/momentos.json`). Cámaras: Árbitro (lo que ve tu árbitro), TV, Primer plano (a ras de césped, junto al choque), Asistente (a ras de la línea del fuera de juego), Portería y Libre (arrastra para girar, rueda para acercar). Se puede desactivar durante el partido con el botón «Jugadas en 3D». Si el navegador no admite 3D, el juego sigue en 2D.

### Estadio y gráficos (nuevo)

- **Estadio en forma de cuenco**: las gradas rodean todo el campo con las esquinas cerradas. Según la categoría del partido hay tres tamaños: *pequeño* (dos gradas bajas, torres de luz y árboles alrededor), *mediano* (un anfiteatro y cubierta en las bandas) y *grande* (dos anfiteatros, palcos acristalados, cubierta completa con focos y dos videomarcadores con el resultado).
- **Público en 3D**: miles de aficionados con los colores del equipo local, la afición visitante en una esquina, y todos saltan cuando marca su equipo. Las filas de atrás quedan en la sombra de la cubierta.
- Vallas de publicidad luminosas que se desplazan, banquillos con suplentes, banderines que ondean, redes de malla, edificios de la ciudad y cielo con nubes (o estrellas por la noche).
- **Jugadores más realistas**: cuerpo con hombros y cintura, rodillas y codos que se doblan al correr, cara con ojos y cejas, y el nombre y el dorsal en la espalda.
- **Calidad automática**: en el móvil (o en ordenadores sin tarjeta gráfica) se dibuja una versión más ligera. Se puede forzar escribiendo en la consola del navegador `localStorage.setItem('fut-graficos', 'alta')` (o `'baja'`).
- El código del estadio está en `js/estadio3d.js`.

## Modos de juego

- **Árbitro · temporada**: la carrera de siempre, ahora con 10 países y copas.
- **Árbitro · historia**: tu carrera contada como una historia, desde la academia hasta la final del Mundial (ver abajo).
- **Jugador · historia** (nuevo): eres un chaval del barrio que quiere llegar a futbolista (ver abajo).

## Jugador · historia (entrega A)

Una historia original con escenas «de película»: fondos pintados, retratos con expresiones, subtítulos y decisiones con tiempo límite. Cada respuesta tiene un tono (🤝 humilde, 🔥 ambicioso, ⚡ rebelde) que va formando tu carácter y cambia tu relación con cada personaje (tu hermana Irene, el viejo portero Tomás, tu amigo Quique, el ojeador, la directora de la cantera, el rival Yerai…).

- **Creación**: nombre, país, posición (delantero, extremo o mediapunta), aspecto y dorsal.
- **Prólogo**: escena en el barrio → final del torneo del barrio → el ojeador → noche en casa → jornada de pruebas → veredicto → ofertas de clubes (según tu nota, incluso del extranjero) → despedida en la estación → llegada a la cantera.
- **Partidos como jugador**: el partido avanza solo en 3D y se congela en tus jugadas. Eliges qué hacer (disparo, regate, pase, desmarque…) y aciertas en la barra de precisión. Tu nota sube o baja con cada acción.
- Tras cada partido, Quique lo publica en tus redes y ganas seguidores; tus habilidades mejoran poco a poco.
- **Tiros**: primero eliges dónde en la portería, dividida en 9 cuadrados (ves hacia dónde está cerrado el portero), y luego cómo golpear con la barra. Si pulsas dentro del verde, el balón va al cuadrado elegido; cerca del verde se desvía a un cuadrado de al lado; lejos, se va fuera. El palo solo sale cuando se desvía poco.
- **Pases**: primero eliges la zona del campo (verde = compañero libre, azul = espacio para correr, naranja = marcado, rojo = arriesgado) y luego la fuerza con la barra.
- La aguja de la barra va a velocidad constante y más despacio que antes; la zona verde es más ancha cuanto mejor es tu habilidad.

### Partidos realistas

Entre tus jugadas, el partido se juega de verdad en 3D:

- Cada equipo construye la jugada con pases cortos a compañeros cercanos, conducciones, cambios de banda, centros y desmarques. El balón se pierde por entradas, intercepciones, despejes o porque sale fuera.
- Los equipos suben y se repliegan como un bloque. Uno o dos jugadores presionan al que lleva el balón, la defensa mantiene su línea y los laterales suben por la banda.
- Hay saque inicial, saques de banda, de puerta y de esquina, faltas con su saque, tarjetas amarillas y fueras de juego.
- Los goles y las ocasiones de los demás se ven en el campo (disparo, parada, palo o gol), con celebración, repetición y saque de centro. El resultado sigue dependiendo del nivel de cada equipo.
- El partido tiene descanso (con estadísticas), tiempo añadido en cada parte y pitido final. La cámara de televisión sigue el balón.
- En directo se ven la posesión, los tiros, los tiros a puerta y los córners.
- Un partido dura unos 3 minutos al ritmo normal. Puedes acelerarlo (×2, ×4) o pulsar «Saltar a mi jugada».
- El motor está en `js/simPartido.js`.

### Capítulo 2 · La cantera (entrega B1)

- **Tu semana**: cada semana tienes 2 acciones (entrenar tiro, regate, pase o gimnasio con un mini-juego; descansar; grabar un vídeo con Quique; quedar con alguien) y después el partido.
- **Confianza del míster** (0-100): desde 60 eres titular, desde 35 suplente (entras en la segunda parte) y por debajo no vas convocado. Sube con buenos entrenos, buenas notas y cumpliendo lo que te pide antes de cada partido.
- **Forma** (baja con partidos y entrenos, afecta a tus habilidades en el campo) y **ánimo** (cambia tu nota de partida).
- **Redes**: un muro con lo que dicen de ti y, tras cada partido, puedes publicar en tono humilde, ambicioso o rebelde (lo rebelde puede acabar en polémica). Con muchos seguidores llega tu primer patrocinador.
- **Liga juvenil** de 7 jornadas con clasificación; los 4 primeros juegan la **Copa juvenil** (semifinal y final, con penaltis si hay empate).
- Escenas nuevas: el vestuario, Yerai (compañero o rival según tu club), Irene, el despacho del míster, una fiesta la noche antes de un partido, Tomás, la semifinal, la final y tres finales distintos.

### Capítulo 3 · El salto (entrega B2)

- **Primer equipo en Primera**: 8 jornadas contra todos los equipos de tu liga. Empiezas con poca confianza (no convocado), debutas sí o sí en la semana 3 y, desde 42 de confianza, eres suplente; desde 70, titular.
- Personajes nuevos: **Rodrigo Aldana** (entrenador del primer equipo), **Santi Ferro** (capitán veterano: mentor o enemigo según lo trates) y **Carla Ruiz** (periodista). Al final aparece Olivia Brandt, que será tu agente en el capítulo 4.
- **Dinero**: primer contrato (sueldo semanal y prima de 50.000 € por firmar; si negocias, cobras más pero el club lo recuerda), primas por gol, asistencia y victoria, patrocinio de Vértice y, con muchos seguidores, la oferta de la gran marca Nimbus.
- **💰 Tu vida** (no gasta acciones):
  - *Aspecto*: peinado, barba, tinte y tatuajes.
  - *Ropa y joyas*: estilos de ropa, cadenas, pendientes, gafas de sol, bolso, reloj y botas doradas. Lo que llevas se ve en tu retrato, y el tinte y las botas también en el partido 3D.
  - *Coches*: del compacto al hiperdeportivo.
  - *Casa*: del piso con Nico a la mansión. Cambia el fondo de las escenas en casa.
  - *Inversiones*: depósito, piso para alquilar, el negocio de Quique y una moneda digital arriesgada. Informe cada 4 semanas.
  - *Ayudar*: el alquiler de Irene, el campo de El Hoyo o tu fundación.
- **Imagen (humilde ↔ lujo)**: con mucho lujo ganas seguidores y marcas, pero la prensa te critica, el míster duda y Irene y Tomás se alejan. Siendo humilde la gente te adora, aunque las marcas tardan más. Hay escenas que reaccionan a tu coche y a tu estilo de vida.
- Los precios y textos de la tienda están en `data/jugador.json` (apartado `tienda`) y el capítulo en el apartado `cap3`.

### Capítulo 4 · La presión (entrega B3a)

- **Jornadas 9 a 16** de la liga, con la clasificación que dejaste en el capítulo 3.
- **Olivia Brandt, agente**: si firmas con ella se queda un 10 % (un 8 % si regateas) de tu sueldo y patrocinios cada semana, pero consigue renovaciones mucho mejores.
- **Renovación del contrato** en la semana 2: sueldo y prima según tengas agente o no y según lo que pidas.
- **📰 Presión mediática** (nueva barra): sube con los partidos malos, la vida de lujo y las respuestas polémicas; si pasa de 70, el ánimo baja cada semana y, si llega a 80, hay una escena especial.
- **Semana 4, el golpe**: una lesión (más probable si llegas con poca forma) o una mala racha. En la lesión eliges: recuperarte bien (te pierdes un partido), fisio exprés (llegas con poco riesgo) o forzar e infiltrarte (juegas peor y puedes recaer tres semanas).
- **Yerai vuelve** con otro club de Primera en la semana 5 (si estás lesionado, lo ves desde la grada).
- **Santi Ferro** te da el brazalete para un partido (si os lleváis bien) o te monta una bronca en el vestuario.
- **Irene** se queda sin piso: puedes comprarle una casa, pagarle un alquiler o desentenderte.
- **💰 Tu vida** suma la pestaña *Caprichos*: vacaciones y fiestas (una vez cada una por capítulo, con efectos en forma, ánimo, presión y seguidores) y barcos con gasto semanal. En *Ayudar* aparece la casa para Irene.
- El capítulo está en `data/jugador.json` (apartado `cap4`); hereda del `cap3` las acciones, charlas, primas y patrocinios.

### Capítulo 5 · El derbi (entrega B3b)

- **Jornadas 17 (el derbi) y 18 (la última)**, con la clasificación del capítulo 4.
- **La semana del derbi, día a día**: rueda de prensa con Carla (lunes), El Hoyo con un mural o una pintada según tu imagen (martes), los ultras rivales a la salida (miércoles), el plan de Aldana según tu papel (jueves) y la noche sin dormir (viernes: llamar a tu gente, estudiar vídeos —empiezas el derbi con mejor nota— o salir con el coche).
- **El derbi**: de noche, estadio grande, tifo con los colores del club en el fondo local, bengalas y un momento de juego más. Después, la ciudad celebra o pide explicaciones.
- **Última jornada**: lo que os jugáis depende de la tabla (título, Europa, descenso o nada) y el rival es el club de Yerai. **Santi Ferro se retira**: te deja el brazalete para la temporada que viene si os lleváis bien (relación 60 o más) o se despide con una última charla.
- **Gala de premios**: Mejor jugador joven, Gol de la temporada y Favorito de la afición, según tus números de las 18 jornadas (nota media, goles, asistencias, seguidores e imagen). Puedes ganar, quedar finalista o no estar nominado. Cada premio da 25.000 € y 15.000 seguidores.
- **Resumen de la temporada**: partidos, goles, asistencias, nota media, mejor partido, dinero, patrimonio, relaciones y tu carácter.
- **Julián Herrero, el seleccionador**: te convoca, te sigue de cerca o no cuenta contigo todavía.
- **Verano**: pueblo con tu familia, preparador privado o yate en Ibiza. Y Olivia te cuenta que 2 o 3 clubes grandes de otros países preguntan por ti (se decidirá en la próxima entrega).
- Está en `data/jugador.json` (apartado `cap5` y escenas `c5_*`).

### Capítulo 6 · El mercado (entrega C1)

- **Las ofertas**: los clubes extranjeros que preguntaron por ti en el capítulo 5 (de 1 a 3, según tu nota media de la temporada) y la renovación de tu club (con el brazalete si Ferro te lo dejó). Cada oferta muestra sueldo, prima, papel en el equipo, ciudad, idioma y ambiente.
- **La negociación**: «Pedir más» sube sueldo y prima, pero el club puede retirar la oferta. Con Olivia el riesgo es menor y ella se queda su comisión de la prima; sin agente, más riesgo y sin comisión. Tras tres subidas es su última oferta. Tu club solo sube una vez, pero nunca se retira.
- **Lo que opina tu gente**: cena con Irene y Tomás, El Hoyo con Quique y el despacho del presidente (Ignacio Valcárcel) y Aldana. En la pantalla de la decisión, lo que dicen las redes.
- **Quedarte**: fiesta en el barrio, más sueldo y, si tenías el brazalete prometido, eres capitán.
- **Irte**: rueda de prensa de despedida, último adiós en El Hoyo, mudanza (vender tu casa o dejársela a Irene y Tomás, vender o llevarte el coche, elegir casa en la nueva ciudad), elección de dorsal, presentación ante la nueva afición y primer día con el nuevo entrenador y un compañero que te ayuda.
- **🌍 Adaptación** (nueva barra, solo si te vas): empieza en 30/100. En la entrega C2 hará que rindas un poco menos al principio.
- Está en `data/jugador.json` (apartado `cap6`, con idioma, ambiente y nombres por país, y escenas `c6_*`).

### Capítulo 7 · La pretemporada (entrega C2)

- **Dos semanas** con el motor de semanas de siempre (acciones, charlas con el míster, Tu vida), pero sin liga: los amistosos no dan primas ni suman puntos.
- **Semana 1**: primer día (si te fuiste, con tu nuevo entrenador y compañero; si te quedaste, como referente o capitán), la **gira de verano** (firmas, patrocinadores o escapada nocturna) y un **amistoso jugable** contra un grande de otro país.
- **Semana 2**: Yerai te escribe (a veces cambia de equipo, a veces se queda) y, si el seleccionador te convocó, **concentración y debut con la selección** en un amistoso internacional jugable, con Herrero como míster. Si no, el **trofeo de verano** ante tu afición.
- **🌍 Adaptación** (si te fuiste): resta un poco a tus habilidades en los partidos del club mientras no llegue a 100. Sube 10 cada semana y con la nueva acción **«Clase de idioma»** (+8). Con la selección no cuenta.
- Escena final: arranca tu segunda temporada. Está en `data/jugador.json` (apartado `cap7` y escenas `c7_*`).

### Capítulo 8 · Segunda temporada (entrega D1)

- **Jornadas 1 a 9** de tu segunda liga (la de tu club nuevo si te fuiste), con la clasificación al día.
- **Copa Continental**: si tu club entra (los mejores de su liga), juegas la **fase de grupos** (3 partidos a las 21:00 contra clubes de otros países) con su propia tabla. Los dos primeros pasan a las eliminatorias del capítulo 9.
- **Selección**: a mitad de capítulo Herrero da su lista para un partido de clasificación. Entras si tu media de notas y tu presión lo permiten; si no, es una semana de parón para descansar.
- **Darío Montes**, un rival que llega para quitarte el puesto: según cómo le trates acabará siendo un amigo o un choque.
- Una escena de **vestuario** (si te quedaste) o de **añoranza** (si te fuiste), y Yerai si juega en tu misma liga.
- Al final, el **mercado de invierno**: una oferta que puedes aceptar o rechazar (si no te adaptas, tu antiguo club te propone volver).
- Todo está en `data/jugador.json` (apartado `cap8` y escenas `c8_*`). El capítulo 9 («Todo o nada») cerrará la temporada.

Los gráficos 3D también se han mejorado: luz y sombras más suaves, césped con más detalle, gradas con público, cubierta y focos, y jugadores con cuerpo, pelo, botas y sombra.

Cada modo tiene su propia partida guardada: empezar o borrar una historia no toca tu carrera del Modo temporada, ni al revés.

## Modo historia

- **Prólogo en la Academia**: conoces a tu mentor (Ernesto Valdivia) y a tu rival (Bruno Esparza) y pasas tres pruebas: un test físico (pulsa cuando el marcador esté en la zona verde), un examen de reglas de 6 preguntas y un partido de prácticas de juveniles. La media de las tres es tu nota de la Academia.
- **Elegir país**: según tu nota te llegan 2 o 3 ofertas de federaciones. Las pruebas mejoran tus habilidades de partida (físico, lectura y gestión) y la nota decide cuánto confía en ti la federación al llegar. El rival se va a otro país.
- **7 capítulos**, cada uno con un objetivo: 4 primeros partidos, llegar a Primera, un derbi de Primera con 7 o más, la final de la copa, la insignia internacional, una gran noche internacional y la final de la Copa del Mundo. Se ven en la nueva pestaña **📖 Historia** del despacho.
- **Escenas con diálogo** al empezar y terminar cada capítulo y tras ciertos partidos (un mal partido, un partidazo, un soborno aceptado o denunciado, una propuesta de patrocinio). Lo que respondes cambia tu relación con el mentor, el rival, la agente y la periodista, y a veces tu reputación, tu dinero o tus habilidades.
- **Relaciones con efecto**: con el mentor a 70 o más te defiende ante el Comité tras un mal partido; con la periodista a 70 o más la prensa te trata mejor y a 30 o menos, peor; si firmas con la agente cobras un 10 % más por partido.
- **Llamadas antes de los grandes partidos** (debut en Primera, derbis, final de copa, partidos internacionales y torneos): quien llama te propone un objetivo (sin errores graves, nota mínima, autoridad, trabajar bien con el VAR). Si lo cumples, ganas su confianza y reputación; si no, la pierdes.
- **El rival también avanza**: al final de cada temporada sabrás cómo le va (ascensos, insignia, finales) y podrás contestarle.

## Países

Hay 10 países ficticios: **Ibérica, Albión, Galia, Germania, Itálica, Lusitania, Batavia, Flandria, Caledonia y Anatolia**. Cada uno tiene su Primera y su Segunda División (10 clubes con estadio, colores, derbis y 16 jugadores con nombres al estilo del país) y su propia copa.

- **Dónde empiezas**: en Ibérica, desde Regional (el camino largo). En los demás, directamente en Segunda.
- **Estilo de cada país**: cambia lo que pasa en el campo. Albión es muy físico y deja jugar (mucha ley de la ventaja, pocas simulaciones); Itálica y Lusitania tienen muchas simulaciones y protestas; Anatolia y Caledonia tienen un ambiente caliente con más tanganas; Batavia y Germania son tranquilos.
- **Fichar por otro país**: si acabas una temporada en Primera con media de 7 o más, federación de 70 o más y buena reputación general, otras dos federaciones te ofrecen arbitrar en su Primera. Conservas habilidades, dinero y experiencia, pero afición, prensa y clubes empiezan de cero.

## Copas nacionales

- 16 equipos (los 10 de Primera y 6 de Segunda). Octavos en la jornada 3, cuartos en la 5, semifinales en la 7 y la final en la 9. Se ve el cuadro en la pestaña 🏆 Temporada.
- **Designaciones**: si la federación confía en ti, el Comité de Árbitros te escribe al 📱 Móvil para pitar un partido de copa. Si aceptas, sustituye a tu partido de liga de esa semana; si rechazas, la federación lo apunta. Octavos y cuartos: Segunda o Primera. Semifinales y final: solo Primera, con más reputación (y para la final, buena media).
- **Prórroga**: si hay empate, 30 minutos más con más cansancio, nuevas jugadas y otra decisión de tiempo añadido.
- **Tanda de penaltis**: dos lanzamientos traen una decisión: ¿se adelantó el portero antes del disparo (repetir o parada válida)? y ¿entró el balón tras botar junto a la línea? En la repetición, la línea azul marca la línea de gol.
- **Final**: estadio nacional, tensión máxima, prima de tres sueldos y portadas para bien o para mal.

## Competiciones internacionales

- **Insignia internacional**: se gana al acabar una temporada en Primera con media de 7 o más y 70 o más de reputación en la federación. Da acceso a los partidos internacionales y añade la barra 🌐 **Comité Continental**, que sube o baja con tus actuaciones fuera. Si baja de 25 o bajas de Primera, la pierdes.
- **Copa Continental de Clubes**: 16 clubes (el mejor de cada país y los 6 siguientes más fuertes). Octavos en la jornada 2, cuartos en la 4, semifinales en la 6 y la **final al acabar la liga**. Las designaciones llegan al 📱 Móvil; la final se ofrece en una pantalla especial. Nunca pitas a clubes de tu país.
- **Torneos de selecciones** (en verano): al acabar las temporadas pares se juega la **Copa Continental de Naciones** (temporadas 2, 6, 10…, 8 selecciones) o la **Copa del Mundo** (temporadas 4, 8, 12…, 16 selecciones, con 6 de otros continentes). Si tienes la insignia y buena reputación, te convocan: pitas un partido y, según tu nota, te llaman para la siguiente ronda, hasta la final. No puedes pitar a tu propia selección.
- **Partidos internacionales**: VAR siempre, la tensión y el estilo de juego mezclan los de los dos equipos, primas mucho más altas y solo redes de apuestas internacionales en los sobornos (más dinero y más riesgo). Si amañas un partido internacional y te pillan: **escándalo internacional**.
- En la pestaña 🏆 Temporada verás el cuadro de la Copa Continental y tu **trayectoria internacional** (insignia, partidos, torneos y finales).

## Modo carrera

- En Ibérica empiezas en **Regional** y puedes subir a Tercera, Segunda y Primera. Cada categoría tiene su liga ficticia, su sueldo, estadios más grandes, más presión y menos tiempo para decidir.
- Cada **temporada** tiene 10 jornadas. Al final, si tu nota media y tu reputación en la federación llegan al mínimo, asciendes; si tu media es muy baja, desciendes.
- Cada **semana** tienes 3 acciones: entrenar una habilidad, descansar, estudiar el vídeo del próximo partido o dar una rueda de prensa.
- **Cansancio**: pitar y entrenar cansa. Si no descansas, empiezas los partidos con menos físico.
- **Habilidades**: lectura del juego (ves mejor), físico (te cansas menos), gestión (pierdes menos autoridad, menos tanganas), presión (más tiempo para decidir) y VAR (tendrá efecto en la fase 3).
- **Reputación** en 4 barras: federación (ascensos), aficionados (tensión de la grada), prensa (tono de los titulares) y jugadores (autoridad inicial).
- **Dinero**: sueldo por partido y gastos semanales. Puedes contratar un preparador físico. El dinero negro se puede usar, pero sube la sospecha.
- Las partidas guardadas de la fase 1 se convierten solas y siguen en Primera.

## VAR, tiempo añadido y lesiones

- **VAR** (en Segunda y Primera; se activa con `tieneVAR` en el archivo de cada liga): en goles, penaltis, fueras de juego y rojas, si te equivocas claramente la sala VAR puede llamarte al monitor. Te dice qué propone, pero también puede equivocarse. Con más nivel de la habilidad VAR, acierta más y tienes más tiempo frente al monitor. Corregir un error salva gran parte de la nota; ignorar al VAR cuando tenía razón penaliza mucho.
- **Tiempo añadido**: al llegar al 45 y al 90 eliges cuántos minutos añadir. Lo correcto depende de lo que se ha parado el partido (goles, penaltis, VAR, lesiones, tanganas, hidratación, cambios y pérdidas de tiempo). Si te quedas corto protesta quien pierde; si te pasas, quien gana.
- **Lesiones**: un jugador en el suelo. Golpe en la cabeza (queda inmóvil) o lesión seria (se retuerce): para y llama a las asistencias. Golpe leve (está sentado): para un momento. Teatro del equipo que gana al final: deja seguir o saca amarilla.
- **Factores del partido**: en las dos últimas jornadas el partido es decisivo (más tensión); los equipos a los que perjudicaste hace poco llegan resentidos (protestan más); con calor hay pausas de hidratación y con lluvia hay más resbalones.

## Fuera del campo: móvil, redes, presiones y sobornos

- **📱 Móvil** (pestaña del despacho): mensajes, regalos, invitaciones, amenazas, citaciones de la federación y lo que dicen de ti en redes.
- **Redes sociales**: tras cada partido, publicaciones de aficionados, periodistas y cuentas neutrales. Un error gordo (o un gran arbitraje) puede hacerse viral y mover tu reputación. Gastar dinero negro hace que la gente se pregunte de dónde sale.
- **Rueda de prensa tras partidos polémicos**: te preguntan por la jugada concreta. Defender una decisión equivocada te hunde; reconocerla suaviza el golpe.
- **Presiones**: regalos (quedártelo, devolverlo o declararlo), cenas con directivos (cuidado con las fotos), declaraciones de presidentes y llamadas del comité. Si aceptas regalos de un club y luego tus errores le favorecen, la prensa hablará de «árbitro casero».
- **Relación con cada club** (en la Ficha): recuerdan tus errores, regalos y denuncias. Los que te tienen manía llegan resentidos.
- **Sobornos completos**: chantajes si ya aceptaste antes, amenazas que suben de nivel (puedes pedir protección policial) e investigación con citación: colaborar (sanción larga, salvas la carrera), negarlo, contratar un abogado o delatar a la red (testigo protegido).
- **Finales**: expulsión de por vida o escándalo nacional, con portadas, juicio y resumen de tu carrera.

## Cambiar nombres y textos (sin tocar código)

Todo está en la carpeta `data/`:

| Archivo | Qué contiene |
|---|---|
| `carrera.json` | Ajustes del modo carrera: categorías, sueldos, gastos, notas de ascenso y descenso, cansancio, entrenamiento y preguntas de la rueda de prensa |
| `paises.json` | Los 10 países: nombre, descripción, colores, dónde se empieza, nombre de la copa, estilo de juego y qué archivo de liga usa cada categoría |
| `primera-{país}.json`, `segunda-{país}.json` | Primera y Segunda de cada país (por ejemplo `primera-albion.json`) |
| `selecciones.json` | Las 16 selecciones ficticias: nombre, colores, nivel, estadios (si organizan un torneo), jugadores y estilo (las de otros continentes) |
| `jugador.json` | Modo jugador: personajes (nombre, rol y aspecto del retrato), posiciones, partidos del prólogo y todas las escenas con sus diálogos, opciones y efectos |
| `historia.json` | Modo historia: personajes, capítulos y objetivos, escenas y diálogos (con sus opciones y efectos), eventos, llamadas, objetivos de las llamadas, preguntas del examen de la academia y ofertas según la nota |
| `competiciones.json` | Nombres, rondas, primas y requisitos de la insignia, la Copa Continental de Clubes y los torneos de selecciones, y medios extranjeros |
| `liga-iberica.json` | Primera División: clubes, colores, estadios, jugadores (dorsal, nombre, posición, temperamento) y derbis |
| `segunda-iberica.json`, `tercera-iberica.json`, `regional-meseta.json` | Las ligas de las categorías inferiores, con el mismo formato |
| `momentos.json` | Lo que "ve" el árbitro en cada jugada (frases claras y dudosas), incluidas las lesiones, y los criterios del reglamento y del tiempo añadido |
| `sobornos.json` | Ofertas de soborno (quién, mensaje, petición, dinero y riesgo), chantajes y amenazas por nivel |
| `presiones.json` | Regalos, cenas, declaraciones de presidentes y llamadas del comité |
| `redes.json` | Usuarios y publicaciones de redes sociales |
| `prensa.json` | Medios ficticios, titulares y preguntas de la rueda de prensa sobre jugadas |

Consejos: respeta las comillas y las comas del formato JSON y no cambies los campos `id`. Los colores van en formato `#rrggbb`.

## Estructura del código

- `js/motor.js`: simulación del partido, momentos clave, prórroga, tanda de penaltis, puntuación y nota.
- `js/escena3d.js`: estadio, jugadores, balón y cámaras en 3D de las jugadas clave.
- `js/visor3d.js`: reproductor 3D (cámaras, pausa, cámara lenta, imagen a imagen, minimapa).
- `lib/three.min.js`: Three.js 0.187.0 (licencia MIT, ver `lib/three-LICENSE.txt`), la librería del 3D.
- `js/campo.js`: dibujo del campo 2D.
- `js/sobornos.js`: ofertas y consecuencias de cada partido (sueldo, reputación, sospecha, prensa e investigación).
- `js/modoJugador.js`: Modo jugador (creación, prólogo, ofertas y ficha del jugador).
- `js/entrenos.js`: mini-juegos de entrenamiento (tiro, regate, pase y gimnasio).
- `js/cine.js`: escenas de película (fondos pintados, retratos y diálogos con decisiones).
- `js/partidoJugador.js`: partido como futbolista, en 3D, con decisiones y barra de precisión.
- `js/historia.js`: Modo historia (academia, capítulos, escenas, relaciones, llamadas y rival).
- `js/internacional.js`: insignia, Copa Continental de Clubes y torneos de selecciones.
- `js/copa.js`: copas nacionales (cuadro, designaciones, resultados y final).
- `js/carrera.js`: modo carrera (semana, habilidades, cansancio, dinero, reputación, temporadas y ascensos).
- `js/mundo.js`: lo de fuera del campo (móvil, presiones, redes, clubes, amenazas, chantajes, investigación y rueda de prensa).
- `js/app.js`: pantallas e interfaz.
- `js/guardado.js`: partidas guardadas en el navegador (localStorage), una para cada modo (árbitro temporada, árbitro historia y jugador).
