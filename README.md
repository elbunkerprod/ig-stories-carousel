# IG Stories · Carousel · Video — El Búnker

App local para crear publicaciones de Instagram (historias, carruseles de feed y reels de video) a partir de los beats publicados en [elbunker.com.ar](https://www.elbunker.com.ar). Todo corre en el navegador: no se suben archivos a ningún servidor.

## Secciones

| Ruta | Herramienta | Formato | Salida |
|------|-------------|---------|--------|
| `/video` | Crear Video (Reel) | 9:16 | MP4 (WebCodecs) + PNG |
| `/historia` | Crear Historia | 9:16 | PNG |
| `/feed` | Crear Feed | 4:5 | PNG por slide |

Los datos de los beats se leen en vivo de elbunker.com.ar (payload RSC público). Las portadas y el audio se sirven mediante proxies locales para evitar CORS.

## Requisitos

- **Node.js 20+**
- **Chrome o Edge** con soporte de WebCodecs (para exportar MP4 desde `/video`)
- **ffmpeg** en el PATH (solo para el muxeo/fallback de video)

## Uso

```bash
node server-unified.mjs
```

Abre **http://127.0.0.1:8770**

El puerto se puede cambiar con la variable `PORT`.

## Estructura

```
server-unified.mjs     Servidor único (home + /video, /historia, /feed + APIs/proxies)
ig-beat-video/         Composer de Reels: WebCodecs, MP4 offline, controles estilo IG
ig-story/              Composer de Historias (PNG)
ig-carousel/           Composer de Feed / carrusel (PNG)
```

## Configuración

Variables de entorno opcionales (ver `ig-beat-video/.env.example`):

- `BUNKER_SITE_URL` — sitio de origen de los beats (default `https://www.elbunker.com.ar`)
- `PORT` — puerto del servidor (default `8770`)
- `FFMPEG_PATH` — ruta explícita a ffmpeg

## Notas

- El video se renderiza **offline** (frame por frame con WebCodecs/H.264) y se descarga directo al dispositivo. No queda almacenado en el servidor.
- Las guías de zonas seguras muestran el recorte 4:5 de perfil y la franja de UI de Reels.
- El botón de MercadoPago se ubica debajo del recorte 4:5.

## Licencia

Ver [LICENSE](./LICENSE).
