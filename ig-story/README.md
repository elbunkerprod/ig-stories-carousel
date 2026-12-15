# IG Story Composer

Web Component sin dependencias para generar historias de Instagram **siempre 9:16 / 1080×1920**, en **blanco y negro**. El logo se escribe con **Vertigo FLF Bold** (fuente incluida en `fonts/`); el resto usa sans-serif del sistema.

## Integrar

Copiar `ig-story.js`, `ig-story.defaults.js` y la carpeta `fonts/` (incluye `VertigoFLF-Bold.woff2` para el logo y `easthallow.woff` para el `@` del handle):

```html
<script type="module" src="./ig-story.js"></script>

<ig-story-composer
  brand="El Búnker"
  headline="Nuestra música, en todas partes."
  cta="Escuchar en Spotify"
  footer="@elbunkerprod"
  web="www.elbunker.com.ar"
  promo="true"
  promotext="3x2"
  linkarrow="true"
  template="editorial">
</ig-story-composer>
```

Demo local: `python -m http.server 8765` dentro de esta carpeta y abrir `http://localhost:8765/index.html`.

## API

```js
const c = document.querySelector('ig-story-composer');
c.setConfig({ headline: 'Otro título', brand: 'El Búnker', template: 'impacto' });
c.getConfig();         // estado actual (incluye image como data URL)
await c.exportPNG();   // descarga el PNG 1080×1920
```

Eventos: `story:change` (`detail` = config) y `story:export` (`detail` = `{ filename, width, height }`).

## Controles

- **Contenido**: título (en mayúsculas), bajada, CTA, sticker promo `3x2` inclinado con tipografía Vertigo (sin correr el título; `promo` / `promotext`, apagado) y flecha sola (`linkArrow`, apagada).
- **Imagen de fondo**: archivo, URL, pegar URL desde portapapeles o arrastrar al preview; foco X/Y, zoom 100–250%, oscurecimiento y opción de forzar B&W (la imagen se ve en color por defecto). También se puede arrastrar el preview para recolocarla.
- **Marca / logo**: texto del logo (Vertigo FLF Bold) y tamaño.
- **Estilo**:
  - `editorial`: web arriba a la izquierda del panel, `@elbunkerprod` arriba a la derecha, flecha horizontal a la salida del botón.
  - `impacto`: sin rayita bajo el logo; web y `@` juntos en el pie. La flecha no se dibuja en este layout (el toggle no tiene efecto acá).
  - `minimal`: web y `@` juntos arriba a la izquierda; sin rayita superior (se conserva la inferior), flecha horizontal.

El acento es blanco en tema oscuro y negro en tema claro. La imagen de fondo se ve en color salvo que actives “Imagen en blanco y negro”. Las guías no aparecen en el PNG exportado.

El fondo usa el mismo degradado que el carrusel (`flow`, activo por defecto): `linear-gradient(90deg, #070709 0%, #070709 58%, #14131c 100%)`. El negro ocupa más de la mitad y el violeta aparece recién al final. Si desactivás **Degradado**, el fondo vuelve a negro sólido.

## En el teléfono

El preview va arriba, los controles usa inputs de 16 px (evita el zoom automático de iOS) y el botón **Descargar PNG** queda fijo abajo. Para generar rápido: tocá **Subir imagen** (abre la cámara/galería), editás texto, arrastrás el preview para encuadrar y descargás.

## Notas

- Las imágenes por URL se cargan con CORS. Si el servidor no lo habilita, el preview se ve pero la descarga se bloquea con un aviso: subí el archivo en ese caso.
- Para cambiar el texto del logo por defecto, editá `brand` en `ig-story.defaults.js`.
- Para usar otra fuente de logo, reemplazá `fonts/VertigoFLF-Bold.woff2` y actualizá `BRAND_FONT` / `BRAND_FONT_URL` en `ig-story.js`.
