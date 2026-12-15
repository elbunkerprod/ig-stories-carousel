# ig-beat-video

Compositor de videos verticales que replica la estética del detalle de beat de
[El Búnker](https://www.elbunker.com.ar) y exporta MP4 H.264/AAC.

- **Formato**: 9:16 (1080×1920) por defecto, también 4:5 (1080×1350).
- **Duración**: 15 s por defecto, configurable (8–30 s).
- **Datos reales**: título, género, BPM, tonalidad, autoría, portada y preview
  salen de la web publicada. No hace falta base de datos ni credenciales.
- **Sin precios**: se muestran las licencias (WAV / STEMS) sin importes, más el
  botón de escucha y la firma.
- **Render offline**: no graba en tiempo real. Dibuja frame por frame y codifica
  H.264 con WebCodecs; `ffmpeg` muxea el audio y el video.

## Requisitos

- Node.js 20.12 o superior.
- `ffmpeg` en el `PATH` (o `FFMPEG_PATH` en `.env`).
- Chrome o Edge actualizado: el render usa WebCodecs (`VideoEncoder`).
  Si el navegador no lo soporta, cae a grabación en tiempo real con
  `MediaRecorder` y convierte igual a MP4.

## Uso

```powershell
cd "N:\Paginas web\ECOSISTEMA DEL BUNKER\ig-beat-video"
npm start
```

o doble clic en `start.cmd`. Se abre en <http://127.0.0.1:8770>.

1. Elegí un beat de la lista (o pegá un slug y Enter).
2. Ajustá formato, duración y segundo de inicio.
3. **Ver preview** reproduce el clip con audio.
4. **Renderizar MP4** genera el video y deja el archivo en `output/`.
5. **PNG del frame** exporta el frame actual.

En esta máquina un video de 15 s tarda ~4 s en renderizar (sin contar la
descarga de la portada y el preview).

## Cómo funciona

```
navegador                         servidor local                 web pública
─────────                         ──────────────                 ───────────
lista/detalle  ───────────────▶  /api/beats, /api/beat  ──────▶  elbunker.com.ar
portada        ───────────────▶  /api/cover (proxy)     ──────▶  /api/images/optimized
audio preview  ───────────────▶  /api/audio (proxy)     ──────▶  /api/beats/:id/play

canvas 1080×1920
  └─ VideoEncoder (H.264 Annex B) ─┐
  └─ AudioBuffer recortado → WAV  ─┴─▶ /api/render-offline ─▶ ffmpeg ─▶ output/*.mp4
```

- Los datos se leen del payload RSC de Next.js (`self.__next_f.push`), sin
  depender de selectores del HTML.
- El proxy local es necesario porque la web no envía CORS: así el canvas no se
  contamina y el audio se puede decodificar con Web Audio.
- El audio se decodifica una vez por beat y se recorta con `offset` y duración.
  La envolvente RMS de ese tramo anima el visualizador de forma determinista.
- El video se codifica a H.264 Annex B; `ffmpeg` lo muxea con el WAV a AAC sin
  reencodear la imagen (`-c:v copy`), con fallback a `libx264` si hiciera falta.
- El canvas tiene animación de entrada, zoom lento de portada, halo ambiental,
  pulso del play, visualizador, grano y fade final.

## Endpoints

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/config` | Marca, handle, web y URL base en uso |
| GET | `/api/beats?q=` | Catálogo leído de la home |
| GET | `/api/beat?slug=` | Detalle completo del beat + URLs de portada/audio |
| GET | `/api/cover?src=&w=&q=` | Proxy de portada (caché en memoria) |
| GET | `/api/audio?id=` | Proxy del preview con soporte de `Range` |
| POST | `/api/render-offline` | H.264 + WAV → MP4 (render rápido) |
| POST | `/api/render` | WebM de `MediaRecorder` → MP4 (fallback) |

El cuerpo de `/api/render-offline` es una línea JSON con los tamaños y después
los bloques binarios:

```
{"slug":"...","fps":30,"duration":15,"video":123456,"audio":789012}\n
<bytes H.264 Annex B><bytes WAV>
```

## Configuración

Copiá `.env.example` a `.env` si querés cambiar algo. Todo es opcional:

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `BUNKER_SITE_URL` | `https://www.elbunker.com.ar` | Web de origen |
| `BUNKER_BRAND` | `El Búnker` | Marca en el video |
| `BUNKER_HANDLE` | `@elbunkerprod` | Firma |
| `BUNKER_WEB` | `www.elbunker.com.ar` | Web en el pie |
| `PORT` | `8770` | Puerto local |
| `FFMPEG_PATH` | `ffmpeg` | Binario de ffmpeg |

## Estructura

```
ig-beat-video/
├─ server.mjs            servidor local, proxies y ffmpeg
├─ site-data.mjs         lectura del catálogo/detalle desde la web
├─ ig-beat-video.js      web component <ig-beat-video> (canvas + render)
├─ app.js                UI, estado y llamadas a la API
├─ index.html            interfaz del compositor
├─ fonts/                VertigoFLF (marca) y EastHallow (handle)
├─ scripts/
│  └─ frame-ascii.mjs    inspección rápida de frames desde la terminal
└─ output/               videos y PNG generados
```

`scripts/frame-ascii.mjs` sirve para revisar un MP4 sin abrirlo:

```powershell
node scripts/frame-ascii.mjs output/mi-video.mp4 "1,7,14"
```

## Notas

- No se modifica el repositorio web: todo se lee desde la web publicada.
- Las portadas externas caen a `beat-placeholder.svg` si el origen falla.
- La guía de zona segura (opcional) marca el área que suele tapar la interfaz
  de Reels/TikTok.
- El render usa la placa de video si el navegador lo permite
  (`hardwareAcceleration: prefer-hardware`).
