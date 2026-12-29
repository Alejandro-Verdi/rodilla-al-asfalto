# Rodilla al asfalto

Videojuego 3D de motos de gran premio, en español y en horizontal, para móvil, teclado o mando.

**Jugar:** https://TU-USUARIO.github.io/rodilla-al-asfalto/

## Qué incluye

- Tutorial y carreras sueltas
- Fines de semana de gran premio y campeonato de ocho circuitos
- Contrarreloj con fantasma
- Carreras por turnos en el mismo móvil
- Modo carrera: una historia de Moto2 a MotoGP, con contratos, decisiones con consecuencias y lesiones según el accidente
- Clima que cambia en carrera, daños por piezas, sanciones y repeticiones de televisión
- Perfil de piloto, vestuario, tienda con monedas del juego y retos diarios
- Entrada como invitado, sin crear cuenta; el progreso se guarda en el navegador

## Cómo se juega

- **Móvil:** gira el teléfono a horizontal y usa los controles táctiles.
- **Ordenador:** teclado o mando.

## Publicar en GitHub Pages

1. Sube todo el contenido de esta carpeta a la raíz del repositorio (con `index.html` en la raíz).
2. En GitHub, ve a **Settings → Pages**.
3. En **Build and deployment**, elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`.
4. Guarda. En unos minutos el juego estará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

Cada vez que subas un cambio a la rama `main`, la página se actualiza sola.

## Editar el juego

- `index.html` — la página y el orden de carga de los scripts.
- `css/` — estilos del juego y de la sala de inicio.
- `js/` — el código del juego, un archivo por sistema (carrera, circuitos, perfil, cuenta, audio…).
- `lib/` — Three.js, el motor 3D.

Puedes editar los archivos directamente en GitHub (botón del lápiz) o pedirle los cambios a tu IA y subir los archivos nuevos. No hace falta compilar nada: es HTML, CSS y JavaScript tal cual.

## Notas

La sala en línea con código y la copia en la nube funcionaban dentro de Claude. En esta versión web el juego guarda el progreso en el navegador de cada jugador y el multijugador disponible es el modo por turnos en el mismo dispositivo.
