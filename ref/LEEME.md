# REF: Simulador de Árbitro (Fase 3: VAR, tiempo añadido y lesiones)

Juego de navegador hecho con HTML, CSS y JavaScript, sin instalaciones.

## Cómo abrirlo

El juego lee sus datos de archivos JSON, y los navegadores no permiten leerlos si haces doble clic en `index.html`. Hay que abrirlo desde una dirección web:

- **GitHub Pages**: publicando el repositorio, el juego queda en `…/ref/`.
- **En tu ordenador**: dentro de esta carpeta, ejecuta `python3 -m http.server` y abre `http://localhost:8000`.

## Vista 3D

En cada jugada clave la acción se ve en 3D. Cada tipo de entrada tiene su propio gesto (de pie, lanzada con una pierna, plancha a dos piernas con los tacos por delante, piscinazo…). El botón «Ir al contacto» salta al instante del choque y «❓ Criterios del reglamento» recuerda cuándo sacar tarjeta (textos editables en `data/momentos.json`). Cámaras: Árbitro (lo que ve tu árbitro), TV, Primer plano (a ras de césped, junto al choque), Asistente (a ras de la línea del fuera de juego), Portería y Libre (arrastra para girar, rueda para acercar). Se puede desactivar durante el partido con el botón «Jugadas en 3D». Si el navegador no admite 3D, el juego sigue en 2D.

## Modo carrera

- Empiezas en **Regional** y puedes subir a Tercera, Segunda y Primera. Cada categoría tiene su liga ficticia, su sueldo, estadios más grandes, más presión y menos tiempo para decidir.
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

## Cambiar nombres y textos (sin tocar código)

Todo está en la carpeta `data/`:

| Archivo | Qué contiene |
|---|---|
| `carrera.json` | Ajustes del modo carrera: categorías, sueldos, gastos, notas de ascenso y descenso, cansancio, entrenamiento y preguntas de la rueda de prensa |
| `liga-iberica.json` | Primera División: clubes, colores, estadios, jugadores (dorsal, nombre, posición, temperamento) y derbis |
| `segunda-iberica.json`, `tercera-iberica.json`, `regional-meseta.json` | Las ligas de las categorías inferiores, con el mismo formato |
| `momentos.json` | Lo que "ve" el árbitro en cada jugada (frases claras y dudosas), incluidas las lesiones, y los criterios del reglamento y del tiempo añadido |
| `sobornos.json` | Ofertas de soborno: quién las hace, el mensaje, lo que piden, el dinero y el riesgo |
| `prensa.json` | Medios ficticios y titulares |

Consejos: respeta las comillas y las comas del formato JSON y no cambies los campos `id`. Los colores van en formato `#rrggbb`.

## Estructura del código

- `js/motor.js`: simulación del partido, momentos clave, puntuación y nota.
- `js/escena3d.js`: estadio, jugadores, balón y cámaras en 3D de las jugadas clave.
- `js/visor3d.js`: reproductor 3D (cámaras, pausa, cámara lenta, imagen a imagen, minimapa).
- `lib/three.min.js`: Three.js 0.187.0 (licencia MIT, ver `lib/three-LICENSE.txt`), la librería del 3D.
- `js/campo.js`: dibujo del campo 2D.
- `js/sobornos.js`: ofertas y consecuencias de cada partido (sueldo, reputación, sospecha, prensa e investigación).
- `js/carrera.js`: modo carrera (semana, habilidades, cansancio, dinero, reputación, temporadas y ascensos).
- `js/app.js`: pantallas e interfaz.
- `js/guardado.js`: partida guardada en el navegador (localStorage).
