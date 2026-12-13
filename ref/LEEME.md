# REF: Simulador de Árbitro (Fase 1)

Juego de navegador hecho con HTML, CSS y JavaScript, sin instalaciones.

## Cómo abrirlo

El juego lee sus datos de archivos JSON, y los navegadores no permiten leerlos si haces doble clic en `index.html`. Hay que abrirlo desde una dirección web:

- **GitHub Pages**: publicando el repositorio, el juego queda en `…/ref/`.
- **En tu ordenador**: dentro de esta carpeta, ejecuta `python3 -m http.server` y abre `http://localhost:8000`.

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
- `js/campo.js`: dibujo del campo 2D.
- `js/sobornos.js`: ofertas y consecuencias (sueldo, reputación, sospecha, prensa e investigación).
- `js/app.js`: pantallas e interfaz.
- `js/guardado.js`: partida guardada en el navegador (localStorage).
