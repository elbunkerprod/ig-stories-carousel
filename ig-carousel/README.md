# IG Carousel Composer

Compositor standalone para carruseles de Instagram de El Búnker. Sin frameworks ni dependencias.

## Archivos

- `ig-carousel.js`: Web Component `<ig-carousel-composer>` con Shadow DOM y render en canvas.
- `ig-carousel.defaults.js`: textos por defecto y estilos disponibles.
- `fonts/VertigoFLF-Bold.woff2`: fuente de marca.
- `index.html`: demo local.
- `test-captura.png`: imagen de prueba.

## Demo

```powershell
python -m http.server 8766 --bind 127.0.0.1 --directory "D:\PAGINAS WEB\ig-carousel"
```

Abrir `http://127.0.0.1:8766/index.html`.

## Uso

```html
<script type="module" src="./ig-carousel.js"></script>
<ig-carousel-composer></ig-carousel-composer>
```

La fuente Vertigo se registra sola con `FontFace` desde `./fonts/VertigoFLF-Bold.woff2`.

## API

```js
const el = document.querySelector('ig-carousel-composer');

el.getConfig();
el.setConfig({
  brand: 'El Búnker',
  footer: '@elbunkerprod',
  web: 'www.elbunker.com.ar',
  theme: 'dark',
  overlay: 58,
  grain: true,
  imageBW: false,
  slides: [
    {
      title: 'PODRÍAS ESTAR JUGANDO AL GTA',
      description: 'Y podrías jugar a ser millonario',
      image: './foto-1.jpg',
      image2: './foto-1-b.jpg',
      style: 'split',
      splitFlip: false,
      focusX: 50,
      focusY: 50,
      zoom: 100,
    },
    {
      title: 'PERO ESTÁS JUGANDO AL FL 24 PARA SALIR EN LA RADIO DEL GTA VII',
      description: 'María Becerra representa a Argentina en GTA VI',
      image: './foto-2.jpg',
      image2: './foto-2-b.jpg',
      style: 'split',
      splitFlip: true,
    },
  ],
});

await el.exportPNG(0); // slide activo si se omite el índice
await el.exportAll();  // PNG por slide
el.selectSlide(1);
el.addSlide();
el.removeSlide(0);
el.moveSlide(0, 1);
```

Eventos:

- `carousel:change`: al editar.
- `carousel:export`: al guardar un PNG (`detail.filename`, `detail.index`).

## Formato y safe zone

- Canvas fijo: **1080×1350 (4:5)**.
- El perfil de IG muestra una **miniatura cuadrada central** de 1080×1080; por eso el área segura va de `y=135` a `y=1215`.
- El toggle **Ver miniatura** oscurece lo que queda fuera del cuadrado y lo marca con una guía punteada.
- Todo el texto importante (marca, título, descripción, web, handle, numeración) se dibuja dentro de esa zona.

## Estilos

1. `impacto`: título centrado grande, descripción centrada, numeración y barra.
2. `editorial`: panel inferior, título alineado a izquierda, web arriba y handle abajo.
3. `split`: imagen a la izquierda, bloque sólido a la derecha con título y descripción. Con `splitFlip: true` se invierte: texto a la izquierda e imagen a la derecha. El campo `image2` se usa en el lado visible del Split; si falta, cae a `image`.
4. `poster`: título centrado con contorno, descripción en caja y firma web/handle.

Cada slide elige su estilo desde su propio selector, así se puede combinar estilos dentro del mismo carrusel. El checkbox **Split invertido** permite alternar el lado del bloque sin salir del estilo. En `setConfig()`, si no se indica `splitFlip`, se alterna automáticamente por índice (par = normal, impar = invertido).

## Controles

- Agregar / quitar / ordenar slides.
- Subir imagen por slide o cargar por URL.
- Imagen 2 por slide para Split: botón propio y campo URL; si no se carga, el lado visible usa la imagen principal.
- Oscurecimiento global, zoom 100–250%, foco X/Y y arrastre del preview.
- Tema claro/oscuro (claro con papel cálido y paneles, no blanco lavado), grano, imagen B&W y guía de miniatura.
- **Continuidad** (`flow`, activa): fondo degradado `linear-gradient(90deg, #070709 0%, #070709 58%, #14131c 100%)` y dirección alterna por slide para que el color de salida de uno sea el de entrada del siguiente. Si la desactivás, el fondo vuelve a negro sólido.
- **Ver continuidad** (`compare`): muestra el slide activo y el siguiente lado a lado con una línea animada en la costura. Se redibuja al cambiar de imagen o de slide.
- El símbolo `@` del handle se dibuja con **East Hallow** (`fonts/easthallow.woff`); el resto del texto usa la tipografía habitual.
- Descargar slide actual o todas las slides como PNG separados.

Las imágenes remotas necesitan CORS para poder exportarse; si no, se muestra la imagen en pantalla pero se avisa que esa slide no se puede guardar.
