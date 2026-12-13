# REF: Simulador de Árbitro (Fase 1)

Juego de navegador hecho con HTML, CSS y JavaScript, sin instalaciones.

## Cómo abrirlo

El juego lee sus datos de archivos JSON, y los navegadores no permiten leerlos si haces doble clic en `index.html`. Hay que abrirlo desde una dirección web:

- **GitHub Pages**: publicando el repositorio, el juego queda en `…/ref/`.
- **En tu ordenador**: dentro de esta carpeta, ejecuta `python3 -m http.server` y abre `http://localhost:8000`.

## Vista 3D

En cada jugada clave la acción se ve en 3D. Cada tipo de entrada tiene su propio gesto (de pie, lanzada con una pierna, plancha a dos piernas con los tacos por delante, piscinazo…). El botón «Ir al contacto» salta al instante del choque y «❓ Criterios del reglamento» recuerda cuándo sacar tarjeta (textos editables en `data/momentos.json`). Cámaras: Árbitro (lo que ve tu árbitro), TV, Primer plano (a ras de césped, junto al choque), Asistente (a ras de la línea del fuera de juego), Portería y Libre (arrastra para girar, rueda para acercar). Se puede desactivar durante el partido con el botón «Jugadas en 3D». Si el navegador no admite 3D, el juego sigue en 2D.

## Cambiar nombres y textos (sin tocar código)

Todo está en la carpeta `data/`:

| Archivo | Qué contiene |
|---|---|
| `liga-iberica.json` | Nombre de la liga, clubes, colores, estadios, jugadores (dorsal, nombre, posición, temperamento) y derbis |
| `momentos.json` | Lo que "ve" el árbitro en cada jugada (frases claras y dudosas) |
| `sobornos.json` | Ofertas de soborno: quién las hace, el mensaje, lo que piden, el dinero y el riesgo |
| `prensa.json` | Medios ficticios y titulares |

Consejos: respeta las comillas y las comas del formato JSON y no cambies los campos `id`. Los colores van en formato `#rrggbb`.

## Estructura del código

- `js/motor.js`: simulación del partido, momentos clave, puntuación y nota.
- `js/escena3d.js`: estadio, jugadores, balón y cámaras en 3D de las jugadas clave.
- `js/visor3d.js`: reproductor 3D (cámaras, pausa, cámara lenta, imagen a imagen, minimapa).
- `lib/three.min.js`: Three.js 0.187.0 (licencia MIT, ver `lib/three-LICENSE.txt`), la librería del 3D.
- `js/campo.js`: dibujo del campo 2D.
- `js/sobornos.js`: ofertas y consecuencias (sueldo, reputación, sospecha, prensa e investigación).
- `js/app.js`: pantallas e interfaz.
- `js/guardado.js`: partida guardada en el navegador (localStorage).
