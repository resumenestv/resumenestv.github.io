# Resúmenes TV

**Todos los resúmenes oficiales, a un clic.** Web que reúne, ordenados por jornada, los vídeos resumen que publican en YouTube LaLiga, Premier League (vía DAZN Fútbol), Serie A, Bundesliga y Ligue 1.

Web: https://resumenestv.github.io

## Cómo funciona

- Cada hora, GitHub ejecuta `scripts/actualizar.mjs` (pestaña **Actions**). El programa consulta YouTube y football-data.org, guarda el resultado en `data/datos.json` y publica la web.
- La web (`index.html`) solo lee `data/datos.json`: no consulta YouTube y no gasta cuota por visitante.
- Si a alguna jornada ya terminada le faltan vídeos, aparece en **[AVISOS.md](AVISOS.md)**.

## Ajustes y correcciones a mano

Todo está en **`scripts/ajustes.mjs`**:

- `forzar`: añade un vídeo concreto a una jornada (gana a cualquier otro del mismo partido).
- `fijos`: fija exactamente los vídeos de una jornada.
- El id de un vídeo es lo que va después de `watch?v=` en su enlace de YouTube.

Al guardar un cambio en ese archivo, la web se actualiza sola en unos minutos.

## Claves (Settings → Secrets and variables → Actions)

- `YOUTUBE_API_KEY`: clave de la YouTube Data API v3, restringida solo a esa API (sin restricción de sitios web, porque la usa el servidor).
- `FOOTBALL_DATA_TOKEN`: clave gratuita de football-data.org (calendarios y clasificaciones).

Los vídeos pertenecen a sus canales oficiales en YouTube y se reproducen con el reproductor oficial de YouTube.
